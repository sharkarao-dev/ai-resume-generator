import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { env } from "./config/env.js";

async function start() {
  await connectDatabase(env.MONGODB_URI, env.DB_CONNECT_TIMEOUT_MS);
  console.log("Connected to MongoDB");

  const server = createApp().listen(env.PORT, (error) => {
    if (error) {
      console.error(`Could not start the server: ${error.message}`);
      process.exit(1);
    }
    console.log(`API listening on port ${env.PORT}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch((error: unknown) => {
  console.error("Could not start the server:", error instanceof Error ? error.message : error);
  process.exit(1);
});
