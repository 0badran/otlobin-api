import http from "node:http";
import { createApp } from "./app.ts";
import { BRAND_NAME } from "./config/constants.ts";
import { env } from "./config/env.ts";
import { pool } from "./db/index.ts";
import {
  startArchivedProductPurgeJob,
  stopArchivedProductPurgeJob,
} from "./jobs/archived-product-purge.job.ts";
import {
  startSlaEscalationPoller,
  stopSlaEscalationPoller,
} from "./jobs/sla-escalation.job.ts";
import {
  startStoreReliabilityJob,
  stopStoreReliabilityJob,
} from "./jobs/store-reliability.job.ts";
import { initSocketServer } from "./realtime/socket.ts";
import { logger } from "./services/notification.service.ts";
import { verifyAccessToken } from "./services/token.service.ts";

// Check database connection.
try {
  await pool.query("SELECT 1");
  logger.info("Database connected successfully");
} catch (err) {
  logger.error("Database connection failed");
  process.exit(1);
}

const app = createApp();
const httpServer = http.createServer(app);

const io = initSocketServer(httpServer, verifyAccessToken);
startSlaEscalationPoller(15_000);
startStoreReliabilityJob();
startArchivedProductPurgeJob();

httpServer.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, `${BRAND_NAME} API listening`);
});

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  logger.info({ signal }, "Shutting down gracefully");

  const forceExitTimer = setTimeout(() => {
    logger.warn("Graceful shutdown timed out; forcing exit");
    httpServer.closeAllConnections();
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  stopSlaEscalationPoller();
  stopStoreReliabilityJob();
  stopArchivedProductPurgeJob();

  io.local.disconnectSockets(true);
  httpServer.closeIdleConnections();

  io.close(async () => {
    try {
      await pool.end();
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(0);
    }
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
