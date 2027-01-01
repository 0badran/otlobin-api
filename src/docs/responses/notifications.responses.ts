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
    },
  ],
  "POST /api/v1/notifications/{id}/read": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: markNotificationReadResponseSchema,
    },
  ],
  "POST /api/v1/notifications/read-all": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: markAllNotificationsReadResponseSchema,
    },
  ],
};
