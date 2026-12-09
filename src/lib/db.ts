import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

// One pool + client per process; Next dev hot reload would otherwise open a new pool on every edit.
// Queries go through node-postgres (`pg`), as Neon recommends for Vercel Fluid compute.
// DATABASE_URL should be Neon's pooled (-pooler) string; migrations use DATABASE_URL_UNPOOLED.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; pool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 20_000,
  });
  // Lets Vercel close idle connections before a function instance is suspended. No-op elsewhere.
  attachDatabasePool(pool);
  return pool;
}

const pool = globalForPrisma.pool ?? createPool();

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg(pool) });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.pool = pool;
}
