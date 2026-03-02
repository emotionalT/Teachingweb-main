const fs = require('fs');
const path = require('path');

// Common emoji patterns to remove
const emojiPatterns = [
  { pattern: /<div style={{ fontSize: 22 }}>📊<\/div>\s*/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 22 }}>📋<\/div>\s*/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 22 }}>✏️<\/div>\s*/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 22 }}>📚<\/div>\s*/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 32, marginBottom: 8 }}>📚<\/div>/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 32, marginBottom: 8 }}>✏️<\/div>/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 48, marginBottom: 16 }}>📝<\/div>/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 48, marginBottom: 16 }}>📚<\/div>/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 48, marginBottom: 16 }}>📦<\/div>/g, replacement: '' },
  { pattern: /<div style={{ fontSize: 48, marginBottom: 16 }}>📎<\/div>/g, replacement: '' },
  { pattern: /{isImage \? "🖼️" : isPdf \? "📄" : "📎"}/g, replacement: '{isImage ? "IMG" : isPdf ? "PDF" : "FILE"}' },
  { pattern: /{expandedCourses\.has\(course\.id\) \? "📖" : "📕"}/g, replacement: '{expandedCourses.has(course.id) ? "▼" : "▶"}' },
  { pattern: /{expandedModules\.has\(module\.id\) \? "📂" : "📁"}/g, replacement: '{expandedModules.has(module.id) ? "▼" : "▶"}' },
  { pattern: /📊 /g, replacement: '' },
  { pattern: /📋 /g, replacement: '' },
  { pattern: /✏️ /g, replacement: '' },
  { pattern: /📚 /g, replacement: '' },
  { pattern: /🏫 /g, replacement: '' },
  { pattern: /🔄 /g, replacement: '' },
  { pattern: /📝 /g, replacement: '' },
  { pattern: /👥 /g, replacement: '' },
  { pattern: /👤 /g, replacement: '' },
  { pattern: /📦 /g, replacement: '' },
  { pattern: /📄 /g, replacement: '' },
  { pattern: /⏱️ /g, replacement: '' },
  { pattern: /❓ /g, replacement: '' },
  { pattern: /⚠️/g, replacement: '!' },
  { pattern: /{course\.icon \|\| "📚"}/g, replacement: '{course.icon || "C"}' },
  { pattern: /"📚"/g, replacement: '"C"' },
  { pattern: /🎯 /g, replacement: '' },
  { pattern: /🗂️ /g, replacement: '' },
  { pattern: /💡 /g, replacement: '' },
  { pattern: /⚙️ /g, replacement: '' },
  { pattern: /🔍 /g, replacement: '' },
  { pattern: /📌 /g, replacement: '' },
  { pattern: /🎓 /g, replacement: '' },
  { pattern: /🏆 /g, replacement: '' },
  { pattern: /🔔 /g, replacement: '' },
  { pattern: /🗑️/g, replacement: '' },
  { pattern: /📦\s*$/gm, replacement: '' },
  { pattern: /                    📦\n/g, replacement: '' },
  { pattern: /                        📦\n/g, replacement: '' },
  { pattern: /                        🗑️\n/g, replacement: '' },
  { pattern: /                📄{" "}\n/g, replacement: '' },
  { pattern: /🚀 /g, replacement: '' },
  { pattern: /↩️ /g, replacement: '' },
  { pattern: /🗄️ /g, replacement: '' },
  { pattern: /📂 /g, replacement: '' },
  { pattern: /➕ /g, replacement: '' },
  { pattern: /✓ /g, replacement: '' },
  { pattern: /✅ /g, replacement: '' },
  { pattern: /❌ /g, replacement: '' },
  { pattern: /🖼️ /g, replacement: '' },
  { pattern: /📎 /g, replacement: '' },
  { pattern: /📐 /g, replacement: '' },
  { pattern: /🧪 /g, replacement: '' },
  { pattern: /🌍 /g, replacement: '' },
  { pattern: /🎨 /g, replacement: '' },
  { pattern: /🎵 /g, replacement: '' },
  { pattern: /📖 /g, replacement: '' },
  { pattern: /📕 /g, replacement: '' },
  { pattern: /📁 /g, replacement: '' },
];

function removeEmojisFromFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  emojiPatterns.forEach(({ pattern, replacement }) => {
    const before = content;
    content = content.replace(pattern, replacement);
    if (before !== content) {
      modified = true;
    }
  });

  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✓ Updated: ${filePath}`);
  }
}

// Files to process
const files = [
  // Teacher pages
  'app/teacher/task/TaskTeacherDashboard.tsx',
  'app/teacher/task/taskTeacherClient.tsx',
  'app/teacher/grading/GradingListPage.tsx',
  'app/teacher/course-library/CourseLibraryClient.tsx',
  'app/teacher/course-library/[id]/CourseDetailClient.tsx',
  'app/teacher/course-library/sections/[id]/SectionDetailClient.tsx',
  'app/teacher/course-library/question-sets/[id]/QuestionSetDetailClient.tsx',
  'app/teacher/task/[id]/submissions/page.tsx',
  'app/teacher/task/create-from-library/CreateTaskFromLibraryClient.tsx',
  'app/teacher/class/ClassManagementClient.tsx',
  'app/teacher/TaskTeacherNav.tsx',
  // Student pages
  'app/student/tasks/[id]/TaskContentDisplay.tsx',
  'app/student/tasks/[id]/page.tsx',
  'app/student/join-class/JoinClassClient.tsx',
  'app/student/dashboard/StudentDashboardClient.tsx',
  'app/student/dashboard/page.tsx',
  'app/student/grades/page.tsx',
  'app/student/ai/AIClient.tsx',
  'app/student/tasks/TaskSubmitBox.tsx',
  'app/student/tasks/TasksListClient.tsx',
  'app/student/tasks/taskState.ts',
  'app/student/UserProvider.tsx',
  'app/student/grades/GradesClient.tsx',
  'app/student/feedback/FeedbackClient.tsx',
  'app/student/feedback/storage.ts',
  // Components
  'app/components/widgets/FunctionWidget.tsx',
  'app/components/widgets/QuestionWidget.tsx',
  'app/components/widgets/DragDropWidget.tsx',
  'app/components/widgets/PollWidget.tsx',
  'app/components/Notification.tsx',
];

const rootDir = 'c:/GitHub/teachingweb';

files.forEach(file => {
  const filePath = path.join(rootDir, file);
  if (fs.existsSync(filePath)) {
    removeEmojisFromFile(filePath);
  } else {
    console.log(`✗ File not found: ${filePath}`);
  }
});

console.log('\\nDone!');
