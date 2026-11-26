
import { join } from "path";
import sqlite from "@prisma/orm-sqlite/runtime";
import { contractFromJson } from "@prisma/orm-sqlite/static";

import type { Contract } from "../prisma/schema";
import schemaJson from "../prisma/schema.json" with {
  type: "json",
};

const contract = contractFromJson<Contract>(schemaJson);

const createDb = () =>
  sqlite({
    contract,
    path: join(process.cwd(), "dev.db"),
  });

// Reuse the database instance during Next.js development hot reloads.
const globalForDb = globalThis as typeof globalThis & {
  careClarifyDb?: ReturnType<typeof createDb>;
};

const db = globalForDb.careClarifyDb ?? createDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb.careClarifyDb = db;
}

export default db;
