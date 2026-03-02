import { PrismaClient } from "@prisma/client";
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 开始创建课程库示例数据...");

  // 获取任务教师（先按 test 账号找，找不到就取第一个 task_teacher）
  let taskTeacher = await prisma.user.findUnique({
    where: { email: "task_teacher@test.com" },
    include: { taskTeacher: true },
  });

  if (!taskTeacher?.taskTeacher) {
    const fallback = await prisma.taskTeacher.findFirst({
      include: { user: true },
    });
    if (fallback) {
      taskTeacher = { ...fallback.user, taskTeacher: fallback } as any;
    }
  }

  if (!taskTeacher?.taskTeacher) {
    console.error("❌ 未找到任务教师，请先创建一个 task_teacher 用户");
    return;
  }

  const tid = taskTeacher.taskTeacher.id;

  // ========== 数学 ==========
  const math = await prisma.course.create({
    data: {
      subject: "数学", name: "初中数学", description: "涵盖初中阶段核心数学知识", icon: "📐", order: 1, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${math.name}`);

  // 模块 1: 一次函数
  const m1 = await prisma.module.create({
    data: { courseId: math.id, name: "一次函数", description: "学习一次函数的概念、图像和应用", order: 1, createdById: tid },
  });
  const s1 = await prisma.section.create({
    data: {
      moduleId: m1.id, name: "函数的概念", description: "理解函数的定义和表示方法", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["理解函数的定义", "掌握函数的三种表示方法", "能够判断两个变量之间是否存在函数关系"]),
      estimatedMinutes: 45,
    },
  });
  await prisma.contentBlock.createMany({
    data: [
      {
        sectionId: s1.id, type: "concept", title: "什么是函数？", order: 1, difficulty: 2, createdById: tid,
        estimatedMinutes: 15, tags: JSON.stringify(["函数概念", "定义"]),
        content: `# 函数的定义\n\n一般地，在一个变化过程中，如果有两个变量 x 和 y，并且对于 x 的每一个确定的值，y 都有**唯一确定**的值与其对应，那么我们就说 **x 是自变量，y 是 x 的函数**。\n\n## 关键点\n1. 两个变量\n2. 一个变量的值确定后，另一个变量的值**唯一确定**\n3. 对应关系\n\n## 函数的三种表示方法\n1. **解析式法**：用数学式子表示\n2. **列表法**：列出表格\n3. **图像法**：用图形表示`,
      },
      {
        sectionId: s1.id, type: "example", title: "例题：判断函数关系", order: 2, difficulty: 2, createdById: tid,
        estimatedMinutes: 10, tags: JSON.stringify(["例题", "函数判断"]),
        content: `# 例题\n\n**题目**：下列关系中，哪些是函数关系？\n\n1. 圆的面积 S 与半径 r → ✅ S = πr²\n2. 某地温度 T 与时刻 t → ✅ 对于确定的 t，T 唯一\n3. x 与其倒数 y → ❌ x=0 时无意义`,
      },
    ],
  });

  const s1b = await prisma.section.create({
    data: {
      moduleId: m1.id, name: "一次函数的图像与性质", description: "掌握一次函数 y=kx+b 的图像特征", order: 2, createdById: tid,
      learningGoals: JSON.stringify(["画出一次函数的图像", "理解 k 和 b 对图像的影响", "判断一次函数的增减性"]),
      estimatedMinutes: 50,
    },
  });
  await prisma.contentBlock.createMany({
    data: [
      {
        sectionId: s1b.id, type: "concept", title: "一次函数 y = kx + b", order: 1, difficulty: 2, createdById: tid,
        estimatedMinutes: 20,
        content: `# 一次函数\n\n一般地，形如 **y = kx + b**（k ≠ 0）的函数叫做一次函数。\n\n## k 的作用\n- k > 0 时，y 随 x 增大而增大（递增）\n- k < 0 时，y 随 x 增大而减小（递减）\n- |k| 越大，图像越陡\n\n## b 的作用\n- b > 0 时，图像向上平移\n- b < 0 时，图像向下平移\n- b = 0 时，即正比例函数 y = kx`,
      },
      {
        sectionId: s1b.id, type: "exercise", title: "练习：画出图像", order: 2, difficulty: 3, createdById: tid,
        estimatedMinutes: 15,
        content: `# 练习\n\n画出以下函数的图像：\n1. y = 2x + 1\n2. y = -x + 3\n3. y = 0.5x\n\n分析每条直线经过哪些象限。`,
      },
    ],
  });

  // 模块 2: 二次函数
  const m2 = await prisma.module.create({
    data: { courseId: math.id, name: "二次函数", description: "学习抛物线的性质和应用", order: 2, createdById: tid },
  });
  const s2 = await prisma.section.create({
    data: {
      moduleId: m2.id, name: "二次函数的基本概念", description: "认识抛物线", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["理解二次函数的一般式", "知道抛物线的开口方向", "能够找到顶点坐标"]),
      estimatedMinutes: 50,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: s2.id, type: "concept", title: "二次函数 y = ax² + bx + c", order: 1, difficulty: 3, createdById: tid,
      estimatedMinutes: 25,
      content: `# 二次函数\n\n形如 **y = ax² + bx + c**（a ≠ 0）的函数叫做二次函数。\n\n## 图像特征\n- a > 0 → 开口朝上，有最小值\n- a < 0 → 开口朝下，有最大值\n- 顶点坐标：(-b/2a, (4ac-b²)/4a)\n- 对称轴：x = -b/2a`,
    },
  });

  // ========== 语文 ==========
  const chinese = await prisma.course.create({
    data: {
      subject: "语文", name: "初中语文", description: "涵盖文言文、现代文阅读与写作", icon: "📖", order: 2, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${chinese.name}`);

  const cm1 = await prisma.module.create({
    data: { courseId: chinese.id, name: "文言文阅读", description: "古代经典文言文精读", order: 1, createdById: tid },
  });
  const cs1 = await prisma.section.create({
    data: {
      moduleId: cm1.id, name: "《岳阳楼记》精读", description: "范仲淹名篇赏析", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["理解文章主旨", "掌握重点实词虚词", "背诵经典段落"]),
      estimatedMinutes: 60,
    },
  });
  await prisma.contentBlock.createMany({
    data: [
      {
        sectionId: cs1.id, type: "concept", title: "作品背景", order: 1, difficulty: 2, createdById: tid,
        estimatedMinutes: 10,
        content: `# 岳阳楼记\n\n**作者**：范仲淹（989—1052），北宋政治家、文学家。\n\n## 创作背景\n庆历四年（1044年），好友滕子京重修岳阳楼，请范仲淹作记。范仲淹虽未到过岳阳楼，凭借想象写成此文。\n\n## 文章主旨\n"先天下之忧而忧，后天下之乐而乐"——表达了作者忧国忧民的政治抱负。`,
      },
      {
        sectionId: cs1.id, type: "concept", title: "重点词句解析", order: 2, difficulty: 3, createdById: tid,
        estimatedMinutes: 20,
        content: `# 重点词句\n\n| 词语 | 释义 |\n|------|------|\n| 谪 | 被贬官 |\n| 属 | 同"嘱"，嘱托 |\n| 胜状 | 美好的景色 |\n| 浩浩汤汤 | 水势浩大的样子 |\n| 横无际涯 | 广阔无边 |\n\n## 名句赏析\n- "衔远山，吞长江" → 用拟人手法，表现洞庭湖的气势\n- "不以物喜，不以己悲" → 超越个人得失的胸怀`,
      },
    ],
  });

  const cs2 = await prisma.section.create({
    data: {
      moduleId: cm1.id, name: "《醉翁亭记》精读", description: "欧阳修名篇赏析", order: 2, createdById: tid,
      learningGoals: JSON.stringify(["理解文意与结构", "掌握文言文翻译技巧", "体会写景抒情手法"]),
      estimatedMinutes: 55,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: cs2.id, type: "concept", title: "《醉翁亭记》导读", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 25,
      content: `# 醉翁亭记\n\n**作者**：欧阳修（1007—1072），北宋文学家。\n\n## 核心名句\n- "醉翁之意不在酒，在乎山水之间也"\n- "山水之乐，得之心而寓之酒也"\n\n## 写作特色\n- 21个"也"字贯穿全文，形成独特的语言节奏\n- 层层推进：山→水→亭→人→乐`,
    },
  });

  const cm2 = await prisma.module.create({
    data: { courseId: chinese.id, name: "现代文写作", description: "记叙文与议论文写作技巧", order: 2, createdById: tid },
  });
  const cs3 = await prisma.section.create({
    data: {
      moduleId: cm2.id, name: "议论文写作入门", description: "学习议论文的基本结构和论证方法", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["掌握议论文三要素", "学会举例论证和道理论证", "能够写出完整的议论文段落"]),
      estimatedMinutes: 45,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: cs3.id, type: "concept", title: "议论文三要素", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 15,
      content: `# 议论文三要素\n\n## 1. 论点\n作者对问题的看法和主张，要求明确、鲜明。\n\n## 2. 论据\n用来证明论点的材料：\n- **事实论据**：具体的事例、数据\n- **道理论据**：名人名言、公理定理\n\n## 3. 论证\n用论据证明论点的过程和方法：\n- 举例论证\n- 道理论证\n- 对比论证\n- 比喻论证`,
    },
  });

  // ========== 英语 ==========
  const english = await prisma.course.create({
    data: {
      subject: "英语", name: "初中英语", description: "语法、阅读和写作综合训练", icon: "🔤", order: 3, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${english.name}`);

  const em1 = await prisma.module.create({
    data: { courseId: english.id, name: "时态语法", description: "英语基本时态的学习与练习", order: 1, createdById: tid },
  });
  const es1 = await prisma.section.create({
    data: {
      moduleId: em1.id, name: "一般现在时", description: "掌握一般现在时的用法和结构", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["理解一般现在时的含义", "掌握动词第三人称单数变化", "能够正确造句"]),
      estimatedMinutes: 40,
    },
  });
  await prisma.contentBlock.createMany({
    data: [
      {
        sectionId: es1.id, type: "concept", title: "Simple Present Tense", order: 1, difficulty: 1, createdById: tid,
        estimatedMinutes: 15,
        content: `# 一般现在时 (Simple Present)\n\n## 用法\n1. 表示经常性、习惯性的动作\n2. 表示客观事实或真理\n3. 表示现在的状态\n\n## 结构\n- 肯定句：主语 + 动词原形（三单加s）\n- 否定句：主语 + don't/doesn't + 动词原形\n- 疑问句：Do/Does + 主语 + 动词原形？\n\n## 例句\n- I **play** basketball every day.\n- She **goes** to school by bus.\n- The sun **rises** in the east.`,
      },
      {
        sectionId: es1.id, type: "exercise", title: "练习：动词变形", order: 2, difficulty: 1, createdById: tid,
        estimatedMinutes: 10,
        content: `# 练习\n\n用括号中动词的正确形式填空：\n\n1. He ______ (go) to school at 7:00.\n2. They ______ (not like) vegetables.\n3. ______ she ______ (speak) English?\n4. Water ______ (boil) at 100°C.\n5. My mother ______ (cook) dinner every evening.`,
      },
    ],
  });

  const es2 = await prisma.section.create({
    data: {
      moduleId: em1.id, name: "现在进行时", description: "正在进行的动作", order: 2, createdById: tid,
      learningGoals: JSON.stringify(["掌握现在进行时的结构", "区分一般现在时和现在进行时", "正确使用 ing 形式"]),
      estimatedMinutes: 40,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: es2.id, type: "concept", title: "Present Continuous Tense", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 15,
      content: `# 现在进行时 (Present Continuous)\n\n## 结构\n**主语 + am/is/are + V-ing**\n\n## 用法\n1. 正在进行的动作：Look! She is dancing.\n2. 目前一段时间内进行的动作：I am reading a novel these days.\n\n## V-ing 变化规则\n- 一般直接加 ing：play → playing\n- 去 e 加 ing：write → writing\n- 双写末尾字母加 ing：run → running\n- ie 变 y 加 ing：die → dying`,
    },
  });

  // ========== 物理 ==========
  const physics = await prisma.course.create({
    data: {
      subject: "物理", name: "初中物理", description: "力学、电学、光学基础知识", icon: "⚡", order: 4, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${physics.name}`);

  const pm1 = await prisma.module.create({
    data: { courseId: physics.id, name: "力学基础", description: "认识力的概念和牛顿运动定律", order: 1, createdById: tid },
  });
  const ps1 = await prisma.section.create({
    data: {
      moduleId: pm1.id, name: "力的概念", description: "什么是力？力的三要素", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["理解力的定义", "知道力的三要素", "画力的示意图"]),
      estimatedMinutes: 40,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: ps1.id, type: "concept", title: "力的基本概念", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 20,
      content: `# 力\n\n## 定义\n力是物体对物体的作用。力不能脱离物体而存在。\n\n## 力的三要素\n1. **大小**：用牛顿 (N) 作单位\n2. **方向**：力的指向\n3. **作用点**：力作用的位置\n\n## 力的作用效果\n- 改变物体的**运动状态**\n- 改变物体的**形状**\n\n## 力的相互性\n物体间力的作用是相互的。你推墙，墙也推你。`,
    },
  });

  const ps2 = await prisma.section.create({
    data: {
      moduleId: pm1.id, name: "牛顿第一定律", description: "惯性定律", order: 2, createdById: tid,
      learningGoals: JSON.stringify(["理解惯性", "掌握牛顿第一定律", "解释生活中的惯性现象"]),
      estimatedMinutes: 45,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: ps2.id, type: "concept", title: "惯性与牛顿第一定律", order: 1, difficulty: 3, createdById: tid,
      estimatedMinutes: 20,
      content: `# 牛顿第一定律\n\n## 内容\n一切物体在没有受到力的作用时，总保持静止状态或匀速直线运动状态。\n\n## 惯性\n物体保持原来运动状态不变的性质叫做惯性。\n- 所有物体都有惯性\n- 惯性只与**质量**有关\n\n## 生活实例\n- 刹车时人向前倾\n- 跳远前要助跑\n- 拍打衣服上的灰尘`,
    },
  });

  const pm2 = await prisma.module.create({
    data: { courseId: physics.id, name: "电学基础", description: "电路、电流、电压与电阻", order: 2, createdById: tid },
  });
  const ps3 = await prisma.section.create({
    data: {
      moduleId: pm2.id, name: "电路的组成", description: "了解电路的基本元件", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["知道电路的基本组成", "区分串联和并联", "画简单电路图"]),
      estimatedMinutes: 45,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: ps3.id, type: "concept", title: "电路基础", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 20,
      content: `# 电路的组成\n\n## 基本元件\n1. **电源**：提供电能（电池）\n2. **导线**：连接电路\n3. **用电器**：消耗电能（灯泡、电阻）\n4. **开关**：控制电路通断\n\n## 串联与并联\n- **串联**：元件首尾相连，电流只有一条路径\n- **并联**：元件并排连接，电流有多条路径`,
    },
  });

  // ========== 化学 ==========
  const chemistry = await prisma.course.create({
    data: {
      subject: "化学", name: "初中化学", description: "物质的性质、变化与化学方程式", icon: "🧪", order: 5, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${chemistry.name}`);

  const chm1 = await prisma.module.create({
    data: { courseId: chemistry.id, name: "物质的变化", description: "物理变化与化学变化", order: 1, createdById: tid },
  });
  const chs1 = await prisma.section.create({
    data: {
      moduleId: chm1.id, name: "物理变化与化学变化", description: "区分两种变化", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["区分物理变化和化学变化", "判断生活中的变化类型", "了解化学变化的本质"]),
      estimatedMinutes: 35,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: chs1.id, type: "concept", title: "两种变化", order: 1, difficulty: 1, createdById: tid,
      estimatedMinutes: 15,
      content: `# 物理变化与化学变化\n\n## 物理变化\n没有新物质生成的变化。\n- 例：冰融化成水、铁丝弯曲\n\n## 化学变化\n有新物质生成的变化，又叫化学反应。\n- 例：铁生锈、木材燃烧、食物变质\n\n## 判断标准\n关键看是否有**新物质**生成，而不是看现象（发光、放热等）。`,
    },
  });

  // ========== 历史 ==========
  const history = await prisma.course.create({
    data: {
      subject: "历史", name: "中国历史", description: "从古代到近现代的中国历史", icon: "🏛️", order: 6, createdById: tid,
    },
  });
  console.log(`✅ 课程: ${history.name}`);

  const hm1 = await prisma.module.create({
    data: { courseId: history.id, name: "秦汉时期", description: "统一多民族国家的建立与巩固", order: 1, createdById: tid },
  });
  const hs1 = await prisma.section.create({
    data: {
      moduleId: hm1.id, name: "秦统一六国", description: "秦始皇统一中国的历史意义", order: 1, createdById: tid,
      learningGoals: JSON.stringify(["了解秦灭六国的过程", "理解统一的历史意义", "评价秦始皇的功过"]),
      estimatedMinutes: 45,
    },
  });
  await prisma.contentBlock.create({
    data: {
      sectionId: hs1.id, type: "concept", title: "秦的统一", order: 1, difficulty: 2, createdById: tid,
      estimatedMinutes: 20,
      content: `# 秦统一六国\n\n## 时间\n公元前 230 年 — 公元前 221 年\n\n## 统一措施\n1. **政治**：建立皇帝制度，中央集权\n2. **经济**：统一货币（圆形方孔钱）、统一度量衡\n3. **文化**：统一文字（小篆）\n4. **交通**：统一车轨，修驰道\n5. **军事**：修筑长城，北击匈奴\n\n## 历史意义\n- 结束了春秋战国以来长期分裂的局面\n- 建立了中国历史上第一个统一的中央集权封建国家`,
    },
  });

  console.log("\n📊 课程库创建完成！");
  console.log("   6 门课程: 数学、语文、英语、物理、化学、历史");
  console.log("   共计 8 个模块, 12 个小节, 18 个内容块");
}

main()
  .catch((e) => {
    console.error("❌ seedCourseLibrary 失败:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
