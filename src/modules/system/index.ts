import { Router } from "express";
import { appSettingsRouter } from "./app-settings.routes.ts";

export const systemRouter = Router();

systemRouter.use(appSettingsRouter);
