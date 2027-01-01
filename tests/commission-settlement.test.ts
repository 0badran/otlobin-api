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
  driverProfiles,
  financialLedger,
  orderOtps,
  parentOrders,
  products,
  productVariants,
  shippingCompanyCommissionClaims,
  storeCategories,
  stores,
  storeUsers,
  users,
} from "../src/db/schema/index.ts";
import { issueSessionTokens } from "../src/modules/auth/auth.service.ts";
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

interface ErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

interface ClaimDto {
  id: number;
  shippingCompanyId: number;
  periodStart: string;
  periodEnd: string;
  amountPiasters: number;
  entryCount: number;
  status: string;
  referenceNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
}

interface CommissionSummaryDto {
  outstandingPiasters: number;
  entryCount: number;
  pendingClaim: ClaimDto | null;
  canClaim: boolean;
  recentClaims: ClaimDto[];
}

interface OverviewCompanyRowDto {
  companyId: number;
  companyName: string | null;
  outstandingPiasters: number;
  outstandingEntryCount: number;
  pendingClaimPiasters: number;
  pendingClaimCount: number;
  acceptedInRangePiasters: number;
  acceptedInRangeCount: number;
}

describe("Commission Settlement Lifecycle (Rejection, Acceptance, Watermark Isolation & Zero Guard)", () => {
  const runId = String(Date.now()).slice(-6);
  const phone = (idx: number) => `015${runId}${String(idx).padStart(2, "0")}`;
  const INSIDE_COORDS = { lat: 31.095, lng: 31.3035 };

  let prevLogLevel = logger.level;
  let server: http.Server;
  let baseUrl = "";

  // IDs للتنظيف التلقائي في after()
  let categoryId = 0;
  let companyId = 0;
  let companyToken = "";
  let driverId = 0;
  let driverToken = "";
  let customerId = 0;
  let customerToken = "";
  let adminToken = "";
  let storeId = 0;
  let storeToken = "";
  let addressId = 0;
  let variantId = 0; // 100 EGP, 10% category commission => 10 EGP (1000 piasters) per unit

  const createdUserIds: number[] = [];
  const createdStoreIds: number[] = [];
  const createdOrderIds: number[] = [];

  // Shared across sequential test scenarios
  let order1Id = 0;
  let order2Id = 0;
  let order3Id = 0;
  let claim1Id = 0;
  let claim2Id = 0;
  let claim3Id = 0;

  async function apiRaw<T = Record<string, unknown>>(
    method: string,
    path: string,
    token: string,
    body?: unknown,
  ): Promise<{ status: number; data: T }> {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as T;
    return { status: res.status, data };
  }

  async function api<T = Record<string, unknown>>(
    method: string,
    path: string,
    token: string,
    body?: unknown,
  ): Promise<T> {
    const { status, data } = await apiRaw<T>(method, path, token, body);
    assert.ok(
      status >= 200 && status < 300,
      `${method} ${path} failed (${status}): ${JSON.stringify(data)}`,
    );
    return data;
  }

  async function deliverOrder(quantity: number): Promise<number> {
    await api("DELETE", "/api/v1/cart", customerToken);
    await api("POST", "/api/v1/cart/items", customerToken, { variantId, quantity });

    const checkout = await api<{
      order: { id: number; orderNumber: string };
      stops: Array<{ id: number; storeId: number }>;
    }>("POST", "/api/v1/orders/checkout", customerToken, {
      addressId,
      substitutionPreference: "refund",
    });

    const orderId = checkout.order.id;
    createdOrderIds.push(orderId);
    const stop = checkout.stops[0];
    assert.ok(stop, "Checkout should create at least one stop");

    await api("POST", `/api/v1/store/stops/${stop.id}/accept`, storeToken, {});
    await api("POST", `/api/v1/shipping-company/orders/${orderId}/assign-driver`, companyToken, {
      driverId,
    });

    const arrive = await api<{ pickupCode: string }>(
      "POST",
      `/api/v1/driver/stops/${stop.id}/arrive`,
      driverToken,
      INSIDE_COORDS,
    );
    await api("POST", `/api/v1/store/stops/${stop.id}/verify-pickup`, storeToken, {
      code: arrive.pickupCode,
    });

    await api("POST", `/api/v1/driver/orders/${orderId}/deliver`, driverToken);
    return orderId;
  }

  async function getCompanyOverviewRow(): Promise<OverviewCompanyRowDto> {
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const to = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const res = await api<{ overview: { companies: OverviewCompanyRowDto[] } }>(
      "GET",
      `/api/v1/admin/commission/overview?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      adminToken,
    );
    const row = res.overview.companies.find((c) => c.companyId === companyId);
    assert.ok(row, `Company ${companyId} missing from admin commission overview`);
    return row;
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

    // Isolated category: 10% commission (1000 bps)
    const [cat] = await db
      .insert(storeCategories)
      .values({
        slug: `settle-${runId}`,
        name: `فئة تسوية ${runId}`,
        defaultCommissionBps: 1000,
        allowMultiStop: true,
        isActive: true,
      })
      .returning();
    categoryId = cat.id;

    const pwHash = await bcrypt.hash("Test123456!", 10);

    // Shipping company
    const [company] = await db
      .insert(users)
      .values({
        phone: phone(1),
        name: `مدير شركة تسوية ${runId}`,
        companyName: `شركة تسوية ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.SHIPPING_COMPANY,
      })
      .returning();
    companyId = company.id;
    createdUserIds.push(company.id);
    companyToken = (await issueSessionTokens(company, `settle-comp-${runId}`)).accessToken;

    // Driver under company
    const [driver] = await db
      .insert(users)
      .values({
        phone: phone(2),
        name: `سائق تسوية ${runId}`,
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
    driverToken = (await issueSessionTokens(driver, `settle-driver-${runId}`)).accessToken;

    // Customer
    const [customer] = await db
      .insert(users)
      .values({
        email: `settle-cust-${runId}@example.test`,
        phone: phone(3),
        name: `عميل تسوية ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.CUSTOMER,
      })
      .returning();
    customerId = customer.id;
    createdUserIds.push(customer.id);
    customerToken = (await issueSessionTokens(customer, `settle-cust-${runId}`)).accessToken;

    // Admin
    const [admin] = await db
      .insert(users)
      .values({
        email: `settle-admin-${runId}@example.test`,
        phone: phone(4),
        name: `أدمن تسوية ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.ADMIN,
      })
      .returning();
    createdUserIds.push(admin.id);
    adminToken = (await issueSessionTokens(admin, `settle-admin-${runId}`)).accessToken;

    // Address inside Nabroh
    const addrRes = await api<{ address: { id: number } }>(
      "POST",
      "/api/v1/customer/addresses",
      customerToken,
      {
        label: "داخل نبروه",
        street: "شارع الثورة - اختبار تسوية",
        phone: phone(3),
        ...INSIDE_COORDS,
        isDefault: true,
      },
    );
    addressId = addrRes.address.id;

    // Store & owner
    const [store] = await db
      .insert(stores)
      .values({
        categoryId,
        name: `متجر تسوية ${runId}`,
        phone: phone(10),
        addressText: "نبروه - اختبار تسوية",
        ...INSIDE_COORDS,
        isApproved: true,
        manualOverride: MANUAL_STORE_OVERRIDES.FORCE_OPEN,
      })
      .returning();
    storeId = store.id;
    createdStoreIds.push(store.id);

    const [owner] = await db
      .insert(users)
      .values({
        phone: phone(11),
        name: `مالك متجر تسوية ${runId}`,
        passwordHash: pwHash,
        role: USER_ROLES.STORE_USER,
      })
      .returning();
    createdUserIds.push(owner.id);
    await db
      .insert(storeUsers)
      .values({ userId: owner.id, storeId: store.id, staffRole: "owner" });
    storeToken = (await issueSessionTokens(owner, `settle-store-${runId}`)).accessToken;

    // Product & variant: 100 EGP (10000 piasters), 10% commission = 10 EGP (1000 piasters) per unit
    const [product] = await db
      .insert(products)
      .values({
        storeId,
        name: `منتج تسوية ${runId}`,
        unitType: UNIT_TYPES.PIECE,
        isAvailable: true,
        isArchived: false,
      })
      .returning();

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId: product.id,
        label: "قطعة",
        unitType: UNIT_TYPES.PIECE,
        pricePiasters: 10000,
        discountType: DISCOUNT_TYPES.NONE,
        discountValue: 0,
        isAvailable: true,
        isArchived: false,
      })
      .returning();
    variantId = variant.id;
  });

  after(async () => {
    logger.level = prevLogLevel;
    try {
      // 1. Financial ledger rows referencing orders, company, or customer
      const ledgerConds = [];
      if (createdOrderIds.length > 0) {
        ledgerConds.push(inArray(financialLedger.parentOrderId, createdOrderIds));
      }
      if (companyId) ledgerConds.push(eq(financialLedger.shippingCompanyId, companyId));
      if (customerId) ledgerConds.push(eq(financialLedger.customerId, customerId));
      if (ledgerConds.length > 0) {
        await db.delete(financialLedger).where(or(...ledgerConds));
      }

      // 2. Commission claims before users (onDelete: restrict on shippingCompanyId & submittedBy)
      if (companyId) {
        await db
          .delete(shippingCompanyCommissionClaims)
          .where(eq(shippingCompanyCommissionClaims.shippingCompanyId, companyId));
      }

      // 3. OTPs
      if (driverId) await db.delete(orderOtps).where(eq(orderOtps.driverId, driverId));

      // 4. Orders
      if (createdOrderIds.length > 0) {
        await db.delete(parentOrders).where(inArray(parentOrders.id, createdOrderIds));
      }

      // 5. Carts & addresses
      if (customerId) {
        await db.delete(carts).where(eq(carts.customerId, customerId));
        await db.delete(addresses).where(eq(addresses.userId, customerId));
      }

      // 6. Stores
      if (createdStoreIds.length > 0) {
        await db.delete(stores).where(inArray(stores.id, createdStoreIds));
      }

      // 7. Store category
      if (categoryId) {
        await db.delete(storeCategories).where(eq(storeCategories.id, categoryId));
      }

      // 8. Users: delete driver first (shipping_company_id has onDelete: restrict)
      if (driverId) await db.delete(users).where(eq(users.id, driverId));
      const restUsers = createdUserIds.filter((id) => id !== driverId);
      if (restUsers.length > 0) {
        await db.delete(users).where(inArray(users.id, restUsers));
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  });

  it("1) Shipping company submits claim -> Admin rejects it (balance remains outstanding)", async () => {
    // Order #1: qty 2 => 200 EGP subtotal => 20 EGP (2000 piasters) commission
    order1Id = await deliverOrder(2);

    const beforeClaim = await api<{ commission: CommissionSummaryDto }>(
      "GET",
      "/api/v1/shipping-company/commission",
      companyToken,
    );
    assert.equal(beforeClaim.commission.outstandingPiasters, 2000);
    assert.equal(beforeClaim.commission.entryCount, 1);
    assert.equal(beforeClaim.commission.canClaim, true);
    assert.equal(beforeClaim.commission.pendingClaim, null);

    // Submit claim #1
    const submitRes = await apiRaw<{ claim: ClaimDto }>(
      "POST",
      "/api/v1/shipping-company/commission/claims",
      companyToken,
      { referenceNote: "تحويل فودافون كاش #1001" },
    );
    assert.equal(submitRes.status, 201);
    const claim1 = submitRes.data.claim;
    claim1Id = claim1.id;
    assert.equal(claim1.status, "pending");
    assert.equal(claim1.amountPiasters, 2000);
    assert.equal(claim1.entryCount, 1);
    assert.equal(claim1.referenceNote, "تحويل فودافون كاش #1001");

    // Duplicate claim while pending must be rejected with 409 CLAIM_ALREADY_PENDING
    const dupRes = await apiRaw<ErrorPayload>(
      "POST",
      "/api/v1/shipping-company/commission/claims",
      companyToken,
      { referenceNote: "محاولة مكررة" },
    );
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.data.error?.code, "CLAIM_ALREADY_PENDING");

    // Admin sees claim #1 in pending list
    const listRes = await api<{ claims: ClaimDto[]; total: number }>(
      "GET",
      `/api/v1/admin/commission/claims?status=pending&companyId=${companyId}`,
      adminToken,
    );
    assert.ok(listRes.claims.some((c) => c.id === claim1Id));

    // Admin inspects claim #1 detail
    const detailRes = await api<{
      claim: ClaimDto;
      entries: Array<{ id: number; amountPiasters: number; parentOrderId: number | null }>;
    }>("GET", `/api/v1/admin/commission/claims/${claim1Id}`, adminToken);
    assert.equal(detailRes.entries.length, 1);
    assert.equal(detailRes.entries[0].amountPiasters, 2000);
    assert.equal(detailRes.entries[0].parentOrderId, order1Id);

    // Admin rejects claim #1
    const rejectReason = "لم يصل التحويل للحساب البنكي";
    const rejectRes = await api<{ claim: ClaimDto }>(
      "PATCH",
      `/api/v1/admin/commission/claims/${claim1Id}/reject`,
      adminToken,
      { reason: rejectReason },
    );
    assert.equal(rejectRes.claim.status, "rejected");
    assert.equal(rejectRes.claim.rejectionReason, rejectReason);
    assert.ok(rejectRes.claim.reviewedAt !== null);

    // DB ledger row must still be unsettled (commissionClaimId = null)
    const ledgerRows = await db
      .select()
      .from(financialLedger)
      .where(eq(financialLedger.shippingCompanyId, companyId))
      .orderBy(asc(financialLedger.id));
    const commRows = ledgerRows.filter(
      (r) => r.entryType === LEDGER_ENTRY_TYPES.COMMISSION_ACCRUED,
    );
    assert.equal(commRows.length, 1);
    assert.equal(commRows[0].commissionClaimId, null);

    // Shipping company summary shows balance still outstanding & canClaim true
    const afterReject = await api<{ commission: CommissionSummaryDto }>(
      "GET",
      "/api/v1/shipping-company/commission",
      companyToken,
    );
    assert.equal(afterReject.commission.outstandingPiasters, 2000);
    assert.equal(afterReject.commission.canClaim, true);
    assert.equal(afterReject.commission.pendingClaim, null);

    // Admin overview reflects rejection
    const overviewRow = await getCompanyOverviewRow();
    assert.equal(overviewRow.outstandingPiasters, 2000);
    assert.equal(overviewRow.pendingClaimPiasters, 0);
    assert.equal(overviewRow.acceptedInRangePiasters, 0);

    // Attempting to accept a rejected claim must fail with 409 CLAIM_NOT_PENDING
    const reAcceptRes = await apiRaw<ErrorPayload>(
      "PATCH",
      `/api/v1/admin/commission/claims/${claim1Id}/accept`,
      adminToken,
    );
    assert.equal(reAcceptRes.status, 409);
    assert.equal(reAcceptRes.data.error?.code, "CLAIM_NOT_PENDING");

    printComparisonTable("Scenario 1: After Admin Rejection of Claim #1", [
      {
        label: "Claim #1 Submitted Amount",
        expectedPiasters: 2000,
        actualPiasters: claim1.amountPiasters,
      },
      {
        label: "Company Outstanding (after reject)",
        expectedPiasters: 2000,
        actualPiasters: afterReject.commission.outstandingPiasters,
      },
      {
        label: "Admin Overview Outstanding",
        expectedPiasters: 2000,
        actualPiasters: overviewRow.outstandingPiasters,
      },
      {
        label: "Admin Overview Pending Claims",
        expectedPiasters: 0,
        actualPiasters: overviewRow.pendingClaimPiasters,
      },
      {
        label: "Admin Overview Accepted in Range",
        expectedPiasters: 0,
        actualPiasters: overviewRow.acceptedInRangePiasters,
      },
    ]);
  });

  it("2) Resubmit after new order -> Admin accepts with watermark isolation", async () => {
    // Order #2: qty 3 => 300 EGP subtotal => 30 EGP (3000 piasters) commission
    order2Id = await deliverOrder(3);

    // Submit claim #2 covering Order #1 (2000) + Order #2 (3000) = 5000 piasters
    const submitRes = await apiRaw<{ claim: ClaimDto }>(
      "POST",
      "/api/v1/shipping-company/commission/claims",
      companyToken,
      { referenceNote: "تحويل إنستاباي #2002" },
    );
    assert.equal(submitRes.status, 201);
    const claim2 = submitRes.data.claim;
    claim2Id = claim2.id;
    assert.equal(claim2.status, "pending");
    assert.equal(claim2.amountPiasters, 5000);
    assert.equal(claim2.entryCount, 2);

    // While claim #2 is pending, deliver Order #3: qty 1 => 100 EGP => 10 EGP (1000 piasters)
    order3Id = await deliverOrder(1);

    // Admin accepts claim #2 -> must settle ONLY Orders #1 & #2 (watermark isolation)
    const acceptRes = await api<{ claim: ClaimDto }>(
      "PATCH",
      `/api/v1/admin/commission/claims/${claim2Id}/accept`,
      adminToken,
    );
    assert.equal(acceptRes.claim.status, "accepted");
    assert.equal(acceptRes.claim.amountPiasters, 5000);
    assert.ok(acceptRes.claim.reviewedAt !== null);

    // DB check on financial_ledger
    const commRows = (
      await db
        .select()
        .from(financialLedger)
        .where(eq(financialLedger.shippingCompanyId, companyId))
        .orderBy(asc(financialLedger.id))
    ).filter((r) => r.entryType === LEDGER_ENTRY_TYPES.COMMISSION_ACCRUED);

    const settledRows = commRows.filter((r) => r.commissionClaimId === claim2Id);
    const unsettledRows = commRows.filter((r) => r.commissionClaimId === null);
    const settledSum = settledRows.reduce((sum, r) => sum + r.amountPiasters, 0);
    const unsettledSum = unsettledRows.reduce((sum, r) => sum + r.amountPiasters, 0);

    assert.equal(settledRows.length, 2);
    assert.equal(settledSum, 5000);
    assert.deepEqual(
      settledRows.map((r) => r.parentOrderId).sort((a, b) => (a ?? 0) - (b ?? 0)),
      [order1Id, order2Id].sort((a, b) => a - b),
    );
    assert.equal(unsettledRows.length, 1);
    assert.equal(unsettledSum, 1000);
    assert.equal(unsettledRows[0].parentOrderId, order3Id);

    // Admin claim #2 detail shows the 2 settled entries totaling 5000
    const detailRes = await api<{
      claim: ClaimDto;
      entries: Array<{ id: number; amountPiasters: number }>;
    }>("GET", `/api/v1/admin/commission/claims/${claim2Id}`, adminToken);
    assert.equal(detailRes.entries.length, 2);
    assert.equal(
      detailRes.entries.reduce((s, e) => s + e.amountPiasters, 0),
      5000,
    );

    // Shipping company summary shows only Order #3 (1000) remaining
    const afterAccept = await api<{ commission: CommissionSummaryDto }>(
      "GET",
      "/api/v1/shipping-company/commission",
      companyToken,
    );
    assert.equal(afterAccept.commission.outstandingPiasters, 1000);
    assert.equal(afterAccept.commission.entryCount, 1);
    assert.equal(afterAccept.commission.canClaim, true);
    assert.equal(afterAccept.commission.pendingClaim, null);

    // Admin overview reflects settled 5000 and remaining 1000
    const overviewRow = await getCompanyOverviewRow();
    assert.equal(overviewRow.outstandingPiasters, 1000);
    assert.equal(overviewRow.pendingClaimPiasters, 0);
    assert.equal(overviewRow.acceptedInRangePiasters, 5000);
    assert.equal(overviewRow.acceptedInRangeCount, 1);

    // Attempting to reject an accepted claim must fail with 409 CLAIM_NOT_PENDING
    const reRejectRes = await apiRaw<ErrorPayload>(
      "PATCH",
      `/api/v1/admin/commission/claims/${claim2Id}/reject`,
      adminToken,
      { reason: "محاولة رفض بعد القبول" },
    );
    assert.equal(reRejectRes.status, 409);
    assert.equal(reRejectRes.data.error?.code, "CLAIM_NOT_PENDING");

    printComparisonTable("Scenario 2: After Admin Acceptance of Claim #2 (Watermark Isolation)", [
      {
        label: "Settled Ledger Sum (Orders #1 & #2)",
        expectedPiasters: 5000,
        actualPiasters: settledSum,
      },
      {
        label: "Unsettled Ledger Sum (Order #3 isolated)",
        expectedPiasters: 1000,
        actualPiasters: unsettledSum,
      },
      {
        label: "Company Outstanding API",
        expectedPiasters: 1000,
        actualPiasters: afterAccept.commission.outstandingPiasters,
      },
      {
        label: "Admin Overview Accepted in Range",
        expectedPiasters: 5000,
        actualPiasters: overviewRow.acceptedInRangePiasters,
      },
      {
        label: "Admin Overview Outstanding",
        expectedPiasters: 1000,
        actualPiasters: overviewRow.outstandingPiasters,
      },
    ]);
  });

  it("3) Settle remaining balance to zero & verify zero-balance claim is rejected", async () => {
    const submitRes = await apiRaw<{ claim: ClaimDto }>(
      "POST",
      "/api/v1/shipping-company/commission/claims",
      companyToken,
      { referenceNote: "تحويل متبقي #3003" },
    );
    assert.equal(submitRes.status, 201);
    const claim3 = submitRes.data.claim;
    claim3Id = claim3.id;
    assert.equal(claim3.amountPiasters, 1000);
    assert.equal(claim3.entryCount, 1);

    const acceptRes = await api<{ claim: ClaimDto }>(
      "PATCH",
      `/api/v1/admin/commission/claims/${claim3Id}/accept`,
      adminToken,
    );
    assert.equal(acceptRes.claim.status, "accepted");

    // Balance is now 0
    const afterFinal = await api<{ commission: CommissionSummaryDto }>(
      "GET",
      "/api/v1/shipping-company/commission",
      companyToken,
    );
    assert.equal(afterFinal.commission.outstandingPiasters, 0);
    assert.equal(afterFinal.commission.entryCount, 0);
    assert.equal(afterFinal.commission.canClaim, false);
    assert.equal(afterFinal.commission.pendingClaim, null);

    // Zero-balance claim submission must fail with 400 NO_OUTSTANDING_COMMISSION
    const zeroRes = await apiRaw<ErrorPayload>(
      "POST",
      "/api/v1/shipping-company/commission/claims",
      companyToken,
      { referenceNote: "محاولة برصيد صفر" },
    );
    assert.equal(zeroRes.status, 400);
    assert.equal(zeroRes.data.error?.code, "NO_OUTSTANDING_COMMISSION");

    // Admin overview reflects total settled 6000 across 2 accepted claims
    const overviewRow = await getCompanyOverviewRow();
    assert.equal(overviewRow.outstandingPiasters, 0);
    assert.equal(overviewRow.acceptedInRangePiasters, 6000);
    assert.equal(overviewRow.acceptedInRangeCount, 2);

    printComparisonTable("Scenario 3: Final Zero-Balance Settlement Summary", [
      {
        label: "Claim #3 Settled Amount (Order #3)",
        expectedPiasters: 1000,
        actualPiasters: claim3.amountPiasters,
      },
      {
        label: "Company Outstanding (final)",
        expectedPiasters: 0,
        actualPiasters: afterFinal.commission.outstandingPiasters,
      },
      {
        label: "Admin Overview Outstanding (final)",
        expectedPiasters: 0,
        actualPiasters: overviewRow.outstandingPiasters,
      },
      {
        label: "Admin Overview Total Accepted (2 claims)",
        expectedPiasters: 6000,
        actualPiasters: overviewRow.acceptedInRangePiasters,
      },
    ]);
  });
});
