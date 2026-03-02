# 互动元素系统设计方案

## 1. 数据库设计

### 新增模型：InteractiveWidget

```prisma
// 互动组件/小部件
model InteractiveWidget {
  id          String   @id @default(cuid())
  blockId     String   // 所属内容块

  // 组件类型
  type        String   // question | slider | graph | dragdrop | animation | calculator | poll | timeline

  // 组件配置（JSON）
  config      String   // 根据type不同，存储不同的配置

  // 在内容中的位置标记
  marker      String   // 如 "widget_1"，在 Markdown 中用 {{widget_1}} 引用

  // 元数据
  title       String?  // 可选标题
  description String?  // 可选说明

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  block       ContentBlock @relation(fields: [blockId], references: [id], onDelete: Cascade)

  @@index([blockId])
  @@index([type])
}
```

### 更新 ContentBlock 模型

在 ContentBlock 中添加关联：
```prisma
model ContentBlock {
  // ... 现有字段 ...

  // Relations
  widgets     InteractiveWidget[]  // 新增
  // ... 其他关联 ...
}
```

---

## 2. 支持的互动类型

### 2.1 题目类 (question)
**config 示例:**
```json
{
  "questionId": "clxxx123"  // 引用现有 Question
}
```

**用途**: 在内容中嵌入练习题

---

### 2.2 滑块类 (slider)
**config 示例:**
```json
{
  "label": "函数参数 a",
  "min": -10,
  "max": 10,
  "step": 0.1,
  "default": 1,
  "formula": "y = a * sin(x)",  // 公式
  "showGraph": true  // 是否显示图表
}
```

**用途**: 调节参数，实时看函数图像变化（数学）

---

### 2.3 图表类 (graph)
**config 示例:**
```json
{
  "type": "function",  // function | scatter | bar
  "data": {
    "expressions": ["y = x^2", "y = 2x + 1"],
    "xRange": [-5, 5],
    "yRange": [-5, 10]
  },
  "interactive": true,  // 是否可以拖拽点
  "showGrid": true
}
```

**用途**: 动态图表展示

---

### 2.4 拖拽类 (dragdrop)
**config 示例:**
```json
{
  "items": [
    { "id": "1", "text": "光合作用", "category": "植物" },
    { "id": "2", "text": "呼吸作用", "category": "通用" }
  ],
  "targets": [
    { "id": "plants", "label": "植物特有" },
    { "id": "common", "label": "生物共有" }
  ],
  "correctMapping": {
    "1": "plants",
    "2": "common"
  }
}
```

**用途**: 分类练习、匹配练习

---

### 2.5 动画类 (animation)
**config 示例:**
```json
{
  "type": "physics",  // physics | biology | chemistry
  "scenario": "projectile_motion",  // 预定义场景
  "controls": {
    "angle": { "min": 0, "max": 90, "default": 45 },
    "velocity": { "min": 0, "max": 50, "default": 20 }
  },
  "customScript": "..."  // 可选：自定义动画脚本
}
```

**用途**: 物理模拟、化学反应演示

---

### 2.6 计算器类 (calculator)
**config 示例:**
```json
{
  "type": "formula",  // formula | unit_converter | geometry
  "template": {
    "inputs": [
      { "name": "a", "label": "边长 a", "unit": "cm" },
      { "name": "b", "label": "边长 b", "unit": "cm" }
    ],
    "formula": "a * b",
    "output": { "label": "面积", "unit": "cm²" }
  }
}
```

**用途**: 公式计算器、单位转换

---

### 2.7 投票类 (poll)
**config 示例:**
```json
{
  "question": "你觉得这个知识点难吗？",
  "options": ["很简单", "一般", "有点难", "很难"],
  "showResults": true,  // 是否显示统计结果
  "anonymous": true
}
```

**用途**: 课堂互动、难度反馈

---

### 2.8 时间轴类 (timeline)
**config 示例:**
```json
{
  "events": [
    { "date": "1687", "title": "牛顿发表《自然哲学的数学原理》", "description": "..." },
    { "date": "1905", "title": "爱因斯坦发表狭义相对论", "description": "..." }
  ],
  "interactive": true,  // 点击展开详情
  "showImages": true
}
```

**用途**: 历史事件、科学发展史

---

## 3. Markdown 语法扩展

在内容块的 Markdown 中，使用双大括号嵌入互动元素：

```markdown
## 正弦函数的性质

正弦函数是周期函数，我们可以通过调节参数来观察它的变化：

{{widget_slider_1}}

如图所示，当参数 a 增大时，振幅也会增大。

接下来，测试一下你对正弦函数的理解：

{{widget_question_1}}

继续学习余弦函数...
```

---

## 4. 前端实现

### 4.1 编辑器增强

在工具栏添加"插入互动元素"按钮组：
- 📝 插入题目
- 🎚️ 插入滑块
- 📊 插入图表
- 🎯 插入拖拽练习
- 🎬 插入动画
- 🧮 插入计算器
- 📊 插入投票
- ⏳ 插入时间轴

点击后打开配置面板，填写参数，自动插入占位符 `{{widget_xxx}}`。

### 4.2 预览渲染

ReactMarkdown 的 `components` 自定义：

