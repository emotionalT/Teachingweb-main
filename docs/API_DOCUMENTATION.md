# 课程库系统 API 文档

## 目录
- [课程管理 (Courses)](#课程管理)
- [模块管理 (Modules)](#模块管理)
- [小节管理 (Sections)](#小节管理)
- [内容块管理 (Content Blocks)](#内容块管理)
- [题目管理 (Questions)](#题目管理)
- [题单管理 (Question Sets)](#题单管理)
- [练习会话 (Practice Sessions)](#练习会话)
- [答题记录 (Question Attempts)](#答题记录)
- [题目反馈 (Question Feedback)](#题目反馈)

---

## 课程管理

### GET /api/courses
获取课程列表

**Query Parameters:**
- `subject` (可选): 学科筛选 (如 "数学", "物理")
- `status` (可选): 状态筛选 (默认: "active")

**Response:**
```json
{
  "ok": true,
  "courses": [
    {
      "id": "xxx",
      "subject": "数学",
      "name": "初中数学",
      "description": "...",
      "icon": "📐",
      "order": 1,
      "status": "active",
      "createdAt": "...",
      "updatedAt": "...",
      "createdBy": {
        "name": "张老师",
        "email": "teacher@test.com"
      },
      "_count": {
        "modules": 5
      }
    }
  ]
}
```

### POST /api/courses
创建新课程 (需要任务教师权限)

**Request Body:**
```json
{
  "subject": "数学",
  "name": "初中数学",
  "description": "初中数学基础课程",
  "icon": "📐",
  "order": 1
}
```

### GET /api/courses/[id]
获取课程详情(包含模块列表)

### PATCH /api/courses/[id]
更新课程信息

**Request Body:**
```json
{
  "name": "新课程名称",
  "description": "新描述",
  "status": "active"
}
```

### DELETE /api/courses/[id]
删除/归档课程
- 如果有任务引用,只能归档
- 管理员可以硬删除

---

## 模块管理

### GET /api/modules
获取模块列表

**Query Parameters:**
- `courseId` (必填): 课程ID
- `status` (可选): 状态筛选

**Response:**
```json
{
  "ok": true,
  "modules": [
    {
      "id": "xxx",
      "courseId": "xxx",
      "name": "一次函数",
      "description": "...",
      "order": 1,
      "status": "active",
      "_count": {
        "sections": 3
      }
    }
  ]
}
```

### POST /api/modules
创建新模块

**Request Body:**
```json
{
  "courseId": "xxx",
  "name": "一次函数",
  "description": "学习一次函数的性质",
  "order": 1
}
```

### GET /api/modules/[id]
获取模块详情(包含小节列表)

### PATCH /api/modules/[id]
更新模块信息

### DELETE /api/modules/[id]
删除/归档模块

---

## 小节管理

### GET /api/sections
获取小节列表

**Query Parameters:**
- `moduleId` (必填): 模块ID
- `status` (可选): 状态筛选

### POST /api/sections
创建新小节

**Request Body:**
```json
{
  "moduleId": "xxx",
  "name": "函数的概念",
  "description": "理解函数的定义",
  "learningGoals": ["目标1", "目标2", "目标3"],
  "estimatedMinutes": 45,
  "requiredExercises": ["question_id_1", "question_id_2"],
  "optionalExtensions": ["block_id_1"],
  "order": 1
}
```

### GET /api/sections/[id]
获取小节详情(包含内容块、题目、练习集)

**Response:**
```json
{
  "ok": true,
  "section": {
    "id": "xxx",
    "name": "函数的概念",
    "learningGoals": ["目标1", "目标2"],
    "estimatedMinutes": 45,
    "contentBlocks": [...],
    "questions": [...],
    "questionSets": [...]
  }
}
```

### PATCH /api/sections/[id]
更新小节信息

### DELETE /api/sections/[id]
删除/归档小节

---

## 内容块管理

### GET /api/content-blocks
获取内容块列表

**Query Parameters:**
- `sectionId` (必填): 小节ID
- `status` (可选): 状态筛选
- `type` (可选): 类型筛选 (concept/example/exercise/extension/video/interactive)

### POST /api/content-blocks
创建新内容块(自动创建v1版本)

**Request Body:**
```json
{
  "sectionId": "xxx",
  "type": "concept",
  "title": "什么是函数？",
  "content": "# 函数的定义\n\n一般地,在一个变化过程中...",
  "mediaType": "video",
  "mediaUrl": "https://...",
  "attachments": [
    {
      "name": "附件1.pdf",
      "url": "https://..."
    }
  ],
  "order": 1,
  "difficulty": 2,
  "tags": ["函数概念", "定义"],
  "estimatedMinutes": 15
}
```

### GET /api/content-blocks/[id]
获取内容块详情(包含版本历史)

**Response:**
```json
{
  "ok": true,
  "contentBlock": {
    "id": "xxx",
    "title": "...",
    "content": "...",
    "versions": [
      {
        "id": "v3",
        "versionTag": "v3",
        "changeNote": "修正公式",
        "createdAt": "...",
        "createdBy": {...}
      }
    ]
  }
}
```

### PATCH /api/content-blocks/[id]
更新内容块(内容变化时自动创建新版本)

**Request Body:**
```json
{
  "content": "新内容",
  "changeNote": "修正了公式错误"
}
```

### DELETE /api/content-blocks/[id]
删除/归档内容块

---

## 题目管理

### GET /api/questions
获取题目列表

**Query Parameters:**
- `sectionId` (可选): 小节ID
- `type` (可选): 题目类型 (choice/fill_blank/short_answer/calculation/essay)
- `usageMode` (可选): 使用模式 (flash_card/formal_assignment/both)
- `difficulty` (可选): 难度 (1-5)
- `status` (可选): 状态
- `reviewStatus` (可选): 审核状态 (draft/reviewed/approved)

### POST /api/questions
创建新题目

**Request Body - 选择题:**
```json
{
  "sectionId": "xxx",
  "type": "choice",
  "usageMode": "both",
  "question": "下列关系中,y是x的函数的是( )",
  "questionMedia": [
    {
      "type": "image",
      "url": "https://..."
    }
  ],
  "options": [
    {
      "label": "A",
      "text": "y² = x",
      "isCorrect": false
    },
    {
      "label": "B",
      "text": "y = 2x + 1",
      "isCorrect": true
    }
  ],
  "correctAnswer": "B",
  "explanation": "函数要求对于每一个x的值,y都有唯一确定的值...",
  "difficulty": 2,
  "tags": ["函数概念", "选择题"],
  "estimatedTime": 60,
  "aiGenerated": false
}
```

**Request Body - 填空题:**
```json
{
  "type": "fill_blank",
  "question": "在函数 y = 3x - 2 中,自变量是______。",
  "correctAnswer": "x",
  "explanation": "x是自变量...",
  "difficulty": 1
}
```

### GET /api/questions/[id]
获取题目详情(包含学生反馈)

### PATCH /api/questions/[id]
更新题目信息

**Request Body:**
```json
{
  "question": "修改后的题目",
  "reviewStatus": "approved"
}
```

### DELETE /api/questions/[id]
删除/归档题目

---

## 题单管理

### GET /api/question-sets
获取题单列表

**Query Parameters:**
- `sectionId` (可选): 小节ID
- `type` (可选): 题单类型 (flash_quiz/practice/exam)
- `status` (可选): 状态

### POST /api/question-sets
创建新题单

**Request Body:**
```json
{
  "name": "函数概念基础测验",
  "description": "快速检验对函数概念的理解",
  "type": "flash_quiz",
  "sectionId": "xxx",
  "config": {
    "difficulty": [1, 2],
    "questionTypes": ["choice", "fill_blank"],
    "count": 10
  },
  "questionIds": ["q1", "q2", "q3"],
  "aiGenerated": false
}
```

### GET /api/question-sets/[id]
获取题单详情(包含所有题目)

**Response:**
```json
{
  "ok": true,
  "questionSet": {
    "id": "xxx",
    "name": "函数概念基础测验",
    "type": "flash_quiz",
    "questions": [
      {
        "id": "item1",
        "order": 0,
        "question": {
          "id": "q1",
          "type": "choice",
          "question": "...",
          "options": [...],
          "difficulty": 2
        }
      }
    ],
    "_count": {
      "sessions": 15
    }
  }
}
```

### PATCH /api/question-sets/[id]
更新题单(包括题目列表)

**Request Body:**
```json
{
  "name": "新名称",
  "questionIds": ["q1", "q3", "q5"]
}
```

### DELETE /api/question-sets/[id]
删除/归档题单

---

## 练习会话

### GET /api/practice/sessions
获取练习会话列表

**Query Parameters:**
- `userId` (可选): 用户ID (默认当前用户)
- `sectionId` (可选): 小节ID
- `type` (可选): 类型 (flash_quiz/practice)
- `status` (可选): 状态 (in_progress/completed/abandoned)

**Response:**
```json
{
  "ok": true,
  "sessions": [
    {
      "id": "xxx",
      "type": "flash_quiz",
      "mode": "self_initiated",
      "totalQuestions": 10,
      "completed": 8,
      "skipped": 2,
      "correct": 6,
      "status": "in_progress",
      "startedAt": "...",
      "set": {
        "name": "函数概念测验"
      }
    }
  ]
}
```

### POST /api/practice/sessions
创建新练习会话(学生开始练习)

**Request Body - 使用题单:**
```json
{
  "setId": "xxx",
  "type": "flash_quiz",
  "mode": "self_initiated"
}
```

**Request Body - 使用配置生成:**
```json
{
  "sectionId": "xxx",
  "type": "flash_quiz",
  "mode": "self_initiated",
  "config": {
    "difficulty": [1, 2],
    "questionTypes": ["choice"],
    "count": 5
  }
}
```

**Response:**
```json
{
  "ok": true,
  "session": {
    "id": "xxx",
    "totalQuestions": 5,
    "status": "in_progress"
  },
  "questions": [
    {
      "id": "q1",
      "type": "choice",
      "question": "...",
      "options": [...],
      "difficulty": 2
    }
  ]
}
```

### GET /api/practice/sessions/[id]
获取练习会话详情(包含所有答题记录)

### PATCH /api/practice/sessions/[id]
更新练习会话状态

**Request Body:**
```json
{
  "status": "completed"
}
```

---

## 答题记录

### POST /api/practice/attempts
提交答题记录

**Request Body:**
```json
{
  "sessionId": "xxx",
  "questionId": "xxx",
  "studentAnswer": "B",
  "isSkipped": false,
  "timeSpent": 45
}
```

**Response:**
```json
{
  "ok": true,
  "attempt": {
    "id": "xxx",
    "isCorrect": true,
    "correctAnswer": "B",
    "explanation": "..."
  }
}
```

---

## 题目反馈

### POST /api/practice/feedback
提交题目反馈(学生标记问题)

**Request Body:**
```json
{
  "questionId": "xxx",
  "type": "unclear",
  "comment": "题目表述不清楚..."
}
```

**Valid Types:**
- `unclear` - 题目不清楚
- `wrong_answer` - 答案错误
- `inappropriate` - 内容不当

### GET /api/practice/feedback
获取题目反馈列表(教师查看)

**Query Parameters:**
- `questionId` (可选): 题目ID
- `resolved` (可选): 是否已解决 (true/false)
- `type` (可选): 反馈类型

**Response:**
```json
{
  "ok": true,
  "feedbacks": [
    {
      "id": "xxx",
      "type": "unclear",
      "comment": "...",
      "resolved": false,
      "createdAt": "...",
      "student": {
        "name": "学生1"
      },
      "question": {
        "question": "..."
      }
    }
  ]
}
```

---

## 通用响应格式

### 成功响应
```json
{
  "ok": true,
  "data": {...}
}
```

### 错误响应
```json
{
  "ok": false,
  "error": "错误描述"
}
```

### HTTP 状态码
- `200` - 成功
- `400` - 请求参数错误
- `401` - 未授权(未登录)
- `403` - 禁止访问(权限不足)
- `404` - 资源不存在
- `500` - 服务器错误

---

## 权限说明

### 任务教师 (TaskTeacher)
- ✅ 创建和编辑所有课程库内容
- ✅ 创建和管理题目、题单
- ✅ 查看学生反馈
- ✅ 归档内容

### 随堂教师 (InClassTeacher)
- ✅ 查看课程库内容(只读)
- ❌ 不能创建或编辑

### 学生 (Student)
- ✅ 查看已发布的课程库内容
- ✅ 开始练习会话
- ✅ 提交答案
- ✅ 提交反馈

### 管理员 (Admin)
- ✅ 所有任务教师权限
- ✅ 硬删除内容(即使有引用)

---

## 数据保护机制

### 引用保护
如果内容被任务引用,删除时会:
1. 检查 `TaskReference` 表
2. 如果有引用,只能归档(`status = "archived"`)
3. 管理员可以强制删除

### 版本控制
- 内容块创建时自动生成 v1 版本
- 内容更新时自动创建新版本
- 保留版本历史(最近10个)

### 统计信息
所有列表API都包含 `_count` 字段:
```json
{
  "_count": {
    "modules": 5,
    "sections": 12,
    "questions": 50
  }
}
```

---

## 下一步开发建议

1. **AI 题目生成 API** - 基于 GPT 生成题目
2. **批量导入 API** - 从 Excel/CSV 导入题目
3. **导出 API** - 导出题单为 PDF
4. **统计分析 API** - 学生练习数据分析
5. **搜索 API** - 全文搜索课程内容
