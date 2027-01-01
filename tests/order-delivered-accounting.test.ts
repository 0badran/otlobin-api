import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import { asc, eq, inArray, or } from "drizzle-orm";
import { createApp } from "../src/app.ts";
import {
  DISCOUNT_TYPES,
  LEDGER_ENTRY_TYPES,
  MANUAL_STORE_OVERRIDES,
  UNIT_TYPES,
  USER_ROLES,
  VEHICLE_TYPES,
} from "../src/config/constants.ts";
import { db, pool } from "../src/db/index.ts";
import {
  addresses,
  carts,
  deliveryAreas,
  deliveryZones,
  driverProfiles,
  financialLedger,
  orderOtps,
  orderStops,
  parentOrders,
  products,
  productVariants,
  storeCategories,
  stores,
  storeUsers,
  users,
} from "../src/db/schema/index.ts";
import { issueSessionTokens } from "../src/modules/auth/auth.service.ts";
import { getPlatformSettingsRow } from "../src/services/cart-pricing.service.ts";
import { logger } from "../src/utils/logger.ts";

// ---------------------------------------------------------------------------
// Helpers لعرض المقارنة بشكل واضح في التيرمنال
// ---------------------------------------------------------------------------

const egp = (piasters: number) => `${(piasters / 100).toFixed(2)} EGP`;

interface ComparisonRow {
  label: string;
  expectedPiasters: number;
  actualPiasters: number;
}

function printComparisonTable(title: string, rows: ComparisonRow[]) {
  console.log(`\n================================================================`);
  console.log(`  ${title}`);
  console.log(`----------------------------------------------------------------`);
  console.table(
    rows.map((row) => {
      const diff = row.actualPiasters - row.expectedPiasters;
      return {
        Item: row.label,
        Expected: egp(row.expectedPiasters),
        "Actual (DB)": egp(row.actualPiasters),
        Diff: egp(diff),
        Status: diff === 0 ? "OK" : "FAIL",
      };
    }),
  );
}

// ---------------------------------------------------------------------------
// أنواع السيناريو (المدخلات المتوقعة لكل طلب)
// ---------------------------------------------------------------------------

interface StoreExpectation {
  storeKey: "attar" | "market" | "bakery";
  expectedSubtotalPiasters: number;
  expectedPayoutPiasters: number;
  expectedCommissionPiasters: number;
}

interface DeliveredOrderScenario {
  title: string;
  location: "inside" | "outside";
  items: Array<{ variantId: number; quantity: number }>;
  expectedBaseFeePiasters: number;
  expectedExtraFeePiasters: number;
  expectedStores: StoreExpectation[];
}

// ---------------------------------------------------------------------------
// اختبار محاسبة الطلبات عند حالة delivered (محل / محلين / 3 محلات - داخل وخارج نبروه)
// ---------------------------------------------------------------------------

