const { PrismaClient } = require("@prisma/client");
const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");

const adapter = new PrismaBetterSqlite3({ url: "file:./prisma/dev.db" });
const prisma = new PrismaClient({ adapter });

async function main() {
  const widgets = await prisma.interactiveWidget.findMany({
    where: {
      type: "function"
    },
    include: {
      block: {
        select: {
          title: true
        }
      }
    }
  });

  console.log("找到", widgets.length, "个函数图像 widgets:\n");

  for (const widget of widgets) {
    console.log("ID:", widget.id);
    console.log("Block:", widget.block?.title);
    console.log("Title:", widget.title);
    console.log("Type:", widget.type);
    console.log("Config (raw):", widget.config);

    try {
      const parsed = JSON.parse(widget.config);
      console.log("Config (parsed):");
      console.log("  - expressions:", JSON.stringify(parsed.expressions, null, 2));
      console.log("  - parameters:", JSON.stringify(parsed.parameters, null, 2));
    } catch (e) {
      console.log("  ERROR parsing config:", e.message);
    }
    console.log("---\n");
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
