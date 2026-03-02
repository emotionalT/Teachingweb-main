const fs = require('fs');
const path = require('path');

// List of route files that need fixing
const routeFiles = [
  'app/api/courses/[id]/route.ts',
  'app/api/modules/[id]/route.ts',
  'app/api/sections/[id]/route.ts',
  'app/api/content-blocks/[id]/route.ts',
  'app/api/questions/[id]/route.ts',
  'app/api/question-sets/[id]/route.ts',
  'app/api/practice/sessions/[id]/route.ts',
];

routeFiles.forEach(filePath => {
  const fullPath = path.join(process.cwd(), filePath);
  let content = fs.readFileSync(fullPath, 'utf8');
  let modified = false;

  // Fix params type for [id] routes - change { params: { id: string } } to { params: Promise<{ id: string }> }
  if (content.match(/\{ params \}: \{ params: \{ id: string;? \} \}/)) {
    content = content.replace(
      /\{ params \}: \{ params: \{ id: string;? \} \}/g,
      '{ params }: { params: Promise<{ id: string }> }'
    );

    // Add await params destructuring after try {
    content = content.replace(
      /(export async function (?:GET|POST|PATCH|DELETE|PUT)\(\s*req: Request,\s*\{ params \}: \{ params: Promise<\{ id: string \}> \}\s*\) \{\s*try \{)/g,
      '$1\n    const { id } = await params;'
    );

    // Replace params.id with id
    content = content.replace(/params\.id/g, 'id');

    modified = true;
  }

  // Fix params type for routes with multiple params like [id]/[itemId]
  if (content.match(/\{ params \}: \{ params: \{ id: string; itemId: string;? \} \}/)) {
    content = content.replace(
      /\{ params \}: \{ params: \{ id: string; itemId: string;? \} \}/g,
      '{ params }: { params: Promise<{ id: string; itemId: string }> }'
    );

    // Add await params destructuring
    content = content.replace(
      /(export async function (?:GET|POST|PATCH|DELETE|PUT)\(\s*req: Request,\s*\{ params \}: \{ params: Promise<\{ id: string; itemId: string \}> \}\s*\) \{\s*try \{)/g,
      '$1\n    const { id, itemId } = await params;'
    );

    // Replace params.id and params.itemId with id and itemId
    content = content.replace(/params\.id/g, 'id');
    content = content.replace(/params\.itemId/g, 'itemId');

    modified = true;
  }

  if (modified) {
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log(`✓ Fixed ${filePath}`);
  }
});

console.log('\nDone!');
