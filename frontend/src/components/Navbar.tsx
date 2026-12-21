import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useI18n } from "../i18n";
import { useTheme } from "../theme/ThemeProvider";
import { useCollections } from "../collections";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [showContact, setShowContact] = useState(false);
  const collectCount = useCollections().length;

  const isHome = location.pathname === "/";
  const isAuto =
    location.pathname.startsWith("/ecosystems/auto") || location.pathname.startsWith("/ecosystem/auto");
  const isEcosystems = location.pathname.startsWith("/ecosystem") && !isAuto;
  const isCollections = location.pathname.startsWith("/collections");
  const isExplorer = location.pathname.startsWith("/explorer") || location.pathname.startsWith("/emerging");

  const linkCls = (active: boolean) =>
    [styles.link, active && styles.linkActive].filter(Boolean).join(" ");

  return (
    <nav className={styles.nav}>
      {/* 左侧：Logo + 导航 */}
      <div className={styles.left}>
        <button className={styles.logo} onClick={() => navigate("/")} aria-label="GitSense home">
          <span className={styles.logoMark} aria-hidden="true">G</span>
          GitSense
        </button>

        <div className={styles.links}>
          <button className={linkCls(isHome)} onClick={() => navigate("/")}>
            {t("nav.home")}
          </button>
          <button className={linkCls(isEcosystems)} onClick={() => navigate("/ecosystems")}>
            {t("nav.ecosystems")}
          </button>
          <button className={linkCls(isAuto)} onClick={() => navigate("/ecosystems/auto")}>
            {t("nav.auto")}
          </button>
          <button className={linkCls(isExplorer)} onClick={() => navigate("/explorer")}>
            {t("nav.explorer")}
          </button>
          <button className={linkCls(isCollections)} onClick={() => navigate("/collections")}>
            {t("nav.collections")}
            {collectCount > 0 && <span className={styles.navCount}>{collectCount}</span>}
          </button>
        </div>
      </div>

      {/* 右侧：主题 / 语言 / 联系 */}
      <div className={styles.right}>
        <button
          className={styles.iconBtn}
          onClick={toggleTheme}
          aria-label={t("nav.theme")}
          title={t("nav.theme")}
        >
          {theme === "dark" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          )}
        </button>

        <button className={styles.langBtn} onClick={() => setLang(lang === "en" ? "zh" : "en")}>
          {t("nav.lang")}
        </button>

        <div className={styles.contactWrap}>
          <button className={styles.langBtn} onClick={() => setShowContact(!showContact)}>
            {t("nav.contact")}
          </button>

          {showContact && (
            <>
              <div className={styles.overlay} onClick={() => setShowContact(false)} />
              <div className={styles.popup} role="dialog" aria-label={t("nav.contact")}>
                <div className={styles.popupTitle}>{t("nav.contact")}</div>

                <a
                  className={styles.contactItem}
                  href="https://github.com/stefall-code"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
                  <div>
                    <div className={styles.contactName}>GitHub</div>
                    <div className={styles.contactValue}>stefall-code</div>
                  </div>
                </a>

                <a className={styles.contactItem} href="mailto:2107327691@qq.com">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                  <div>
                    <div className={styles.contactName}>{t("nav.email")}</div>
                    <div className={styles.contactValue}>2107327691@qq.com</div>
                  </div>
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
