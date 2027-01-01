import fs from "node:fs";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { z } from "zod";
import { BRAND_NAME } from "./config/constants.ts";
import { env, getCorsOrigin } from "./config/env.ts";
import { ALL_AUDIENCES } from "./docs/audiences.ts";
import { buildAudienceOpenApiSpec, buildOpenApiSpec } from "./docs/openapi.ts";
import { buildPostmanCollection } from "./docs/postman.ts";
import { zodEgyptianErrorMap } from "./locales/zod-eg.ts";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.ts";
import { adminRouter } from "./modules/admin/index.ts";
import { shippingCompanyRouter } from "./modules/shipping-company/index.ts";
import { authRouter } from "./modules/auth/auth.routes.ts";
import { cartRouter } from "./modules/cart/cart.routes.ts";
import { customerRouter } from "./modules/customer/index.ts";
import { driverRouter } from "./modules/driver/driver.routes.ts";
import { geoRouter } from "./modules/geo/index.ts";
import { notificationsRouter } from "./modules/notifications/index.ts";
import { ordersRouter } from "./modules/orders/index.ts";
import { storeRouter } from "./modules/store/index.ts";
import { systemRouter } from "./modules/system/index.ts";
import { logger } from "./services/notification.service.ts";

export function createApp() {
  z.config({ localeError: zodEgyptianErrorMap });
  const app = express();

  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

  app.use(helmet());
  app.use(
    cors({
      origin: getCorsOrigin(),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(
    pinoHttp({
      logger,
    }),
  );

  app.use("/uploads", express.static(env.UPLOAD_DIR));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", brand: BRAND_NAME });
  });

  const openApiSpec = buildOpenApiSpec();

  app.get("/docs/openapi.json", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json(openApiSpec);
  });

  for (const audience of ALL_AUDIENCES) {
    const audienceSpec = buildAudienceOpenApiSpec(audience, openApiSpec);
    app.get(`/docs/openapi/${audience}.json`, (_req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.json(audienceSpec);
    });

    app.get(`/docs/postman/${audience}`, (req, res) => {
      const host = req.get("host");
      const baseUrl = host ? `${req.protocol}://${host}` : undefined;
      const collection = buildPostmanCollection(audience, {
        baseUrl,
        spec: openApiSpec,
      });

      res.setHeader("Cache-Control", "no-store");
      if (req.query.download === "1") {
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="engzz-${audience}.postman_collection.json"`,
        );
      }
      res.json(collection);
    });
  }

  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use("/api/v1", systemRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/customer", customerRouter);
  app.use("/api/v1/cart", cartRouter);
  app.use("/api/v1/orders", ordersRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/store", storeRouter);
  app.use("/api/v1/driver", driverRouter);
  app.use("/api/v1/shipping-company", shippingCompanyRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/geo", geoRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
