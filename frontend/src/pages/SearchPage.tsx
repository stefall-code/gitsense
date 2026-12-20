import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parseRepoInput, getStats } from "../api";
import type { StatsResponse } from "../types";
import { trackSearch } from "../analytics";
import { useI18n } from "../i18n";
import { Button, Input } from "../components/ui";
import styles from "./SearchPage.module.css";

// 12345 → "12.3K"，28 → "28"
function formatCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(n);
}

export default function SearchPage() {
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const navigate = useNavigate();
  const { t } = useI18n();

  // 真实统计来自后端 /stats；失败时静默隐藏统计行
  useEffect(() => {
    getStats().then(setStats).catch(() => {});
  }, []);

  const DEMOS = [
    {
      title: t("search.demo.ai.title"),
      repo: "langchain-ai/langchain",
      description: t("search.demo.ai.desc"),
      icon: "🤖",
    },
    {
      title: t("search.demo.go.title"),
      repo: "gin-gonic/gin",
      description: t("search.demo.go.desc"),
      icon: "⚡",
    },
    {
      title: t("search.demo.data.title"),
      repo: "pandas-dev/pandas",
      description: t("search.demo.data.desc"),
      icon: "📊",
    },
  ];

  const handleSearch = () => {
    setError("");
    const parsed = parseRepoInput(input);
    if (!parsed) {
      setError(t("search.error"));
      return;
    }
    trackSearch(`${parsed.owner}/${parsed.repo}`);
    navigate(`/r/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const handleDemo = (repo: string) => {
    trackSearch(repo);
    const [owner, name] = repo.split("/");
    navigate(`/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
  };

  return (
    <div className={styles.page}>
      {/* Hero */}
      <div className={styles.hero}>
        <span className={styles.badge}>
          <span className={styles.badgeDot} aria-hidden="true" />
          {t("search.badge")}
        </span>

        <h1 className={styles.title}>{t("search.title")}</h1>
        <p className={styles.subtitle1}>{t("search.subtitle1")}</p>
        <p className={styles.subtitle2}>{t("search.subtitle2")}</p>

        {/* 搜索框 */}
        <div className={styles.searchRow}>
          <Input
            large
            className={styles.searchInput}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("search.placeholder")}
            aria-label={t("search.placeholder")}
          />
          <Button size="lg" onClick={handleSearch}>
            {t("search.button")}
          </Button>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        {/* Demo 卡片 */}
        <div className={styles.demos}>
          {DEMOS.map((demo) => (
            <button
              key={demo.repo}
              className={styles.demoCard}
              onClick={() => handleDemo(demo.repo)}
            >
              <div className={styles.demoIcon} aria-hidden="true">{demo.icon}</div>
              <div className={styles.demoTitle}>{demo.title}</div>
              <div className={styles.demoDesc}>{demo.description}</div>
              <div className={styles.demoRepo}>{demo.repo}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 统计 Footer — 真实数据 */}
      {stats && (
        <div className={styles.stats}>
          <div className={styles.statsRow}>
            <span><strong>{formatCount(stats.repos)}</strong> {t("search.stats.repos")}</span>
            <span><strong>{formatCount(stats.topics)}</strong> {t("search.stats.topics")}</span>
            <span><strong>{stats.ecosystems}</strong> {t("search.stats.ecosystems")}</span>
            <span><strong>{formatCount(stats.connections)}</strong> {t("search.stats.connections")}</span>
          </div>
        </div>
      )}
    </div>
  );
}
