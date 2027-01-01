import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { createApp } from "../src/app.ts";
import {
  LEDGER_ENTRY_TYPES,
  MANUAL_STORE_OVERRIDES,
  STOP_STATUSES,
  SUBSTITUTION_DECISION_STATUSES,
  SUBSTITUTION_PREFERENCES,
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
  notifications,
  orderItems,
  orderItemSubstitutions,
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
// Table formatting helpers (English-only for clean terminal rendering)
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
// Delivered Order Accounting with Item Drops (refund / substitute / >= 50%)
// ---------------------------------------------------------------------------

describe("Item Drop & Substitution Accounting (refund / substitute / >= 50%)", () => {
  const runId = String(Date.now()).slice(-6);
  const phone = (idx: number) => `015${runId}${String(idx).padStart(2, "0")}`;
  const barcode = (suffix: string) => `6228${runId}${suffix}`;
  const INSIDE_COORDS = { lat: 31.095, lng: 31.3035 };

  let prevLogLevel = logger.level;
  let server: http.Server;
  let baseUrl = "";

  // Read dynamically from DB (never mutated)
  let insideBaseFee = 1500;
  let extraStoreFee = 1000;

  // IDs tracked for complete cleanup in after()
  let categoryId = 0;
  let companyId = 0;
  let companyToken = "";
  let driverId = 0;
  let driverToken = "";
  let customerId = 0;
  let customerToken = "";
  let insideAddressId = 0;

  const createdUserIds: number[] = [];
  const createdStoreIds: number[] = [];
  const createdOrderIds: number[] = [];

  const storeMap = {
    A: { id: 0, name: "Store A", token: "" },
    B: { id: 0, name: "Store B", token: "" },
    C: { id: 0, name: "Store C Replacement", token: "" },
    D: { id: 0, name: "Store D No-Match", token: "" },
  };

  // Variants
  let varA_80 = 0;
  let varA_100 = 0;
  let varA_B_40 = 0;
  let varA_C_45 = 0;
  let varA_D_20 = 0;
  let varA_E_15 = 0;
  let varA_subCheap_30 = 0;
  let varA_subExp_60 = 0;
  let varB_60 = 0;
  let varB_40 = 0;
  let varC_50 = 0;
  let varC_40 = 0;
  let varD_60 = 0;
  let varD_40 = 0;

  // Cumulative totals across all 5 delivered orders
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
  }) {
    const [store] = await db
      .insert(stores)
      .values({
        categoryId,
        name: input.name,
        phone: phone(input.phoneIdx),
        addressText: "Nabroh - Drop Accounting Test",
        lat: INSIDE_COORDS.lat,
        lng: INSIDE_COORDS.lng,
        isApproved: true,
        manualOverride: MANUAL_STORE_OVERRIDES.FORCE_OPEN,
        commissionBpsOverride: null, // Inherits category 10%
      })
      .returning();
    createdStoreIds.push(store.id);

    const [owner] = await db
      .insert(users)
      .values({
        phone: phone(input.ownerPhoneIdx),
        name: `Owner ${input.name}`,
        passwordHash: await bcrypt.hash("Test123456!", 10),
        role: USER_ROLES.STORE_USER,
      })
      .returning();
    createdUserIds.push(owner.id);

    await db.insert(storeUsers).values({ userId: owner.id, storeId: store.id, staffRole: "owner" });
    const tokens = await issueSessionTokens(owner, `drop-acct-store-${store.id}`);
    return { id: store.id, name: store.name, token: tokens.accessToken };
  }

  async function createVariant(input: {
    storeId: number;
    name: string;
    pricePiasters: number;
    barcode?: string | null;
  }): Promise<number> {
    const [product] = await db
      .insert(products)
      .values({
        storeId: input.storeId,
        name: input.name,
        unitType: UNIT_TYPES.PIECE,
        barcode: input.barcode ?? null,
        isAvailable: true,
        isArchived: false,
      })
      .returning();

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId: product.id,
        label: "Piece",
        unitType: UNIT_TYPES.PIECE,
        pricePiasters: input.pricePiasters,
        isAvailable: true,
        isArchived: false,
      })
      .returning();

    return variant.id;
  }

  async function checkout(
    items: Array<{ variantId: number; quantity: number }>,
    substitutionPreference: "refund" | "substitute",
  ) {
    await api("DELETE", "/api/v1/cart", customerToken);
    for (const item of items) {
      await api("POST", "/api/v1/cart/items", customerToken, item);
    }
    const res = await api<{
      order: { id: number; orderNumber: string };
      stops: Array<{ id: number; storeId: number }>;
    }>("POST", "/api/v1/orders/checkout", customerToken, {
      addressId: insideAddressId,
      substitutionPreference,
    });
    createdOrderIds.push(res.order.id);
    return res;
  }

  async function assignPickupAndDeliver(
    orderId: number,
    activeStops: Array<{ id: number; storeId: number }>,
  ) {
    const tokenByStoreId = new Map(Object.values(storeMap).map((s) => [s.id, s.token]));
    await api("POST", `/api/v1/shipping-company/orders/${orderId}/assign-driver`, companyToken, {
      driverId,
    });
    for (const stop of activeStops) {
      const arrive = await api<{ pickupCode: string }>(
        "POST",
        `/api/v1/driver/stops/${stop.id}/arrive`,
        driverToken,
        INSIDE_COORDS,
      );
      await api(
        "POST",
        `/api/v1/store/stops/${stop.id}/verify-pickup`,
        tokenByStoreId.get(stop.storeId)!,
        { code: arrive.pickupCode },
      );
    }
    await api("POST", `/api/v1/driver/orders/${orderId}/deliver`, driverToken);
  }

  async function verifyAndPrintDeliveredOrder(input: {
    title: string;
    orderId: number;
    expectedOriginalSubtotal: number;
    expectedFinalSubtotal: number;
    expectedBaseFee: number;
    expectedExtraFee: number;
    expectedCommission: number;
    expectedStorePayouts: Array<{ storeKey: keyof typeof storeMap; expectedPayout: number }>;
  }) {
    const [dbOrder] = await db.select().from(parentOrders).where(eq(parentOrders.id, input.orderId));
    const dbStops = await db
      .select()
      .from(orderStops)
      .where(eq(orderStops.parentOrderId, input.orderId))
      .orderBy(asc(orderStops.sequenceOrder));
    const dbLedger = await db
      .select()
      .from(financialLedger)
      .where(eq(financialLedger.parentOrderId, input.orderId))
      .orderBy(asc(financialLedger.id));

    const expDeliveryFee = input.expectedBaseFee + input.expectedExtraFee;
    const expCustomerDue = input.expectedFinalSubtotal + expDeliveryFee;
    const expTotalStorePay = input.expectedStorePayouts.reduce((s, x) => s + x.expectedPayout, 0);

    const actualCollect = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.CUSTOMER_COLLECT_CASH)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualCommission = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.COMMISSION_ACCRUED)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualDeliveryFee = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.DELIVERY_FEE_ACCRUED)
      .reduce((s, e) => s + e.amountPiasters, 0);
    const actualTotalStorePay = dbLedger
      .filter((e) => e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH)
      .reduce((s, e) => s + e.amountPiasters, 0);

    const rows: ComparisonRow[] = [
      { label: "Original Subtotal", expectedPiasters: input.expectedOriginalSubtotal, actualPiasters: dbOrder.originalSubtotalPiasters },
      { label: "Final Subtotal", expectedPiasters: input.expectedFinalSubtotal, actualPiasters: dbOrder.subtotalPiasters },
      { label: "Base Delivery Fee", expectedPiasters: input.expectedBaseFee, actualPiasters: dbOrder.baseDeliveryFeePiasters },
      { label: "Extra Stops Fee", expectedPiasters: input.expectedExtraFee, actualPiasters: dbOrder.extraStopsFeePiasters },
      { label: "Customer Paid (customer_collect_cash)", expectedPiasters: expCustomerDue, actualPiasters: actualCollect },
    ];

    for (const sp of input.expectedStorePayouts) {
      const storeInfo = storeMap[sp.storeKey];
      const stopIdsForStore = dbStops.filter((s) => s.storeId === storeInfo.id).map((s) => s.id);
      const actualStorePay = dbLedger
        .filter(
          (e) =>
            e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH &&
            e.orderStopId !== null &&
            stopIdsForStore.includes(e.orderStopId),
        )
        .reduce((s, e) => s + e.amountPiasters, 0);

      rows.push({
        label: `Store Payout: ${storeInfo.name}`,
        expectedPiasters: sp.expectedPayout,
        actualPiasters: actualStorePay,
      });
    }

    rows.push(
      { label: "Platform Commission (commission_accrued)", expectedPiasters: input.expectedCommission, actualPiasters: actualCommission },
      { label: "Shipping Company (delivery_fee_accrued)", expectedPiasters: expDeliveryFee, actualPiasters: actualDeliveryFee },
      {
        label: "Cash Balance Diff (Paid - Stores - Comm - Ship)",
        expectedPiasters: 0,
        actualPiasters: actualCollect - actualTotalStorePay - actualCommission - actualDeliveryFee,
      },
    );

    printComparisonTable(`${input.title}  [${dbOrder.orderNumber}]`, rows);

    assert.equal(dbOrder.status, "delivered");
    assert.equal(dbOrder.originalSubtotalPiasters, input.expectedOriginalSubtotal);
    assert.equal(dbOrder.subtotalPiasters, input.expectedFinalSubtotal);
    assert.equal(dbOrder.baseDeliveryFeePiasters, input.expectedBaseFee);
    assert.equal(dbOrder.extraStopsFeePiasters, input.expectedExtraFee);
    assert.equal(dbOrder.totalCustomerDuePiasters, expCustomerDue);
    assert.equal(dbOrder.totalDriverPayStoresPiasters, expTotalStorePay);
    assert.equal(dbOrder.totalPlatformCommissionPiasters, input.expectedCommission);

    for (const sp of input.expectedStorePayouts) {
      const storeInfo = storeMap[sp.storeKey];
      const stopIdsForStore = dbStops.filter((s) => s.storeId === storeInfo.id).map((s) => s.id);
      const actualStorePay = dbLedger
        .filter(
          (e) =>
            e.entryType === LEDGER_ENTRY_TYPES.STORE_PAYOUT_CASH &&
            e.orderStopId !== null &&
            stopIdsForStore.includes(e.orderStopId),
        )
        .reduce((s, e) => s + e.amountPiasters, 0);
      assert.equal(actualStorePay, sp.expectedPayout);
    }

    assert.equal(actualCollect, expCustomerDue);
    assert.equal(actualTotalStorePay, expTotalStorePay);
    assert.equal(actualCommission, input.expectedCommission);
    assert.equal(actualDeliveryFee, expDeliveryFee);
    assert.equal(actualCollect - actualTotalStorePay - actualCommission - actualDeliveryFee, 0);

    cumulative.grossSalesPiasters += input.expectedFinalSubtotal;
    cumulative.deliveryFeesPiasters += expDeliveryFee;
    cumulative.commissionPiasters += input.expectedCommission;
    cumulative.storePayoutsPiasters += expTotalStorePay;
    cumulative.customerCollectedPiasters += expCustomerDue;
  }

  before(async () => {
    prevLogLevel = logger.level;
    logger.level = "silent";

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    baseUrl = `http://127.0.0.1:${addr.port}`;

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

    insideBaseFee = insideZone.baseFee;
    extraStoreFee = insideZone.extraOverride ?? settings.extraStoreFeePiasters;

    const [cat] = await db
      .insert(storeCategories)
      .values({
        slug: `drop-acct-${runId}`,
        name: `Drop Accounting Category ${runId}`,
        defaultCommissionBps: 1000,
        allowMultiStop: true,
        isActive: true,
      })
      .returning();
    categoryId = cat.id;

    const pwHash = await bcrypt.hash("Test123456!", 10);

    const [company] = await db
      .insert(users)
      .values({
        phone: phone(1),
        name: `Drop Test Company ${runId}`,
        companyName: `Drop Test Company ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.SHIPPING_COMPANY,
      })
      .returning();
    companyId = company.id;
    createdUserIds.push(company.id);
    companyToken = (await issueSessionTokens(company, "drop-acct-comp")).accessToken;

    const [driver] = await db
      .insert(users)
      .values({
        phone: phone(2),
        name: `Drop Test Driver ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.DRIVER,
        shippingCompanyId: company.id,
      })
      .returning();
    driverId = driver.id;
    createdUserIds.push(driver.id);
    await db
      .insert(driverProfiles)
      .values({ userId: driver.id, vehicleType: VEHICLE_TYPES.MOTORCYCLE, isAvailable: true });
    driverToken = (await issueSessionTokens(driver, "drop-acct-driver")).accessToken;

    const [customer] = await db
      .insert(users)
      .values({
        email: `drop-acct-${runId}@example.test`,
        phone: phone(3),
        name: `Drop Test Customer ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.CUSTOMER,
      })
      .returning();
    customerId = customer.id;
    createdUserIds.push(customer.id);
    customerToken = (await issueSessionTokens(customer, "drop-acct-cust")).accessToken;

    const insideAddr = await api<{ address: { id: number } }>(
      "POST",
      "/api/v1/customer/addresses",
      customerToken,
      { label: "Inside Nabroh", street: "Thawra St", phone: phone(3), ...INSIDE_COORDS, isDefault: true },
    );
    insideAddressId = insideAddr.address.id;

    storeMap.A = await createIsolatedStore({ name: "Store A", phoneIdx: 10, ownerPhoneIdx: 11 });
    storeMap.B = await createIsolatedStore({ name: "Store B", phoneIdx: 12, ownerPhoneIdx: 13 });
    storeMap.C = await createIsolatedStore({ name: "Store C Replacement", phoneIdx: 14, ownerPhoneIdx: 15 });
    storeMap.D = await createIsolatedStore({ name: "Store D No-Match", phoneIdx: 16, ownerPhoneIdx: 17 });

    // Store A catalog (scenarios 1, 2, 3, and kept stop in 4B)
    varA_80 = await createVariant({ storeId: storeMap.A.id, name: "Item A 80", pricePiasters: 8000 });
    varA_100 = await createVariant({ storeId: storeMap.A.id, name: "Item A 100", pricePiasters: 10000 });
    varA_B_40 = await createVariant({ storeId: storeMap.A.id, name: "Item B 40", pricePiasters: 4000 });
    varA_C_45 = await createVariant({ storeId: storeMap.A.id, name: "Item C 45", pricePiasters: 4500 });
    varA_D_20 = await createVariant({ storeId: storeMap.A.id, name: "Item D 20", pricePiasters: 2000 });
    varA_E_15 = await createVariant({ storeId: storeMap.A.id, name: "Item E 15", pricePiasters: 1500 });
    varA_subCheap_30 = await createVariant({ storeId: storeMap.A.id, name: "Cheap Sub 30", pricePiasters: 3000 });
    varA_subExp_60 = await createVariant({ storeId: storeMap.A.id, name: "Expensive Sub 60", pricePiasters: 6000 });

    // Store B & Store C share barcodes so Store C automatically replaces Store B at a lower price (90 <= 100)
    varB_60 = await createVariant({ storeId: storeMap.B.id, name: "Shared Item 1", pricePiasters: 6000, barcode: barcode("1") });
    varB_40 = await createVariant({ storeId: storeMap.B.id, name: "Shared Item 2", pricePiasters: 4000, barcode: barcode("2") });
    varC_50 = await createVariant({ storeId: storeMap.C.id, name: "Shared Item 1", pricePiasters: 5000, barcode: barcode("1") });
    varC_40 = await createVariant({ storeId: storeMap.C.id, name: "Shared Item 2", pricePiasters: 4000, barcode: barcode("2") });

    // Store D has unique barcodes/names so no replacement store matches in 4B
    varD_60 = await createVariant({ storeId: storeMap.D.id, name: `Exclusive D60 ${runId}`, pricePiasters: 6000, barcode: barcode("91") });
    varD_40 = await createVariant({ storeId: storeMap.D.id, name: `Exclusive D40 ${runId}`, pricePiasters: 4000, barcode: barcode("92") });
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

      // Delete driver first due to onDelete: restrict on shipping_company_id
      if (driverId) await db.delete(users).where(eq(users.id, driverId));
      const restUsers = createdUserIds.filter((id) => id !== driverId);
      if (restUsers.length > 0) await db.delete(users).where(inArray(users.id, restUsers));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  });

  it("1) Preference=refund: drops unavailable item even if substitute is proposed -> delivered", async () => {
    const { order, stops } = await checkout(
      [
        { variantId: varA_80, quantity: 1 },
        { variantId: varA_B_40, quantity: 1 },
      ],
      SUBSTITUTION_PREFERENCES.REFUND,
    );
    const stopId = stops[0].id;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderStopId, stopId));
    const itemB = items.find((i) => i.variantId === varA_B_40)!;

    // Even though the store proposes a cheaper substitute, refund preference must drop the item
    await api("POST", `/api/v1/store/stops/${stopId}/accept`, storeMap.A.token, {
      unavailableItems: [{ orderItemId: itemB.id, substituteVariantId: varA_subCheap_30 }],
    });

    await assignPickupAndDeliver(order.id, stops);

    const [itemBAfter] = await db.select().from(orderItems).where(eq(orderItems.id, itemB.id));
    assert.equal(itemBAfter.isRemovedByStore, true);
    assert.equal(itemBAfter.isSubstituted, false);

    const [subRow] = await db
      .select()
      .from(orderItemSubstitutions)
      .where(eq(orderItemSubstitutions.orderItemId, itemB.id));
    assert.equal(subRow.preference, SUBSTITUTION_PREFERENCES.REFUND);
    assert.equal(subRow.status, SUBSTITUTION_DECISION_STATUSES.REFUNDED);

    const [prodB] = await db.select().from(products).where(eq(products.id, itemB.productId!));
    assert.equal(prodB.isAvailable, false);

    const notifRows = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, customerId), eq(notifications.type, "order:item_decision_resolved")));
    assert.ok(notifRows.length >= 1, "Expected order:item_decision_resolved notification");

    await verifyAndPrintDeliveredOrder({
      title: "Scenario 1: Refund Preference (Item B Dropped)",
      orderId: order.id,
      expectedOriginalSubtotal: 12000,
      expectedFinalSubtotal: 8000,
      expectedBaseFee: insideBaseFee,
      expectedExtraFee: 0,
      expectedCommission: 800,
      expectedStorePayouts: [{ storeKey: "A", expectedPayout: 7200 }],
    });
  });

  it("2) Preference=substitute (cheaper sub): applies substitute at lower price -> delivered", async () => {
    const { order, stops } = await checkout(
      [
        { variantId: varA_80, quantity: 1 },
        { variantId: varA_C_45, quantity: 1 },
      ],
      SUBSTITUTION_PREFERENCES.SUBSTITUTE,
    );
    const stopId = stops[0].id;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderStopId, stopId));
    const itemC = items.find((i) => i.variantId === varA_C_45)!;

    await api("POST", `/api/v1/store/stops/${stopId}/accept`, storeMap.A.token, {
      unavailableItems: [{ orderItemId: itemC.id, substituteVariantId: varA_subCheap_30 }],
    });

    await assignPickupAndDeliver(order.id, stops);

    const [itemCAfter] = await db.select().from(orderItems).where(eq(orderItems.id, itemC.id));
    assert.equal(itemCAfter.isSubstituted, true);
    assert.equal(itemCAfter.isRemovedByStore, false);
    assert.equal(itemCAfter.finalUnitPricePiasters, 3000);

    const [subRow] = await db
      .select()
      .from(orderItemSubstitutions)
      .where(eq(orderItemSubstitutions.orderItemId, itemC.id));
    assert.equal(subRow.preference, SUBSTITUTION_PREFERENCES.SUBSTITUTE);
    assert.equal(subRow.status, SUBSTITUTION_DECISION_STATUSES.APPLIED);
    assert.equal(subRow.chargedUnitPricePiasters, 3000);

    const [prodC] = await db.select().from(products).where(eq(products.id, itemC.productId!));
    assert.equal(prodC.isAvailable, false);

    const notifRows = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, customerId), eq(notifications.type, "order:item_decision_resolved")));
    assert.ok(notifRows.length >= 2, "Expected order:item_decision_resolved notification for substituted item");

    await verifyAndPrintDeliveredOrder({
      title: "Scenario 2: Substitute Preference (45 -> 30 EGP Applied)",
      orderId: order.id,
      expectedOriginalSubtotal: 12500,
      expectedFinalSubtotal: 11000,
      expectedBaseFee: insideBaseFee,
      expectedExtraFee: 0,
      expectedCommission: 1100,
      expectedStorePayouts: [{ storeKey: "A", expectedPayout: 9900 }],
    });
  });

  it("3) Preference=substitute (dearer sub & no sub): auto-refunds both -> delivered", async () => {
    const { order, stops } = await checkout(
      [
        { variantId: varA_100, quantity: 1 },
        { variantId: varA_D_20, quantity: 1 },
        { variantId: varA_E_15, quantity: 1 },
      ],
      SUBSTITUTION_PREFERENCES.SUBSTITUTE,
    );
    const stopId = stops[0].id;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderStopId, stopId));
    const itemD = items.find((i) => i.variantId === varA_D_20)!;
    const itemE = items.find((i) => i.variantId === varA_E_15)!;

    // 35 EGP unavailable < 67.50 EGP (50% of 135 EGP), so partial acceptance proceeds
    await api("POST", `/api/v1/store/stops/${stopId}/accept`, storeMap.A.token, {
      unavailableItems: [
        { orderItemId: itemD.id, substituteVariantId: varA_subExp_60 },
        { orderItemId: itemE.id },
      ],
    });

    await assignPickupAndDeliver(order.id, stops);

    const [itemDAfter] = await db.select().from(orderItems).where(eq(orderItems.id, itemD.id));
    const [itemEAfter] = await db.select().from(orderItems).where(eq(orderItems.id, itemE.id));
    assert.equal(itemDAfter.isRemovedByStore, true);
    assert.equal(itemDAfter.isSubstituted, false);
    assert.equal(itemEAfter.isRemovedByStore, true);
    assert.equal(itemEAfter.isSubstituted, false);

    const subs = await db
      .select()
      .from(orderItemSubstitutions)
      .where(eq(orderItemSubstitutions.orderStopId, stopId));
    assert.equal(subs.length, 2);
    assert.ok(subs.every((s) => s.status === SUBSTITUTION_DECISION_STATUSES.REFUNDED));

    const [prodD] = await db.select().from(products).where(eq(products.id, itemD.productId!));
    const [prodE] = await db.select().from(products).where(eq(products.id, itemE.productId!));
    assert.equal(prodD.isAvailable, false);
    assert.equal(prodE.isAvailable, false);

    await verifyAndPrintDeliveredOrder({
      title: "Scenario 3: Substitute (Dearer 60 EGP & No Sub -> Refunded)",
      orderId: order.id,
      expectedOriginalSubtotal: 13500,
      expectedFinalSubtotal: 10000,
      expectedBaseFee: insideBaseFee,
      expectedExtraFee: 0,
      expectedCommission: 1000,
      expectedStorePayouts: [{ storeKey: "A", expectedPayout: 9000 }],
    });
  });

  it("4A) >= 50% unavailable WITH matching store: auto-replaces store without admin -> delivered", async () => {
    const { order, stops } = await checkout(
      [
        { variantId: varB_60, quantity: 1 },
        { variantId: varB_40, quantity: 1 },
      ],
      SUBSTITUTION_PREFERENCES.REFUND,
    );
    const oldStopId = stops[0].id;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderStopId, oldStopId));
    const itemB60 = items.find((i) => i.variantId === varB_60)!;

    // 60 EGP unavailable >= 50% of 100 EGP -> auto-rejected and reassigned to Store C (no admin)
    const acceptRes = await api<{ rejected?: boolean }>(
      "POST",
      `/api/v1/store/stops/${oldStopId}/accept`,
      storeMap.B.token,
      { unavailableItems: [{ orderItemId: itemB60.id }] },
    );
    assert.equal(acceptRes.rejected, true);

    const allStops = await db
      .select()
      .from(orderStops)
      .where(eq(orderStops.parentOrderId, order.id))
      .orderBy(asc(orderStops.sequenceOrder));
    const oldStop = allStops.find((s) => s.id === oldStopId)!;
    const replacementStop = allStops.find((s) => s.storeId === storeMap.C.id)!;

    assert.equal(oldStop.status, STOP_STATUSES.REJECTED);
    assert.equal(oldStop.subtotalPiasters, 0);
    assert.equal(oldStop.driverPayStorePiasters, 0);
    assert.equal(oldStop.commissionPiasters, 0);

    assert.ok(replacementStop, "Expected automatic replacement stop at Store C");
    assert.equal(replacementStop.replacementAttempt, 1);
    assert.equal(replacementStop.replacedFromStoreName, "Store B");
    assert.equal(replacementStop.subtotalPiasters, 9000);

    // No order:store_changed notification before replacement store accepts
    const beforeAcceptNotifs = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, customerId), eq(notifications.type, "order:store_changed")));
    assert.equal(beforeAcceptNotifs.length, 0);

    // Replacement Store C accepts -> triggers order:store_changed notification
    await api("POST", `/api/v1/store/stops/${replacementStop.id}/accept`, storeMap.C.token, {});

    const afterAcceptNotifs = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, customerId), eq(notifications.type, "order:store_changed")));
    assert.equal(afterAcceptNotifs.length, 1);

    await assignPickupAndDeliver(order.id, [{ id: replacementStop.id, storeId: storeMap.C.id }]);

    await verifyAndPrintDeliveredOrder({
      title: "Scenario 4A: >= 50% Auto-Replaced (Store B -> Store C)",
      orderId: order.id,
      expectedOriginalSubtotal: 10000,
      expectedFinalSubtotal: 9000,
      expectedBaseFee: insideBaseFee,
      expectedExtraFee: 0,
      expectedCommission: 900,
      expectedStorePayouts: [
        { storeKey: "B", expectedPayout: 0 },
        { storeKey: "C", expectedPayout: 8100 },
      ],
    });
  });

  it("4B) >= 50% unavailable WITHOUT matching store (2-store order): drops stop & extra fee -> delivered", async () => {
    const { order, stops } = await checkout(
      [
        { variantId: varA_100, quantity: 1 },
        { variantId: varD_60, quantity: 1 },
        { variantId: varD_40, quantity: 1 },
      ],
      SUBSTITUTION_PREFERENCES.REFUND,
    );
    const stopA = stops.find((s) => s.storeId === storeMap.A.id)!;
    const stopD = stops.find((s) => s.storeId === storeMap.D.id)!;

    const [beforeOrder] = await db.select().from(parentOrders).where(eq(parentOrders.id, order.id));
    assert.equal(beforeOrder.extraStopsFeePiasters, extraStoreFee);

    await api("POST", `/api/v1/store/stops/${stopA.id}/accept`, storeMap.A.token, {});

    const itemsD = await db.select().from(orderItems).where(eq(orderItems.orderStopId, stopD.id));
    const itemD60 = itemsD.find((i) => i.variantId === varD_60)!;

    // 60 EGP unavailable >= 50% of 100 EGP, no matching replacement store -> stop dropped
    const rejD = await api<{ rejected?: boolean }>(
      "POST",
      `/api/v1/store/stops/${stopD.id}/accept`,
      storeMap.D.token,
      { unavailableItems: [{ orderItemId: itemD60.id }] },
    );
    assert.equal(rejD.rejected, true);

    const [afterDropStopD] = await db.select().from(orderStops).where(eq(orderStops.id, stopD.id));
    assert.equal(afterDropStopD.status, STOP_STATUSES.REJECTED);
    assert.equal(afterDropStopD.subtotalPiasters, 0);
    assert.equal(afterDropStopD.driverPayStorePiasters, 0);
    assert.equal(afterDropStopD.commissionPiasters, 0);

    const [afterDropOrder] = await db.select().from(parentOrders).where(eq(parentOrders.id, order.id));
    assert.equal(afterDropOrder.stopsCount, 1);
    assert.equal(afterDropOrder.extraStopsFeePiasters, 0);

    const removedNotifs = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, customerId), eq(notifications.type, "order:store_removed")));
    assert.equal(removedNotifs.length, 1);

    await assignPickupAndDeliver(order.id, [{ id: stopA.id, storeId: storeMap.A.id }]);

    await verifyAndPrintDeliveredOrder({
      title: "Scenario 4B: >= 50% No Replacement (Store D Dropped)",
      orderId: order.id,
      expectedOriginalSubtotal: 20000,
      expectedFinalSubtotal: 10000,
      expectedBaseFee: insideBaseFee,
      expectedExtraFee: 0,
      expectedCommission: 1000,
      expectedStorePayouts: [
        { storeKey: "A", expectedPayout: 9000 },
        { storeKey: "D", expectedPayout: 0 },
      ],
    });
  });

  it("5) Cumulative summary match from shipping company stats & commission APIs", async () => {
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

    printComparisonTable("Cumulative Summary (5 Orders - Shipping & Commission APIs)", [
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

    assert.equal(statsRes.stats.orders.delivered, 5);
    assert.equal(cumulative.grossSalesPiasters, 48000);
    assert.equal(cumulative.commissionPiasters, 4800);
    assert.equal(statsRes.stats.sales.grossSalesPiasters, cumulative.grossSalesPiasters);
    assert.equal(statsRes.stats.sales.deliveryFeesPiasters, cumulative.deliveryFeesPiasters);
    assert.equal(statsRes.stats.sales.netToCompanyPiasters, cumulative.deliveryFeesPiasters);
    assert.equal(statsRes.stats.owed.outstandingPiasters, cumulative.commissionPiasters);
    assert.equal(commissionRes.commission.outstandingPiasters, cumulative.commissionPiasters);
  });
});
