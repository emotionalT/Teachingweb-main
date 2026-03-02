// 测试课程库系统的所有功能
const BASE_URL = 'http://localhost:3001';
let userId = null;
let courseId = null;
let moduleId = null;
let sectionId = null;
let contentBlockId = null;
let questionId = null;
let questionSetId = null;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 1. 登录获取session
async function login() {
  console.log('\n🔐 测试登录...');
  const res = await fetch(`${BASE_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'task_teacher@test.com',
      password: 'password123'
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`登录失败: ${data.error}`);
  }

  userId = data.user.id;
  console.log('✅ 登录成功:', data.user.email);

  // 获取cookie
  const cookies = res.headers.get('set-cookie');
  return cookies;
}

// 2. 获取所有课程
async function getCourses() {
  console.log('\n📚 获取课程列表...');
  const res = await fetch(`${BASE_URL}/api/courses`);
  const data = await res.json();

  if (!data.ok) {
    throw new Error(`获取课程失败: ${data.error}`);
  }

  console.log(`✅ 获取到 ${data.courses.length} 门课程`);
  data.courses.forEach(c => {
    console.log(`   - ${c.name} (${c.subject})`);
  });

  return data.courses;
}

// 3. 创建新课程
async function createCourse(cookie) {
  console.log('\n➕ 创建新课程...');
  const res = await fetch(`${BASE_URL}/api/courses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      subject: '数学',
      name: '测试课程-高中数学',
      description: '这是一个测试课程',
      icon: '📐',
      order: 1
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建课程失败: ${data.error}`);
  }

  courseId = data.course.id;
  console.log('✅ 课程创建成功:', data.course.name);
  return data.course;
}

// 4. 创建模块
async function createModule(cookie) {
  console.log('\n➕ 创建模块...');
  const res = await fetch(`${BASE_URL}/api/modules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      courseId: courseId,
      name: '测试模块-三角函数',
      description: '学习三角函数基础',
      order: 1
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建模块失败: ${data.error}`);
  }

  moduleId = data.module.id;
  console.log('✅ 模块创建成功:', data.module.name);
  return data.module;
}

// 5. 创建章节
async function createSection(cookie) {
  console.log('\n➕ 创建章节...');
  const res = await fetch(`${BASE_URL}/api/sections`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      moduleId: moduleId,
      name: '测试章节-正弦函数',
      description: '学习正弦函数的定义和性质',
      learningGoals: ['理解正弦函数定义', '掌握正弦函数图像'],
      estimatedMinutes: 45,
      order: 1
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建章节失败: ${data.error}`);
  }

  sectionId = data.section.id;
  console.log('✅ 章节创建成功:', data.section.name);
  return data.section;
}

// 6. 创建内容块
async function createContentBlock(cookie) {
  console.log('\n➕ 创建内容块...');
  const res = await fetch(`${BASE_URL}/api/content-blocks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      sectionId: sectionId,
      type: 'concept',
      title: '正弦函数的定义',
      content: '正弦函数是三角函数中最基本的函数之一...',
      order: 1
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建内容块失败: ${data.error}`);
  }

  contentBlockId = data.contentBlock.id;
  console.log('✅ 内容块创建成功:', data.contentBlock.title);
  return data.contentBlock;
}

// 7. 创建题目
async function createQuestion(cookie) {
  console.log('\n➕ 创建题目...');
  const res = await fetch(`${BASE_URL}/api/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      sectionId: sectionId,
      type: 'choice',
      question: 'sin(0°) = ?',
      options: ['0', '1', '-1', 'undefined'],
      correctAnswer: '0',
      explanation: 'sin(0°)的值为0',
      difficulty: 1,
      usageMode: 'both',
      tags: ['三角函数', '基础']
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建题目失败: ${data.error}`);
  }

  questionId = data.question.id;
  console.log('✅ 题目创建成功:', data.question.question);
  return data.question;
}

// 8. 创建题集
async function createQuestionSet(cookie) {
  console.log('\n➕ 创建题集...');
  const res = await fetch(`${BASE_URL}/api/question-sets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      sectionId: sectionId,
      name: '正弦函数基础测验',
      description: '测试对正弦函数的掌握程度',
      type: 'practice_set'
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`创建题集失败: ${data.error}`);
  }

  questionSetId = data.questionSet.id;
  console.log('✅ 题集创建成功:', data.questionSet.name);
  return data.questionSet;
}

// 9. 添加题目到题集
async function addQuestionToSet(cookie) {
  console.log('\n➕ 添加题目到题集...');
  const res = await fetch(`${BASE_URL}/api/question-sets/${questionSetId}/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      questionId: questionId
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`添加题目到题集失败: ${data.error}`);
  }

  console.log('✅ 题目已添加到题集');
  return data.item;
}

// 10. 编辑内容块
async function updateContentBlock(cookie) {
  console.log('\n✏️ 编辑内容块...');
  const res = await fetch(`${BASE_URL}/api/content-blocks/${contentBlockId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      title: '正弦函数的定义(已修改)',
      content: '正弦函数是三角函数中最基本的函数之一...【已更新】'
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`编辑内容块失败: ${data.error}`);
  }

  console.log('✅ 内容块编辑成功:', data.contentBlock.title);
  return data.contentBlock;
}

// 11. 编辑题目
async function updateQuestion(cookie) {
  console.log('\n✏️ 编辑题目...');
  const res = await fetch(`${BASE_URL}/api/questions/${questionId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookie
    },
    body: JSON.stringify({
      question: 'sin(0°) 的值是多少?(已修改)',
      difficulty: 2
    })
  });

  const data = await res.json();
  if (!data.ok) {
    throw new Error(`编辑题目失败: ${data.error}`);
  }

  console.log('✅ 题目编辑成功');
  return data.question;
}

// 12. 验证完整性 - 获取章节详情
async function getSectionDetail() {
  console.log('\n🔍 验证章节完整性...');
  const res = await fetch(`${BASE_URL}/api/sections/${sectionId}`);
  const data = await res.json();

  if (!data.ok) {
    throw new Error(`获取章节详情失败: ${data.error}`);
  }

  const section = data.section;
  console.log('✅ 章节详情:');
  console.log(`   名称: ${section.name}`);
  console.log(`   内容块数: ${section.contentBlocks?.length || 0}`);
  console.log(`   题目数: ${section.questions?.length || 0}`);
  console.log(`   题集数: ${section.questionSets?.length || 0}`);

  return section;
}

// 主测试流程
async function runTests() {
  try {
    console.log('🚀 开始测试课程库系统...\n');

    const cookie = await login();
    await sleep(500);

    await getCourses();
    await sleep(500);

    await createCourse(cookie);
    await sleep(500);

    await createModule(cookie);
    await sleep(500);

    await createSection(cookie);
    await sleep(500);

    await createContentBlock(cookie);
    await sleep(500);

    await createQuestion(cookie);
    await sleep(500);

    await createQuestionSet(cookie);
    await sleep(500);

    await addQuestionToSet(cookie);
    await sleep(500);

    await updateContentBlock(cookie);
    await sleep(500);

    await updateQuestion(cookie);
    await sleep(500);

    await getSectionDetail();

    console.log('\n\n✅✅✅ 所有测试通过! ✅✅✅\n');
    console.log('测试总结:');
    console.log(`  课程ID: ${courseId}`);
    console.log(`  模块ID: ${moduleId}`);
    console.log(`  章节ID: ${sectionId}`);
    console.log(`  内容块ID: ${contentBlockId}`);
    console.log(`  题目ID: ${questionId}`);
    console.log(`  题集ID: ${questionSetId}`);

  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

runTests();