```typescript
const WidgetPlaceholder = ({ widgetId }: { widgetId: string }) => {
  const widget = widgets.find(w => w.marker === widgetId);

  if (!widget) return <div>⚠️ 组件未找到: {widgetId}</div>;

  switch (widget.type) {
    case 'question':
      return <QuestionWidget config={widget.config} />;
    case 'slider':
      return <SliderWidget config={widget.config} />;
    case 'graph':
      return <GraphWidget config={widget.config} />;
    // ... 其他类型
    default:
      return <div>❓ 未知组件类型: {widget.type}</div>;
  }
};

// 在 ReactMarkdown 的 text 处理中识别 {{widget_xxx}}
const customComponents = {
  text: ({ children }: any) => {
    if (typeof children !== 'string') return children;

    // 匹配 {{widget_xxx}}
    const parts = children.split(/(\{\{widget_\w+\}\})/g);

    return parts.map((part, i) => {
      const match = part.match(/\{\{(widget_\w+)\}\}/);
      if (match) {
        return <WidgetPlaceholder key={i} widgetId={match[1]} />;
      }
      return <span key={i}>{part}</span>;
    });
  },
  // ... 其他组件样式
};
```

---

## 5. API 设计

### 5.1 创建互动元素
```
POST /api/interactive-widgets
Body: {
  blockId: "clxxx",
  type: "slider",
  config: { ... },
  title: "调节参数 a"
}
```

### 5.2 获取内容块的所有互动元素
```
GET /api/interactive-widgets?blockId=clxxx
```

### 5.3 更新互动元素
```
PATCH /api/interactive-widgets/[id]
Body: { config: { ... } }
```

### 5.4 删除互动元素
```
DELETE /api/interactive-widgets/[id]
```

---

## 6. 互动组件库

### 基础组件 (v1 - 立即实现)
1. ✅ **QuestionWidget** - 嵌入题目（使用现有 Question 数据）
2. ✅ **SliderWidget** - 参数滑块 + 函数图表
3. ✅ **PollWidget** - 简单投票

### 高级组件 (v2 - 后续扩展)
4. 🔲 **GraphWidget** - 动态图表（使用 recharts 或 d3.js）
5. 🔲 **DragDropWidget** - 拖拽分类
6. 🔲 **AnimationWidget** - 物理/化学动画
7. 🔲 **CalculatorWidget** - 公式计算器
8. 🔲 **TimelineWidget** - 时间轴

### 第三方集成 (v3 - 长期规划)
9. 🔲 **DesmoWidget** - 嵌入 Desmos 图形计算器
10. 🔲 **PhETWidget** - 嵌入 PhET 模拟实验
11. 🔲 **GeoGebraWidget** - 嵌入 GeoGebra 几何工具

---

## 7. 实现步骤

### 阶段1: 数据库和基础架构 (1-2天)
1. ✅ 创建 InteractiveWidget 模型
2. ✅ 运行数据库迁移
3. ✅ 创建 API 路由（CRUD）
4. ✅ 测试 API

### 阶段2: 编辑器集成 (2-3天)
1. ✅ 在工具栏添加"插入互动元素"按钮
2. ✅ 创建互动元素配置面板
3. ✅ 实现占位符插入逻辑
4. ✅ 在预览中识别和渲染占位符

### 阶段3: 实现基础组件 (3-5天)
1. ✅ QuestionWidget - 嵌入题目
2. ✅ SliderWidget - 参数滑块（使用 recharts 画图）
3. ✅ PollWidget - 简单投票

### 阶段4: 前端优化 (2-3天)
1. ✅ 组件样式美化
2. ✅ 响应式设计
3. ✅ 加载状态和错误处理
4. ✅ 用户交互反馈（动画、提示）

### 阶段5: 高级组件 (按需扩展)
根据实际使用情况，逐步添加更多组件类型

---

## 8. 技术栈

- **图表**: recharts (简单) 或 d3.js (复杂)
- **拖拽**: react-dnd 或 dnd-kit
- **动画**: framer-motion 或 react-spring
- **数学渲染**: KaTeX 或 MathJax
- **几何图形**: canvas API 或 svg

---

## 9. 示例效果

### 数学课程 - 三角函数
```markdown
# 正弦函数的图像与性质

正弦函数 y = a·sin(bx + c) + d 有四个参数：

{{widget_slider_amplitude}}

观察参数 a 如何影响振幅。

{{widget_question_sin0}}

## 周期性

{{widget_slider_period}}

试试调节参数 b，看周期如何变化！
```

### 物理课程 - 抛体运动
```markdown
# 平抛运动

改变初速度和角度，观察弹道轨迹：

{{widget_animation_projectile}}

思考：什么角度能让射程最远？

{{widget_poll_angle}}
```

### 历史课程 - 工业革命
```markdown
# 工业革命的发展历程

{{widget_timeline_industrial}}

关键发明：

{{widget_dragdrop_inventions}}
```

---

## 10. 优势总结

✅ **灵活性**: 支持多种互动类型，可无限扩展
✅ **易用性**: 工具栏一键插入，所见即所得
✅ **可维护性**: 互动元素独立存储，易于修改和复用
✅ **教学效果**: 内容与练习结合，提高学习效率
✅ **数据追踪**: 可记录学生互动数据（投票结果、滑块调节次数等）

---

## 下一步

你希望我先实现哪个阶段？我建议：

**优先级1**: 实现题目嵌入（QuestionWidget），因为这是最常用的互动形式，且我们已经有 Question 模型。

**优先级2**: 实现滑块+图表（SliderWidget），这对数学/物理课程特别有用。

**优先级3**: 逐步添加其他组件类型。

你觉得这个方案如何？有什么需要调整的吗？
