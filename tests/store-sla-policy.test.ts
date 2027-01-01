import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STOP_STATUSES } from "../src/config/constants.ts";
import { buildOpenApiSpec } from "../src/docs/openapi.ts";
import { buildPostmanCollection } from "../src/docs/postman.ts";
import { MESSAGES } from "../src/locales/ar.ts";
import {
  adminOverdueStopsQuerySchema,
  reassignStopStoreBody,
} from "../src/modules/admin/admin.schema.ts";
import { assertStopEligibleForAdminReassign } from "../src/modules/admin/admin-operations.routes.ts";
import { AppError } from "../src/utils/errors.ts";

describe("store SLA escalation & admin manual reassignment policy", () => {
  it("validates reassignStopStoreBody with optional reason and empty default", () => {
    assert.deepEqual(reassignStopStoreBody.parse(undefined), {});
    assert.deepEqual(reassignStopStoreBody.parse({}), {});
    assert.deepEqual(
      reassignStopStoreBody.parse({ reason: "تأخر المتجر في الرد" }),
      { reason: "تأخر المتجر في الرد" },
    );
    assert.equal(reassignStopStoreBody.safeParse({ reason: "أ" }).success, false);
  });

  it("validates adminOverdueStopsQuerySchema defaults, Arabic digits, and bounds", () => {
    assert.deepEqual(adminOverdueStopsQuerySchema.parse({}), { limit: 50, offset: 0 });
    assert.deepEqual(
      adminOverdueStopsQuerySchema.parse({ limit: "٢٥", offset: "١٠" }),
      { limit: 25, offset: 10 },
    );
    assert.equal(adminOverdueStopsQuerySchema.safeParse({ limit: 0 }).success, false);
    assert.equal(adminOverdueStopsQuerySchema.safeParse({ limit: 201 }).success, false);
    assert.equal(adminOverdueStopsQuerySchema.safeParse({ offset: -1 }).success, false);
  });

  it("removes unused STOP_STATUSES.TIMED_OUT", () => {
    assert.equal("TIMED_OUT" in STOP_STATUSES, false);
    assert.equal(Object.values(STOP_STATUSES).includes("timed_out" as never), false);
  });

  it("uses updated Arabic SLA warning, admin alert, and store reassignment messages", () => {
    const warning = MESSAGES.notifications.storeSlaDeadlineWarningBody("OI-123-1", 2);
    assert.ok(warning.includes("OI-123-1"));
    assert.ok(warning.includes("إبلاغ الإدارة"));
    assert.equal(warning.includes("يُعتبر الطلب مرفوضاً"), false);

    const adminBody = MESSAGES.notifications.adminStoreNoResponseBody(
      "سوبر ماركت البركة",
      "OI-123-1",
      "OI-123",
      5,
    );
    assert.ok(adminBody.includes("سوبر ماركت البركة"));
    assert.ok(adminBody.includes("OI-123"));
    assert.ok(adminBody.includes("OI-123-1"));
    assert.ok(adminBody.includes("5"));

    assert.ok(MESSAGES.notifications.storeReassignedByAdminBody("OI-123-1").includes("OI-123-1"));
    assert.ok(MESSAGES.notifications.storeDroppedByAdminBody("OI-123-1").includes("OI-123-1"));
  });

  it("documents admin overdue/reassign endpoints and updated realtime events in OpenAPI and Postman", () => {
    const spec = buildOpenApiSpec();
    assert.ok(spec.paths?.["/api/v1/admin/stops/overdue"]?.get);
    assert.ok(spec.paths?.["/api/v1/admin/stops/{stopId}/reassign-store"]?.post);

    const adminCollection = buildPostmanCollection("admin");
    assert.ok(adminCollection.variable.some((v) => v.key === "stopId"));
    assert.ok(adminCollection.info.description.includes("admin:store_no_response"));
    assert.ok(adminCollection.info.description.includes("/api/v1/admin/stops/overdue"));

    const storeCollection = buildPostmanCollection("store");
    assert.ok(storeCollection.info.description.includes("store:stop_reassigned"));
    assert.equal(storeCollection.info.description.includes("store:stop_timeout"), false);
  });

  it("blocks admin store reassignment before SLA deadline expires", () => {
    const deadline = new Date("2026-12-30T14:05:00.000Z");

    assert.throws(
      () =>
        assertStopEligibleForAdminReassign(
          { status: STOP_STATUSES.ACCEPTED, slaDeadlineAt: deadline },
          new Date("2026-12-30T14:06:00.000Z"),
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === "INVALID_STOP_STATE" &&
        err.message === MESSAGES.admin.stopNotAwaitingStore,
    );

    assert.throws(
      () =>
        assertStopEligibleForAdminReassign(
          { status: STOP_STATUSES.AWAITING_STORE, slaDeadlineAt: deadline },
          new Date(deadline.getTime() - 1),
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === "SLA_DEADLINE_NOT_REACHED" &&
        err.message === MESSAGES.admin.stopSlaDeadlineNotReached,
    );

    assert.doesNotThrow(() =>
      assertStopEligibleForAdminReassign(
        { status: STOP_STATUSES.AWAITING_STORE, slaDeadlineAt: deadline },
        deadline,
      ),
    );
    assert.doesNotThrow(() =>
      assertStopEligibleForAdminReassign(
        { status: STOP_STATUSES.AWAITING_STORE, slaDeadlineAt: deadline },
        new Date(deadline.getTime() + 60_000),
      ),
    );
  });
});
