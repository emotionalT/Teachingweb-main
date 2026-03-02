const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, role: true },
    orderBy: { role: "asc" }
  });

  console.log("All users:");
  users.forEach(u => {
    console.log(`  ${u.role}: ${u.email} (id: ${u.id})`);
  });

  const parents = users.filter(u => u.role === "parent");
  const inClassTeachers = users.filter(u => u.role === "in_class_teacher");

  console.log(`\nParents: ${parents.length}`);
  console.log(`In-Class Teachers: ${inClassTeachers.length}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
