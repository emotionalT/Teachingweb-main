"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useCallback, useEffect, type ReactNode } from "react";
import "./sidebar.css";

// ===== Types =====
export type NavItem = {
  href: string;
  label: string;
  icon?: ReactNode;
  badge?: number;
  exact?: boolean;
  /** Custom active-state logic (overrides default path matching) */
  isActive?: (pathname: string) => boolean;
};

export type NavSection = {
  label: string;
  items: NavItem[];
};

export type SidebarUser = {
  name?: string | null;
  email: string;
  initial?: string;
};

export type SidebarConfig = {
  brandName: string;
  sections: NavSection[];
  user: SidebarUser;
  /** Extra content below brand (e.g. class badge) */
  headerExtra?: ReactNode;
  /** Extra content above user info in footer (e.g. RoleSwitcher, logout) */
  footerExtra?: ReactNode;
};

// ===== Component =====
export default function AppSidebar({ config }: { config: SidebarConfig }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close on Escape key
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

  const checkActive = (item: NavItem): boolean => {
    if (item.isActive) return item.isActive(pathname ?? "");
    if (item.exact) return pathname === item.href;
    return pathname === item.href || (pathname?.startsWith(item.href + "/") ?? false);
  };

  const initial =
    config.user.initial ??
    (config.user.name
      ? config.user.name.charAt(0).toUpperCase()
      : config.user.email.charAt(0).toUpperCase());

  return (
    <>
      {/* Mobile hamburger */}
      <button
        className="sidebar-mobile-toggle"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label="Toggle sidebar"
      >
        {mobileOpen ? "\u2715" : "\u2630"}
      </button>

      {/* Overlay */}
      <div
        className={`sidebar-overlay ${mobileOpen ? "visible" : ""}`}
        onClick={closeMobile}
      />

      {/* Sidebar */}
      <aside className={`app-sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">
            <svg viewBox="0 0 24 24">
              <path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3z" />
            </svg>
          </div>
          <div className="sidebar-brand-text">
            <span className="sidebar-brand-name">赫马智学</span>
            <span className="sidebar-brand-sub">{config.brandName}</span>
          </div>
        </div>

        {/* Header extra */}
        {config.headerExtra && (
          <div className="sidebar-header-extra">{config.headerExtra}</div>
        )}

        {/* Navigation */}
        <nav className="sidebar-nav">
          {config.sections.map((section) => (
            <div key={section.label}>
              <div className="sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const active = checkActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`sidebar-nav-item ${active ? "active" : ""}`}
                  >
                    {item.icon && (
                      <span className="sidebar-nav-icon">{item.icon}</span>
                    )}
                    <span>{item.label}</span>
                    {item.badge != null && item.badge > 0 && (
                      <span className="sidebar-nav-badge">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          {config.footerExtra && (
            <div className="sidebar-footer-extra">{config.footerExtra}</div>
          )}
          <div className="sidebar-user">
            <div className="sidebar-user-avatar">{initial}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">
                {config.user.name || config.user.email}
              </div>
              <div className="sidebar-user-email">{config.user.email}</div>
            </div>
            <div className="sidebar-role-dot" />
          </div>
        </div>
      </aside>
    </>
  );
}
