export default function FeaturesPage() {
  const s = {
    h1: { fontSize: 32, fontWeight: 950 as const, color: "#0F172A", letterSpacing: "-0.5px", marginBottom: 12 },
    h2: { fontSize: 20, fontWeight: 900 as const, color: "#0F172A", marginTop: 40, marginBottom: 16 },
    p: { fontSize: 15, lineHeight: 1.8, color: "#475569", marginBottom: 16 },
    card: {
      background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14,
      padding: "20px 24px", marginBottom: 12,
    },
  };

  const sections = [
    {
      title: "学生端",
      color: "#1E3A8A",
      features: [
        { name: "任务中心", desc: "查看、提交作业，支持文本和文件附件，提交后可查看 AI 批改反馈" },
        { name: "AI 辅导", desc: "随时向 AI 提问，获得针对性的学习辅导，支持数学公式和代码" },
        { name: "自学模式", desc: "教师发布的课程内容自主学习，支持进度追踪和完成率统计" },
        { name: "复习题库", desc: "AI 自动生成的复习题目，支持闪卡和测验模式" },
        { name: "成绩查看", desc: "查看各科成绩趋势、排名和教师反馈" },
      ],
    },
    {
      title: "任务教师端",
      color: "#116530",
      features: [
        { name: "任务管理", desc: "创建和发布任务，支持多种题型，设置截止日期和评分标准" },
        { name: "AI 批改", desc: "一键 AI 批改学生提交，支持自定义评分标准（Rubric）" },
        { name: "课程库", desc: "构建课程 → 模块 → 章节的知识体系，支持交互式组件" },
        { name: "班级管理", desc: "管理多个班级，查看学生完成率和学习数据" },
        { name: "数据统计", desc: "AI 使用统计、在线时长统计，全方位了解学生学习情况" },
      ],
    },
    {
      title: "随堂教师端",
      color: "#92400E",
      features: [
        { name: "课堂监控", desc: "实时查看学生在线状态和学习进度" },
        { name: "课堂反馈", desc: "给学生发送实时反馈和注意事项" },
        { name: "学生笔记", desc: "查看和管理学生的课堂笔记，标记需要关注的内容" },
        { name: "公告系统", desc: "发布班级公告，支持已读追踪" },
      ],
    },
    {
      title: "家长端",
      color: "#6B21A8",
      features: [
        { name: "学习概览", desc: "查看孩子的任务完成情况、成绩趋势和在线时长" },
        { name: "成绩报告", desc: "按科目查看详细成绩和教师评语" },
        { name: "多子女", desc: "支持绑定最多 2 个孩子，一个账号管理多个孩子的学习" },
      ],
    },
    {
      title: "管理员端",
      color: "#2D3250",
      features: [
        { name: "用户管理", desc: "创建和管理教师、学生账号，支持批量操作" },
        { name: "班级绑定", desc: "将教师绑定到班级，管理教师-班级关系" },
        { name: "安全审计", desc: "查看操作日志和登录记录，监控系统安全" },
        { name: "系统配置", desc: "管理全局设置、邮件通知和 AI 配置" },
      ],
    },
  ];

  return (
    <div>
      <h1 style={s.h1}>功能介绍</h1>
      <p style={{ ...s.p, fontSize: 17, color: "#64748B" }}>
        赫马智学为不同角色提供专属功能，覆盖教学全流程
      </p>

      {sections.map((section) => (
        <div key={section.title}>
          <h2 style={s.h2}>
            <span style={{
              display: "inline-block",
              width: 10, height: 10, borderRadius: "50%",
              background: section.color, marginRight: 10,
              verticalAlign: "middle",
            }} />
            {section.title}
          </h2>
          {section.features.map((f) => (
            <div key={f.name} style={{ ...s.card, borderLeft: `3px solid ${section.color}` }}>
              <div style={{ fontSize: 15, fontWeight: 850, color: "#0F172A", marginBottom: 4 }}>
                {f.name}
              </div>
              <p style={{ ...s.p, fontSize: 14, marginBottom: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
