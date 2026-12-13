import app from "./app.js";
import { connectDatabase, pool } from "./config/db.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  await connectDatabase();

  const server = app.listen(env.port, () => {
    console.info(`DocuMind API listening on port ${env.port} (${env.nodeEnv})`);
  });

  function shutdown(signal: string): void {
    console.info(`${signal} received; closing HTTP server.`);
    server.close((error) => {
      if (error) {
        console.error("Error while closing HTTP server:", error);
        process.exitCode = 1;
      }
      void pool.end();
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch(async (error: unknown) => {
  console.error("Failed to connect to PostgreSQL or start the API:", error);
  await pool.end();
  process.exitCode = 1;
});
