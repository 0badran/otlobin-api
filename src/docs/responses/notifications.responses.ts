import { z } from "zod";
import { isoDateTimeSchema, nullableIsoDateTimeSchema } from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const notificationItemSchema = z
  .object({
    id: z.number().int(),
    type: z.string(),
    body: z.string(),
    createdAt: isoDateTimeSchema,
    readAt: nullableIsoDateTimeSchema,
  })
  .strict();

const listNotificationsResponseSchema = z
  .object({
    notifications: z.array(notificationItemSchema),
    nextCursor: z.number().int().nullable(),
    unreadCount: z.number().int(),
  })
  .strict();

const markNotificationReadResponseSchema = z
  .object({
    notification: notificationItemSchema,
  })
  .strict();

const markAllNotificationsReadResponseSchema = z
  .object({
    updated: z.number().int(),
  })
  .strict();

export const notificationsResponses: EndpointResponsesMap = {
  "GET /api/v1/notifications": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: listNotificationsResponseSchema,
      body: {
        notifications: [
          {
            id: 24,
            type: "order:driver_assigned",
            body: "تم تعيين مندوب توصيل للطلب OI-482910",
            createdAt: "2026-12-27T14:20:00.000Z",
            readAt: null,
          },
          {
            id: 23,
            type: "commission:claim_accepted",
            body: "تم قبول مطالبة العمولة بمبلغ 125.00 جنيه",
            createdAt: "2026-12-26T18:00:00.000Z",
            readAt: "2026-12-26T18:10:00.000Z",
          },
        ],
        nextCursor: 23,
        unreadCount: 1,
      },
    },
  ],
  "POST /api/v1/notifications/{id}/read": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: markNotificationReadResponseSchema,
      body: {
        notification: {
          id: 24,
          type: "order:driver_assigned",
          body: "تم تعيين مندوب توصيل للطلب OI-482910",
          createdAt: "2026-12-27T14:20:00.000Z",
          readAt: "2026-12-27T14:25:00.000Z",
        },
      },
    },
  ],
  "POST /api/v1/notifications/read-all": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: markAllNotificationsReadResponseSchema,
      body: {
        updated: 3,
      },
    },
  ],
};
