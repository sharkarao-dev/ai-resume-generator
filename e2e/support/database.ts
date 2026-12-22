import { createRequire } from "node:module";
import type * as MemoryServer from "mongodb-memory-server";

// Not a plain import: under Playwright's TypeScript loader, Node 24.2 fails to import this
// CommonJS package ("Unexpected module status 3").
const { MongoMemoryServer } = createRequire(import.meta.url)(
  "mongodb-memory-server",
) as typeof MemoryServer;

/** A temporary MongoDB, gone when it is stopped. */
export const startDatabase = () => MongoMemoryServer.create();
