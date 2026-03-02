export default function AboutPage() {
  const s = {
    h1: { fontSize: 32, fontWeight: 950 as const, color: "#0F172A", letterSpacing: "-0.5px", marginBottom: 12 },
    h2: { fontSize: 20, fontWeight: 900 as const, color: "#0F172A", marginTop: 40, marginBottom: 12 },
    p: { fontSize: 15, lineHeight: 1.8, color: "#475569", marginBottom: 16 },
    card: {
      background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14,
      padding: "20px 24px", marginBottom: 16,
    },
  };

  return (
    <div>
      <h1 style={s.h1}>关于赫马智学</h1>
      <p style={{ ...s.p, fontSize: 17, color: "#64748B" }}>
        让每一次学习都有迹可循
      </p>

      <div style={s.card}>
        <p style={s.p}>
          赫马智学是一个面向中小学的教学管理平台，致力于帮助教师高效管理教学任务、
          实时追踪学生学习进度，并通过 AI 技术为学生提供个性化的学习辅导。
        </p>
        <p style={{ ...s.p, marginBottom: 0 }}>
          平台采用多角色协作设计，支持学生、任务教师、随堂教师、家长和管理员五种角色，
          为教学全流程提供数字化支持。
        </p>
      </div>

      <h2 style={s.h2}>核心理念</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {[
          { title: "精准追踪", desc: "每一次提交、每一次互动，都被系统记录并分析，让教学效果可量化" },
          { title: "AI 赋能", desc: "集成 AI 批改和辅导能力，减轻教师工作量的同时提升个性化教学水平" },
          { title: "多端协同", desc: "教师、学生、家长多角色同步协作，打通教学信息壁垒" },
          { title: "安全可靠", desc: "企业级安全架构，数据加密传输和存储，保障师生信息安全" },
        ].map((item) => (
          <div key={item.title} style={s.card}>
            <div style={{ fontSize: 15, fontWeight: 850, color: "#0F172A", marginBottom: 6 }}>
              {item.title}
            </div>
            <p style={{ ...s.p, fontSize: 14, marginBottom: 0 }}>{item.desc}</p>
          </div>
        ))}
      </div>

      <h2 style={s.h2}>技术栈</h2>
      <div style={s.card}>
        <p style={{ ...s.p, marginBottom: 0 }}>
          平台基于 Next.js 构建，使用 PostgreSQL 数据库和 Prisma ORM 进行数据管理，
          集成 Google Gemini AI 提供智能批改和答疑功能。前端采用 React 生态，
          支持实时数据推送和响应式设计，确保在各种设备上都能获得良好体验。
        </p>
      </div>
    </div>
  );
}
