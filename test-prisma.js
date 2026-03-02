const { PrismaClient } = require("@prisma/client");
const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
const Database = require("better-sqlite3");
const path = require("path");

const dbPath = path.join(process.cwd(), "prisma", "dev.db");
console.log("Database path:", dbPath);

const db = new Database(dbPath);
const adapter = new PrismaBetterSqlite3(db);

const prisma = new PrismaClient({
  adapter,
  log: ["error", "warn", "info"],
});

async function test() {
  try {
    const count = await prisma.user.count();
    console.log("✓ Prisma connection successful!");
    console.log("  User count:", count);
    process.exit(0);
  } catch (error) {
    console.error("✗ Prisma connection failed:");
    console.error("  ", error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

test();
