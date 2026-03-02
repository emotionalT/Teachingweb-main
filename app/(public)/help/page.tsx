export default function HelpPage() {
  const s = {
    h1: { fontSize: 32, fontWeight: 950 as const, color: "#0F172A", letterSpacing: "-0.5px", marginBottom: 12 },
    h2: { fontSize: 20, fontWeight: 900 as const, color: "#0F172A", marginTop: 40, marginBottom: 16 },
    p: { fontSize: 15, lineHeight: 1.8, color: "#475569", marginBottom: 16 },
    card: {
      background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14,
      padding: "20px 24px", marginBottom: 12,
    },
  };

  const faqs = [
    {
      q: "如何登录系统？",
      a: "使用管理员分配给您的邮箱和密码登录。如果忘记密码，可以点击登录页的「忘记密码」链接进行重置。",
    },
    {
      q: "学生如何提交作业？",
      a: "登录后进入「任务」页面，找到对应任务，点击进入后填写答案或上传附件，然后点击提交即可。支持文本、文件等多种提交方式。",
    },
    {
      q: "教师如何发布任务？",
      a: "进入教师端后，点击「创建任务」，填写任务标题、描述、截止日期等信息，可以添加评分标准（Rubric），最后选择班级发布。",
    },
    {
      q: "AI 批改是如何工作的？",
      a: "教师在任务详情页点击「AI 批改」按钮，系统会根据任务要求和评分标准，自动分析学生提交的内容并给出分数和反馈。教师可以在此基础上进行调整。",
    },
    {
      q: "家长如何绑定孩子的账号？",
      a: "家长注册后，在首页点击「绑定孩子」，输入孩子的学生邮箱，系统会发送验证请求。孩子确认后即可完成绑定。每位家长最多绑定 2 个孩子。",
    },
    {
      q: "如何使用 AI 辅导功能？",
      a: "学生登录后点击导航栏的「AI」，即可与 AI 进行对话。AI 支持解答学科问题、生成练习题和闪卡复习。对话内容会被记录，方便后续复习。",
    },
    {
      q: "自学模式怎么用？",
      a: "当教师开启自学模式后，学生端会出现「自学」导航。进入后可以按章节学习教师编排的课程内容，系统会自动追踪学习进度和完成率。",
    },
    {
      q: "如何查看学生的学习数据？",
      a: "任务教师可以在班级详情页查看学生的任务完成率、AI 使用统计和在线时长。随堂教师可以实时查看学生的在线状态。",
    },
  ];

  return (
    <div>
      <h1 style={s.h1}>帮助中心</h1>
      <p style={{ ...s.p, fontSize: 17, color: "#64748B" }}>
        常见问题解答，帮助您快速上手赫马智学
      </p>

      <h2 style={s.h2}>常见问题</h2>
      {faqs.map((faq, i) => (
        <div key={i} style={s.card}>
          <div style={{ fontSize: 15, fontWeight: 850, color: "#0F172A", marginBottom: 8 }}>
            {faq.q}
          </div>
          <p style={{ ...s.p, fontSize: 14, marginBottom: 0 }}>{faq.a}</p>
        </div>
      ))}

      <h2 style={s.h2}>联系支持</h2>
      <div style={s.card}>
        <p style={{ ...s.p, marginBottom: 8 }}>
          如果上述内容未能解决您的问题，请通过以下方式联系我们：
        </p>
        <ul style={{ paddingLeft: 20, fontSize: 14, lineHeight: 2, color: "#475569" }}>
          <li>在系统内使用「反馈」功能提交问题</li>
          <li>联系您所在学校的管理员</li>
        </ul>
      </div>
    </div>
  );
}
