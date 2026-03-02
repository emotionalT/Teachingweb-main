import type { ReactNode } from "react";
import Link from "next/link";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div style={{
      minHeight: "100vh",
      background: "#FAFBFD",
      fontFamily: "'Inter', 'Noto Sans SC', sans-serif",
      color: "#334155",
    }}>
      {/* Top bar */}
      <header style={{
        borderBottom: "1px solid #E2E8F0",
        background: "#fff",
        position: "sticky",
        top: 0,
        zIndex: 50,
      }}>
        <div style={{
          maxWidth: 900,
          margin: "0 auto",
          padding: "14px 32px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          <Link href="/login" style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            textDecoration: "none",
          }}>
            <div style={{
              width: 32, height: 32,
              borderRadius: 8,
              background: "#1E3A8A",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="white">
                <path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3z" />
              </svg>
            </div>
            <span style={{ fontSize: 16, fontWeight: 900, color: "#1E3A8A" }}>赫马智学</span>
          </Link>

          <nav style={{ display: "flex", gap: 24, alignItems: "center" }}>
            <Link href="/about" style={{ fontSize: 13, fontWeight: 700, color: "#94A3B8", textDecoration: "none" }}>关于平台</Link>
            <Link href="/features" style={{ fontSize: 13, fontWeight: 700, color: "#94A3B8", textDecoration: "none" }}>功能介绍</Link>
            <Link href="/help" style={{ fontSize: 13, fontWeight: 700, color: "#94A3B8", textDecoration: "none" }}>帮助中心</Link>
            <Link href="/login" style={{
              fontSize: 13, fontWeight: 800, color: "#fff",
              background: "#1E3A8A", padding: "6px 16px",
              borderRadius: 8, textDecoration: "none",
            }}>登录</Link>
          </nav>
        </div>
      </header>

      {/* Content */}
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "48px 32px 80px" }}>
        {children}
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: "1px solid #E2E8F0",
        padding: "24px 32px",
        textAlign: "center",
        fontSize: 12,
        color: "#94A3B8",
      }}>
        <a
          href="https://beian.miit.gov.cn/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#94A3B8", textDecoration: "none" }}
        >
          粤ICP备2026003473号-1
        </a>
        {" · "}© 2025 赫马智学
      </footer>
    </div>
  );
}
