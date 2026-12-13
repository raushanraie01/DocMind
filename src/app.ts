import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import { db } from "./config/db.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { notFound } from "./middleware/not-found.middleware.js";
import documentRouter from "./routes/document.routes.js";
import healthRouter from "./routes/health.routes.js";
import askRouter from "./routes/ask.routes.js";
import searchRouter from "./routes/search.routes.js";

const app: Express = express();

// Make the shared Drizzle client available to the configured Express app.
app.locals.db = db;

app.use(cors({ origin: env.clientBaseUrl, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/api", healthRouter);
app.use("/api/documents", documentRouter);
app.use("/api/search", searchRouter);
app.use("/api/ask", askRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
