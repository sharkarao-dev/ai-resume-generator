import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { createApiRouter } from "./routes/index.js";

/** Builds the app without starting it, so tests can use it directly. */
export function createApp() {
  const app = express();

  // How many proxies sit in front of the app. Decides which address req.ip, the rate
  // limits and the security log use. With 0, a client cannot fake its address.
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: env.JSON_BODY_LIMIT }));
  // Responses can contain tokens and personal data, so nothing may keep a copy.
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.use("/api", createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