describe("Delivered Order Accounting (Expected Input vs Actual DB Output)", () => {
  const runId = String(Date.now()).slice(-6);
  const phone = (idx: number) => `015${runId}${String(idx).padStart(2, "0")}`; // 11 رقم
  const INSIDE_COORDS = { lat: 31.095, lng: 31.3035 }; // مدينة نبروه
  const OUTSIDE_COORDS = { lat: 31.0829115, lng: 31.3033742 }; // كفر الجنينة البحري

  let prevLogLevel = logger.level;
  let server: http.Server;
  let baseUrl = "";

  // الأسعار الأساسية تُقرأ من قاعدة البيانات بدون تعديلها
  let insideBaseFee = 1500;
  let outsideBaseFee = 4000;
  let extraStoreFee = 1000;

  // IDs للتنظيف التلقائي في after()
  let categoryId = 0;
  let companyId = 0;
  let companyToken = "";
  let driverId = 0;
  let driverToken = "";
  let customerId = 0;
  let customerToken = "";
  let insideAddressId = 0;
  let outsideAddressId = 0;

  const createdUserIds: number[] = [];
  const createdStoreIds: number[] = [];
  const createdOrderIds: number[] = [];

  const storeMap: Record<
    "attar" | "market" | "bakery",
    { id: number; name: string; token: string }
  > = {
    attar: { id: 0, name: "Attar Store", token: "" },
    market: { id: 0, name: "Supermarket", token: "" },
    bakery: { id: 0, name: "Bakery", token: "" },
  };

  // Variants
  let attar50 = 0; // 50 ج.م (عمولة الفئة 10%)
  let attar45 = 0; // 45 ج.م (عمولة الفئة 10% - اختبار تقريب Banker's)
  let attar100Disc20Comm15 = 0; // 100 ج.م بخصم 20% = 80 ج.م (عمولة منتج 15%)
  let market50 = 0; // 50 ج.م (عمولة متجر 12%)
  let bakery50 = 0; // 50 ج.م (عمولة متجر 8%)

  // تراكمي لمقارنته مع /shipping-company/stats و /shipping-company/commission
  const cumulative = {
    grossSalesPiasters: 0,
    deliveryFeesPiasters: 0,
    commissionPiasters: 0,
    storePayoutsPiasters: 0,
    customerCollectedPiasters: 0,
  };

  async function api<T = Record<string, unknown>>(
    method: string,
    path: string,
    token: string,
    body?: unknown,
  ): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as T;
    assert.ok(res.ok, `${method} ${path} failed (${res.status}): ${JSON.stringify(data)}`);
    return data;
  }

  async function createIsolatedStore(input: {
    name: string;
    phoneIdx: number;
    ownerPhoneIdx: number;
    commissionBpsOverride?: number | null;
  }) {
    const [store] = await db
      .insert(stores)
      .values({
        categoryId,
        name: input.name,
        phone: phone(input.phoneIdx),
        addressText: "نبروه - اختبار محاسبة",
        lat: INSIDE_COORDS.lat,
        lng: INSIDE_COORDS.lng,
        isApproved: true,
        manualOverride: MANUAL_STORE_OVERRIDES.FORCE_OPEN,
        commissionBpsOverride: input.commissionBpsOverride ?? null,
      })
      .returning();
    createdStoreIds.push(store.id);

    const [owner] = await db
      .insert(users)
      .values({
        phone: phone(input.ownerPhoneIdx),
        name: `مالك ${input.name}`,
        passwordHash: await bcrypt.hash("Test123456!", 10),
        role: USER_ROLES.STORE_USER,
      })
      .returning();
    createdUserIds.push(owner.id);

    await db.insert(storeUsers).values({ userId: owner.id, storeId: store.id, staffRole: "owner" });
    const tokens = await issueSessionTokens(owner, `acct-store-${store.id}`);
    return { id: store.id, name: store.name, token: tokens.accessToken };
  }

  async function createVariant(input: {
    storeId: number;
    name: string;
    pricePiasters: number;
    commissionBpsOverride?: number | null;
    discountType?: "none" | "percentage" | "fixed";
    discountValue?: number;
  }): Promise<number> {
    const [product] = await db
      .insert(products)
      .values({
        storeId: input.storeId,
        name: input.name,
        unitType: UNIT_TYPES.PIECE,
        isAvailable: true,
        isArchived: false,
        commissionBpsOverride: input.commissionBpsOverride ?? null,
      })
      .returning();

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId: product.id,
        label: "قطعة",
        unitType: UNIT_TYPES.PIECE,
        pricePiasters: input.pricePiasters,
        discountType: input.discountType ?? DISCOUNT_TYPES.NONE,
        discountValue: input.discountValue ?? 0,
        isAvailable: true,
        isArchived: false,
      })
      .returning();

    return variant.id;
  }

  // ينفذ الطلب فعليًا حتى حالة delivered ثم يقارن المتوقع بالفعلي من DB
  async function deliverAndVerifyOrder(scenario: DeliveredOrderScenario) {
    const addressId = scenario.location === "inside" ? insideAddressId : outsideAddressId;

    // 1. تجهيز السلة والـ Checkout
    await api("DELETE", "/api/v1/cart", customerToken);
    for (const item of scenario.items) {
      await api("POST", "/api/v1/cart/items", customerToken, item);
    }
    const checkout = await api<{
      order: { id: number; orderNumber: string };
      stops: Array<{ id: number; storeId: number }>;
    }>("POST", "/api/v1/orders/checkout", customerToken, {
      addressId,
      substitutionPreference: "refund",
    });
    const orderId = checkout.order.id;
    createdOrderIds.push(orderId);

    const tokenByStoreId = new Map(
      Object.values(storeMap).map((s) => [s.id, s.token]),
    );

    // 2. موافقة كل محل
    for (const stop of checkout.stops) {
      await api("POST", `/api/v1/store/stops/${stop.id}/accept`, tokenByStoreId.get(stop.storeId)!, {});
    }

    // 3. تعيين السائق
    await api("POST", `/api/v1/shipping-company/orders/${orderId}/assign-driver`, companyToken, {
      driverId,
    });

    // 4. وصول السائق + تسليم OTP لكل محل
    for (const stop of checkout.stops) {
      const arrive = await api<{ pickupCode: string }>(
        "POST",
        `/api/v1/driver/stops/${stop.id}/arrive`,
        driverToken,
        INSIDE_COORDS,
      );
      await api("POST", `/api/v1/store/stops/${stop.id}/verify-pickup`, tokenByStoreId.get(stop.storeId)!, {
        code: arrive.pickupCode,
      });
    }

    // 5. تسليم الطلب للعميل -> delivered
    await api("POST", `/api/v1/driver/orders/${orderId}/deliver`, driverToken);

    // 6. قراءة المخرجات الفعلية من PostgreSQL
    const [dbOrder] = await db.select().from(parentOrders).where(eq(parentOrders.id, orderId));
    const dbStops = await db
      .select()
      .from(orderStops)
      .where(eq(orderStops.parentOrderId, orderId))
      .orderBy(asc(orderStops.sequenceOrder));
    const dbLedger = await db
      .select()
      .from(financialLedger)
      .where(eq(financialLedger.parentOrderId, orderId))
      .orderBy(asc(financialLedger.id));

    // 7. حساب المتوقع من المدخلات
    const expSubtotal = scenario.expectedStores.reduce((s, x) => s + x.expectedSubtotalPiasters, 0);
    const expStorePay = scenario.expectedStores.reduce((s, x) => s + x.expectedPayoutPiasters, 0);
    const expCommission = scenario.expectedStores.reduce((s, x) => s + x.expectedCommissionPiasters, 0);
    const expDeliveryFee = scenario.expectedBaseFeePiasters + scenario.expectedExtraFeePiasters;
    const expCustomerDue = expSubtotal + expDeliveryFee;

    // 8. تجميع الفعلي من financial_ledger
    const actualCollect = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.CUSTOMER_COLLECT_CASH)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualCommission = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.COMMISSION_ACCRUED)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualDeliveryFee = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.DELIVERY_FEE_ACCRUED)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualTotalStorePayout = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH)
      .reduce((s, e) => s + e.amountPiasters, 0);

    // Build comparison table for terminal output
    const rows: ComparisonRow[] = [
      { label: "Customer Paid (customer_collect_cash)", expectedPiasters: expCustomerDue, actualPiasters: actualCollect },
      { label: "Goods Subtotal", expectedPiasters: expSubtotal, actualPiasters: dbOrder.subtotalPiasters },
      { label: "Base Delivery Fee", expectedPiasters: scenario.expectedBaseFeePiasters, actualPiasters: dbOrder.baseDeliveryFeePiasters },
      { label: "Extra Stops Fee", expectedPiasters: scenario.expectedExtraFeePiasters, actualPiasters: dbOrder.extraStopsFeePiasters },
    ];

    for (const expStore of scenario.expectedStores) {
      const storeInfo = storeMap[expStore.storeKey];
      const dbStop = dbStops.find((s) => s.storeId === storeInfo.id);
      assert.ok(dbStop, `Missing stop for store ${storeInfo.name}`);
      const storeLedgerPayout = dbLedger
        .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH && e.orderStopId === dbStop.id)
        .reduce((s, e) => s + e.amountPiasters, 0);

      rows.push({
        label: `Store Payout: ${storeInfo.name}`,
        expectedPiasters: expStore.expectedPayoutPiasters,
        actualPiasters: storeLedgerPayout,
      });
      rows.push({
        label: `Commission: ${storeInfo.name}`,
        expectedPiasters: expStore.expectedCommissionPiasters,
        actualPiasters: dbStop.commissionPiasters,
      });
    }

    rows.push(
      { label: "Platform Commission (commission_accrued)", expectedPiasters: expCommission, actualPiasters: actualCommission },
      { label: "Shipping Company (delivery_fee_accrued)", expectedPiasters: expDeliveryFee, actualPiasters: actualDeliveryFee },
      {
        label: "Cash Balance Diff (Paid - Stores - Comm - Ship)",
        expectedPiasters: 0,
        actualPiasters: actualCollect - actualTotalStorePayout - actualCommission - actualDeliveryFee,
      },
    );

    printComparisonTable(`${scenario.title}  [${dbOrder.orderNumber}]`, rows);

    // 9. التحقق الصارم بالقرش (assertions)
    assert.equal(dbOrder.status, "delivered");
    assert.equal(dbOrder.stopsCount, scenario.expectedStores.length);
    assert.equal(dbOrder.subtotalPiasters, expSubtotal);
    assert.equal(dbOrder.baseDeliveryFeePiasters, scenario.expectedBaseFeePiasters);
    assert.equal(dbOrder.extraStopsFeePiasters, scenario.expectedExtraFeePiasters);
    assert.equal(dbOrder.totalCustomerDuePiasters, expCustomerDue);
    assert.equal(dbOrder.totalDriverPayStoresPiasters, expStorePay);
    assert.equal(dbOrder.totalPlatformCommissionPiasters, expCommission);

    for (const expStore of scenario.expectedStores) {
      const storeInfo = storeMap[expStore.storeKey];
      const dbStop = dbStops.find((s) => s.storeId === storeInfo.id)!;
      const storeLedgerPayout = dbLedger
        .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH && e.orderStopId === dbStop.id)
        .reduce((s, e) => s + e.amountPiasters, 0);

      assert.equal(dbStop.subtotalPiasters, expStore.expectedSubtotalPiasters);
      assert.equal(dbStop.driverPayStorePiasters, expStore.expectedPayoutPiasters);
      assert.equal(dbStop.commissionPiasters, expStore.expectedCommissionPiasters);
      assert.equal(storeLedgerPayout, expStore.expectedPayoutPiasters);
    }

    assert.equal(actualCollect, expCustomerDue);
    assert.equal(actualTotalStorePayout, expStorePay);
    assert.equal(actualCommission, expCommission);
    assert.equal(actualDeliveryFee, expDeliveryFee);
    assert.equal(actualCollect - actualTotalStorePayout - actualCommission - actualDeliveryFee, 0);

    // تحديث الإجمالي التراكمي
    cumulative.grossSalesPiasters += expSubtotal;
    cumulative.deliveryFeesPiasters += expDeliveryFee;
    cumulative.commissionPiasters += expCommission;
    cumulative.storePayoutsPiasters += expStorePay;
    cumulative.customerCollectedPiasters += expCustomerDue;
  }

  before(async () => {
    // إيقاف لوجات HTTP أثناء الاختبار ليظهر جدول المقارنة فقط بوضوح
    prevLogLevel = logger.level;
    logger.level = "silent";

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // قراءة رسوم التوصيل الفعلية من الداتابيز
    const settings = await getPlatformSettingsRow(db);
    const [insideZone] = await db
      .select({
        baseFee: deliveryZones.baseDeliveryFeePiasters,
        extraOverride: deliveryZones.extraStoreFeePiastersOverride,
      })
      .from(deliveryAreas)
      .innerJoin(deliveryZones, eq(deliveryAreas.deliveryZoneId, deliveryZones.id))
      .where(eq(deliveryAreas.boundaryCode, "nabroh_city"));
    assert.ok(insideZone, "Missing nabroh_city delivery area");

    const [outsideZone] = await db
      .select({ baseFee: deliveryZones.baseDeliveryFeePiasters })
      .from(deliveryAreas)
      .innerJoin(deliveryZones, eq(deliveryAreas.deliveryZoneId, deliveryZones.id))
      .where(eq(deliveryAreas.name, "كفر الجنينة البحري"));
    assert.ok(outsideZone, "Missing كفر الجنينة البحري delivery area");

    insideBaseFee = insideZone.baseFee;
    outsideBaseFee = outsideZone.baseFee;
    extraStoreFee = insideZone.extraOverride ?? settings.extraStoreFeePiasters;

    // إنشاء فئة معزولة بعمولة افتراضية 10% وتدعم تعدد المحلات
    const [cat] = await db
      .insert(storeCategories)
      .values({
        slug: `acct-multi-${runId}`,
        name: `فئة محاسبة ${runId}`,
        defaultCommissionBps: 1000,
        allowMultiStop: true,
        isActive: true,
      })
      .returning();
    categoryId = cat.id;

    const pwHash = await bcrypt.hash("Test123456!", 10);

    // شركة شحن + سائق + عميل
    const [company] = await db
      .insert(users)
      .values({
        phone: phone(1),
        name: `مدير شركة محاسبة ${runId}`,
        companyName: `شركة محاسبة ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.SHIPPING_COMPANY,
      })
      .returning();
    companyId = company.id;
    createdUserIds.push(company.id);
    companyToken = (await issueSessionTokens(company, "acct-comp")).accessToken;

    const [driver] = await db
      .insert(users)
      .values({
        phone: phone(2),
        name: `سائق محاسبة ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.DRIVER,
        shippingCompanyId: company.id,
      })
      .returning();
    driverId = driver.id;
    createdUserIds.push(driver.id);
    await db.insert(driverProfiles).values({ userId: driver.id, vehicleType: VEHICLE_TYPES.MOTORCYCLE, isAvailable: true });
    driverToken = (await issueSessionTokens(driver, "acct-driver")).accessToken;

    const [customer] = await db
      .insert(users)
      .values({
        email: `acct-${runId}@example.test`,
        phone: phone(3),
        name: `عميل محاسبة ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.CUSTOMER,
      })
      .returning();
    customerId = customer.id;
    createdUserIds.push(customer.id);
    customerToken = (await issueSessionTokens(customer, "acct-cust")).accessToken;

    const insideAddr = await api<{ address: { id: number } }>(
      "POST",
      "/api/v1/customer/addresses",
      customerToken,
      { label: "داخل نبروه", street: "شارع الثورة", phone: phone(3), ...INSIDE_COORDS, isDefault: true },
    );
    insideAddressId = insideAddr.address.id;

    const outsideAddr = await api<{ address: { id: number } }>(
      "POST",
      "/api/v1/customer/addresses",
      customerToken,
      { label: "خارج نبروه", street: "كفر الجنينة البحري", phone: phone(3), ...OUTSIDE_COORDS, isDefault: false },
    );
    outsideAddressId = outsideAddr.address.id;

    // 3 isolated stores with different commission rates: 10% (category) / 12% / 8%
    storeMap.attar = await createIsolatedStore({ name: "Attar Store", phoneIdx: 10, ownerPhoneIdx: 11 });
    storeMap.market = await createIsolatedStore({ name: "Supermarket", phoneIdx: 12, ownerPhoneIdx: 13, commissionBpsOverride: 1200 });
    storeMap.bakery = await createIsolatedStore({ name: "Bakery", phoneIdx: 14, ownerPhoneIdx: 15, commissionBpsOverride: 800 });

    // المنتجات
    attar50 = await createVariant({ storeId: storeMap.attar.id, name: "فلفل أسمر 50", pricePiasters: 5000 });
    attar45 = await createVariant({ storeId: storeMap.attar.id, name: "كمون 45", pricePiasters: 4500 });
    attar100Disc20Comm15 = await createVariant({
      storeId: storeMap.attar.id,
      name: "عسل 100 خصم 20%",
      pricePiasters: 10000,
      discountType: DISCOUNT_TYPES.PERCENTAGE,
      discountValue: 20,
      commissionBpsOverride: 1500,
    });
    market50 = await createVariant({ storeId: storeMap.market.id, name: "سلعة ماركت 50", pricePiasters: 5000 });
    bakery50 = await createVariant({ storeId: storeMap.bakery.id, name: "خبز وحلويات 50", pricePiasters: 5000 });
  });

  after(async () => {
    logger.level = prevLogLevel;
    try {
      const ledgerConds = [];
      if (createdOrderIds.length > 0) ledgerConds.push(inArray(financialLedger.parentOrderId, createdOrderIds));
      if (companyId) ledgerConds.push(inArray(financialLedger.shippingCompanyId, [companyId]));
      if (customerId) ledgerConds.push(inArray(financialLedger.customerId, [customerId]));
      if (ledgerConds.length > 0) {
        await db.delete(financialLedger).where(or(...ledgerConds));
      }
      if (driverId) await db.delete(orderOtps).where(eq(orderOtps.driverId, driverId));
      if (createdOrderIds.length > 0) await db.delete(parentOrders).where(inArray(parentOrders.id, createdOrderIds));
      if (customerId) {
        await db.delete(carts).where(eq(carts.customerId, customerId));
        await db.delete(addresses).where(eq(addresses.userId, customerId));
      }
      if (createdStoreIds.length > 0) await db.delete(stores).where(inArray(stores.id, createdStoreIds));
      if (categoryId) await db.delete(storeCategories).where(eq(storeCategories.id, categoryId));

      // حذف السائق أولًا بسبب قيد onDelete: restrict على shipping_company_id
      if (driverId) await db.delete(users).where(eq(users.id, driverId));
      const restUsers = createdUserIds.filter((id) => id !== driverId);
      if (restUsers.length > 0) await db.delete(users).where(inArray(users.id, restUsers));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  });

  it("1) Single store (100 EGP) - Inside Nabroh", async () => {
    await deliverAndVerifyOrder({
      title: "Order 1: Single Store (100 EGP) - Inside Nabroh",
      location: "inside",
      items: [{ variantId: attar50, quantity: 2 }],
      expectedBaseFeePiasters: insideBaseFee,
      expectedExtraFeePiasters: 0,
      expectedStores: [
        {
          storeKey: "attar",
          expectedSubtotalPiasters: 10000, // 50 × 2
          expectedPayoutPiasters: 9000, // 100 - 10%
          expectedCommissionPiasters: 1000,
        },
      ],
    });
  });

  it("2) Two stores (175 EGP) with discount, mixed commissions & Banker's rounding - Inside Nabroh", async () => {
    await deliverAndVerifyOrder({
      title: "Order 2: Two Stores (175 EGP) - Inside Nabroh",
      location: "inside",
      items: [
        { variantId: attar45, quantity: 1 }, // 45 EGP (10% = 4.50)
        { variantId: attar100Disc20Comm15, quantity: 1 }, // 100 - 20% = 80 EGP (15% = 12.00)
        // Attar total: 125 EGP | raw comm 16.50 | raw payout 108.50 -> Banker's even = 108 EGP / comm 17 EGP
        { variantId: market50, quantity: 1 }, // 50 EGP (12% = 6 EGP) -> payout 44 EGP
      ],
      expectedBaseFeePiasters: insideBaseFee,
      expectedExtraFeePiasters: extraStoreFee,
      expectedStores: [
        {
          storeKey: "attar",
          expectedSubtotalPiasters: 12500,
          expectedPayoutPiasters: 10800,
          expectedCommissionPiasters: 1700,
        },
        {
          storeKey: "market",
          expectedSubtotalPiasters: 5000,
          expectedPayoutPiasters: 4400,
          expectedCommissionPiasters: 600,
        },
      ],
    });
  });

  it("3) Three stores (250 EGP) - Outside Nabroh (Kafr El-Genaina)", async () => {
    await deliverAndVerifyOrder({
      title: "Order 3: Three Stores (250 EGP) - Outside Nabroh",
      location: "outside",
      items: [
        { variantId: attar50, quantity: 2 }, // 100 EGP (10%) -> store 90 / platform 10
        { variantId: market50, quantity: 2 }, // 100 EGP (12%) -> store 88 / platform 12
        { variantId: bakery50, quantity: 1 }, // 50 EGP (8%) -> store 46 / platform 4
      ],
      expectedBaseFeePiasters: outsideBaseFee,
      expectedExtraFeePiasters: extraStoreFee * 2,
      expectedStores: [
        {
          storeKey: "attar",
          expectedSubtotalPiasters: 10000,
          expectedPayoutPiasters: 9000,
          expectedCommissionPiasters: 1000,
        },
        {
          storeKey: "market",
          expectedSubtotalPiasters: 10000,
          expectedPayoutPiasters: 8800,
          expectedCommissionPiasters: 1200,
        },
        {
          storeKey: "bakery",
          expectedSubtotalPiasters: 5000,
          expectedPayoutPiasters: 4600,
          expectedCommissionPiasters: 400,
        },
      ],
    });
  });

  it("4) Cumulative match from shipping company stats & commission APIs", async () => {
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const to = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const commissionRes = await api<{ commission: { outstandingPiasters: number } }>(
      "GET",
      "/api/v1/shipping-company/commission",
      companyToken,
    );
    const statsRes = await api<{
      stats: {
        orders: { delivered: number };
        sales: { grossSalesPiasters: number; deliveryFeesPiasters: number; netToCompanyPiasters: number };
        owed: { outstandingPiasters: number };
      };
    }>(
      "GET",
      `/api/v1/shipping-company/stats?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      companyToken,
    );

    printComparisonTable("Cumulative Summary (3 Orders - Shipping & Commission APIs)", [
      { label: "Gross Sales (grossSalesPiasters)", expectedPiasters: cumulative.grossSalesPiasters, actualPiasters: statsRes.stats.sales.grossSalesPiasters },
      { label: "Delivery Fees (deliveryFeesPiasters)", expectedPiasters: cumulative.deliveryFeesPiasters, actualPiasters: statsRes.stats.sales.deliveryFeesPiasters },
      { label: "Net to Company (netToCompanyPiasters)", expectedPiasters: cumulative.deliveryFeesPiasters, actualPiasters: statsRes.stats.sales.netToCompanyPiasters },
      { label: "Platform Commission (stats.owed)", expectedPiasters: cumulative.commissionPiasters, actualPiasters: statsRes.stats.owed.outstandingPiasters },
      { label: "Platform Commission (commission API)", expectedPiasters: cumulative.commissionPiasters, actualPiasters: commissionRes.commission.outstandingPiasters },
      {
        label: "Total Cash Balance Diff (Paid - Stores - Comm - Ship)",
        expectedPiasters: 0,
        actualPiasters:
          cumulative.customerCollectedPiasters -
          cumulative.storePayoutsPiasters -
          commissionRes.commission.outstandingPiasters -
          statsRes.stats.sales.netToCompanyPiasters,
      },
    ]);

    assert.equal(statsRes.stats.orders.delivered, 3);
    assert.equal(statsRes.stats.sales.grossSalesPiasters, cumulative.grossSalesPiasters);
    assert.equal(statsRes.stats.sales.deliveryFeesPiasters, cumulative.deliveryFeesPiasters);
    assert.equal(statsRes.stats.sales.netToCompanyPiasters, cumulative.deliveryFeesPiasters);
    assert.equal(statsRes.stats.owed.outstandingPiasters, cumulative.commissionPiasters);
    assert.equal(commissionRes.commission.outstandingPiasters, cumulative.commissionPiasters);
  });
});
