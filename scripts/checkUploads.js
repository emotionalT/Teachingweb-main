const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function check() {
  const uploads = await prisma.upload.findMany({
    include: {
      user: {
        select: { email: true }
      }
    }
  });

  console.log("Total uploads:", uploads.length);
  console.log("");

  uploads.forEach(u => {
    console.log("File:", u.filename);
    console.log("  ID:", u.id);
    console.log("  User:", u.user.email);
    console.log("  SubmissionId:", u.submissionId || "(not linked)");
    console.log("  Path:", u.filepath);
    console.log("");
  });

  await prisma.$disconnect();
}

check();
