import { ReviewLayerContext, useViewState } from "../../shared/lib/view-state";
import { ChevronLeft } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { KitNavigationIcon } from "../../shared/ui";
import { useContext, useState, type ReactNode } from "react";
import "./styles.css";

const logoMini = new URL("./assets/logo-mini.svg", import.meta.url).href;
const logoFull = new URL("./assets/logo-full.svg", import.meta.url).href;
const profilePhoto = new URL("./assets/profile.png", import.meta.url).href;
const bell = new URL("./assets/bell.svg", import.meta.url).href;
const settings = new URL("./assets/settings.svg", import.meta.url).href;
const signOut = new URL("./assets/sign-out.svg", import.meta.url).href;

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
  const [profileOpen, setProfileOpen] = useState(false);
  const reviewLayer = useContext(ReviewLayerContext);
  useViewState(
    "app-shell:sidebar",
    { collapsed: String(collapsed), profileOpen: String(profileOpen) },
    (state) => {
      setCollapsed(state.collapsed !== "false");
      setProfileOpen(state.profileOpen === "true");
    },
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
          if (event.key === "Escape" && !profileOpen) {
            setCollapsed(true);
            event.stopPropagation();
          }
        }}
      >
        <div className="sidebar-header">
          <a href="#analytics" className="logo" aria-label="VIVI MED">
            <img className="logo-mini" src={logoMini} alt="" />
            <img className="logo-full" src={logoFull} alt="" />
          </a>
          <button
            className="sidebar-toggle"
            onClick={() => {
              setProfileOpen(false);
              setCollapsed((v) => !v);
            }}
            aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
            aria-expanded={!collapsed}
            aria-controls="main-navigation"
            title={collapsed ? "Развернуть меню" : "Свернуть меню"}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        </div>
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
          <Popover.Root open={profileOpen} onOpenChange={setProfileOpen}>
            <Popover.Trigger asChild>
              <button
                className="profile"
                aria-label="Профиль"
                title="Профиль"
                data-comment-anchor="profile-trigger"
                data-comment-label="Профиль"
              >
                <img
                  className="avatar"
                  src={profilePhoto}
                  alt=""
                  width={40}
                  height={40}
                />
                <span className="sidebar-label">Профиль</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                className="profile-menu"
                aria-label="Меню профиля"
                side="top"
                align="start"
                alignOffset={28}
                sideOffset={20}
                collisionPadding={12}
                data-comment-anchor="profile-menu"
                data-comment-label="Меню профиля"
                onEscapeKeyDown={(event) => event.stopPropagation()}
                onInteractOutside={(event) => {
                  if (
                    reviewLayer ||
                    (event.target instanceof Element &&
                      event.target.closest('[data-comment-ui="true"]'))
                  )
                    event.preventDefault();
                }}
                onOpenAutoFocus={(event) => {
                  if (reviewLayer) event.preventDefault();
                }}
                onCloseAutoFocus={(event) => {
                  if (reviewLayer) event.preventDefault();
                }}
              >
                <button disabled title="Раздел пока недоступен">
                  <img src={bell} alt="" />
                  Уведомления
                </button>
                <button disabled title="Раздел пока недоступен">
                  <img src={settings} alt="" />
                  Настройки
                </button>
                <div className="profile-menu-divider" />
                <button
                  className="profile-sign-out"
                  disabled
                  title="Вход в аккаунт пока не подключён"
                >
                  <img src={signOut} alt="" />
                  Выйти
                </button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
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
