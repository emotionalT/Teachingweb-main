const fs = require('fs');
const path = require('path');

const filesToFix = [
  'app/api/courses/[id]/route.ts',
  'app/api/modules/route.ts',
  'app/api/modules/[id]/route.ts',
  'app/api/sections/route.ts',
  'app/api/sections/[id]/route.ts',
  'app/api/content-blocks/route.ts',
  'app/api/content-blocks/[id]/route.ts',
  'app/api/questions/route.ts',
  'app/api/questions/[id]/route.ts',
  'app/api/question-sets/route.ts',
  'app/api/question-sets/[id]/route.ts',
  'app/api/question-sets/[id]/questions/route.ts',
  'app/api/question-sets/[id]/questions/[itemId]/route.ts',
  'app/api/practice/sessions/route.ts',
  'app/api/practice/sessions/[id]/route.ts',
  'app/api/practice/attempts/route.ts',
  'app/api/practice/feedback/route.ts',
];

filesToFix.forEach(filePath => {
  const fullPath = path.join(process.cwd(), filePath);

  if (!fs.existsSync(fullPath)) {
    console.log(`Skipping ${filePath} - file does not exist`);
    return;
  }

  let content = fs.readFileSync(fullPath, 'utf8');

  // Replace imports - step by step
  // First remove the next-auth import line
  content = content.replace(
    /import \{ getServerSession \} from "next-auth";[\r\n]+/g,
    ''
  );

  // Then replace authOptions import with getCurrentTaskTeacher
  content = content.replace(
    /import \{ authOptions \} from "@\/lib\/auth";/g,
    'import { getCurrentTaskTeacher } from "@/lib/auth";'
  );

  // Replace session calls
  content = content.replace(
    /const session = await getServerSession\(authOptions\);/g,
    'const session = await getCurrentTaskTeacher();'
  );

  // Replace user lookup after session check
  content = content.replace(
    /if \(!session\?\.user\) \{\s+return NextResponse\.json\(\s+\{ ok: false, error: ["']未授权["'] \},\s+\{ status: 401 \}\s+\);\s+\}\s+(?:\/\/ 检查是否是任务教师\s+)?const user = await prisma\.user\.findUnique\(\{\s+where: \{ email: session\.user\.email! \},\s+include: \{ taskTeacher: true(?:, admin: true)? \},?\s+\}\);/gs,
    `if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;`
  );

  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`✓ Fixed ${filePath}`);
});

console.log('\nDone!');
