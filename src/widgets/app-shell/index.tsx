import { useViewState } from "../../shared/lib/view-state";
import { Settings, ChevronLeft } from "lucide-react";
import { KitNavigationIcon } from "../../shared/ui";
import { useState, type ReactNode } from "react";
import "./styles.css";

const nav = [
  ["Календарь", "calendar"],
  ["Консультации", "consultations"],
  ["Операции", "operations"],
  ["Галерея", "gallery"],
  ["Мессенджер", "messenger"],
  ["Аналитика", "analytics"],
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(true);
  useViewState("app-shell:sidebar", { collapsed: String(collapsed) }, (state) =>
    setCollapsed(state.collapsed !== "false"),
  );
  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <button
        className="sidebar-backdrop"
        aria-label="Закрыть меню"
        aria-hidden={collapsed}
        tabIndex={-1}
        onClick={() => setCollapsed(true)}
      />
      <aside
        className="sidebar"
        data-comment-anchor="app-sidebar"
        data-comment-label="Главное меню"
        aria-label="Главное меню"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setCollapsed(true);
            event.stopPropagation();
          }
        }}
      >
        <a href="#analytics" className="logo" aria-label="VIVI MED">
          <span className="logo-wordmark">VIVI</span>
          <span className="logo-subtitle">MED</span>
        </a>
        <button
          className="sidebar-toggle"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
          aria-expanded={!collapsed}
          aria-controls="main-navigation"
          title={collapsed ? "Развернуть меню" : "Свернуть меню"}
        >
          <ChevronLeft size={20} aria-hidden="true" />
          <span className="sidebar-label">Свернуть меню</span>
        </button>
        <nav id="main-navigation" aria-label="Основная навигация">
          {nav.map(([title, icon]) => (
            <button
              key={title}
              aria-label={title}
              title={title}
              disabled={title !== "Аналитика"}
              aria-current={title === "Аналитика" ? "page" : undefined}
              className={title === "Аналитика" ? "selected" : ""}
              onClick={() =>
                document.getElementById("analytics")?.scrollIntoView()
              }
            >
              <KitNavigationIcon name={icon} />
              <span className="sidebar-label">{title}</span>
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <button disabled aria-label="Настройки" title="Настройки">
            <Settings size={20} />
            <span className="sidebar-label">Настройки</span>
          </button>
          <div className="profile">
            <span className="avatar">НГ</span>
            <div className="sidebar-label">
              <b>Николай Григоряк</b>
              <span>Пластический хирург</span>
            </div>
          </div>
        </div>
      </aside>
      <main
        tabIndex={-1}
        id="analytics"
        data-comment-anchor="analytics-page"
        data-comment-label="Аналитика"
      >
        {children}
      </main>
    </div>
  );
}
