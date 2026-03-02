// prisma.config.ts
import { defineConfig } from "prisma/config";
import { config } from "dotenv";

// 加载环境变量
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "npx tsx scripts/seedUsers.ts",
  },
});
