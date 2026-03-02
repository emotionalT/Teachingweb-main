const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAttachment() {
  const submission = await prisma.submission.findUnique({
    where: { id: 'cmjwd0xad0003gcqt0ro88a7w' },
    include: { attachments: true, student: true }
  });

  console.log('Submission ID:', submission?.id);
  console.log('Student:', submission?.student?.email);
  console.log('\nAttachments:');
  submission?.attachments.forEach(a => {
    console.log('  - Filename:', a.filename);
    console.log('    Filepath:', a.filepath);
    console.log('    URL:', a.url);
    console.log('');
  });
}

checkAttachment()
  .finally(() => prisma.$disconnect());
