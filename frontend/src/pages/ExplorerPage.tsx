// 生态探索页 — 生态卡片/图谱双视图 + 趋势看板
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getEcosystems, getTrendOverview } from "../api";
import type { EcosystemSummary, TrendOverview } from "../types";
import { Button, Card, Input, Skeleton, EmptyState, SectionTitle } from "../components/ui";
import TrendBadge, { trendIcon } from "../components/TrendBadge";
import { trackEcosystemOpen } from "../analytics";
import { useI18n } from "../i18n";
import styles from "./ExplorerPage.module.css";

type SortKey = "repos" | "trend" | "name";
type ViewMode = "cards" | "map";
type TrendWindow = "7d" | "30d";

/* ---------- 无依赖气泡布局：按仓库数降序，环形扫描找第一个不重叠位置 ---------- */
interface Bubble {
  eco: EcosystemSummary;
  x: number;
  y: number;
  r: number;
}

const MAP_W = 800;
const MAP_H = 520;

function layoutBubbles(ecos: EcosystemSummary[]): Bubble[] {
  const sorted = [...ecos].sort((a, b) => b.repo_count - a.repo_count);
  const max = sorted[0]?.repo_count || 1;
  const cx = MAP_W / 2;
  const cy = MAP_H / 2;
  const placed: Bubble[] = [];

  for (const eco of sorted) {
    const r = 18 + Math.sqrt(eco.repo_count / max) * 56;
    if (placed.length === 0) {
      placed.push({ eco, x: cx, y: cy, r });
      continue;
    }
    let spot: { x: number; y: number } | null = null;
    for (let ring = 1; ring <= 60 && !spot; ring++) {
      const dist = ring * 12;
      const steps = Math.max(10, Math.floor(dist / 5));
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2 + ring * 0.5;
        const x = cx + Math.cos(a) * dist;
        const y = cy + Math.sin(a) * dist * (MAP_H / MAP_W);
        if (x - r < 6 || x + r > MAP_W - 6 || y - r < 6 || y + r > MAP_H - 6) continue;
        if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 6)) continue;
        spot = { x, y };
        break;
      }
    }
    if (spot) placed.push({ eco, x: spot.x, y: spot.y, r });
  }
  return placed;
}

function bubbleClass(trend: string): string {
  if (trend === "rising") return styles.bubbleRising;
  if (trend === "declining") return styles.bubbleDeclining;
  return styles.bubbleStable;
}

function EcoMap({
  ecos,
  onOpen,
}: {
  ecos: EcosystemSummary[];
  onOpen: (name: string) => void;
}) {
  const { t } = useI18n();
  const bubbles = useMemo(() => layoutBubbles(ecos), [ecos]);
  return (
    <svg
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      className={styles.map}
      role="group"
      aria-label="Ecosystem map"
    >
      {bubbles.map(({ eco, x, y, r }) => (
        <g
          key={eco.name}
          className={`${styles.bubble} ${bubbleClass(eco.trend)}`}
          role="link"
          tabIndex={0}
          onClick={() => onOpen(eco.name)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen(eco.name);
            }
          }}
        >
          <title>
            {`${eco.name} — ${eco.repo_count.toLocaleString()} ${t("ecoList.repos")} · ${t(`trend.${eco.trend}`)}`}
          </title>
          <circle cx={x} cy={y} r={r} />
          {r >= 34 && (
            <text x={x} y={y - 4} className={styles.bubbleLabel}>
              {eco.name.length > 16 ? `${eco.name.slice(0, 15)}…` : eco.name}
            </text>
          )}
          {r >= 34 && (
            <text x={x} y={y + 14} className={styles.bubbleCount}>
              {eco.repo_count.toLocaleString()} {trendIcon(eco.trend)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/* ---------- 页面 ---------- */
export default function ExplorerPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [ecosystems, setEcosystems] = useState<EcosystemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [trends, setTrends] = useState<TrendOverview | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState(false);
  const [trendWindow, setTrendWindow] = useState<TrendWindow>("7d");

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("repos");
  const [view, setView] = useState<ViewMode>("cards");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getEcosystems()
      .then((res) => setEcosystems(res.ecosystems))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    setTrendsLoading(true);
    setTrendsError(false);
    getTrendOverview(trendWindow)
      .then((res) => {
        if (!cancelled) setTrends(res);
      })
      .catch(() => {
        if (!cancelled) setTrendsError(true);
      })
      .finally(() => {
        if (!cancelled) setTrendsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [trendWindow]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? ecosystems.filter((e) => e.name.toLowerCase().includes(q))
      : [...ecosystems];
    if (sort === "repos") list.sort((a, b) => b.repo_count - a.repo_count);
    else if (sort === "trend") list.sort((a, b) => b.trend_score - a.trend_score);
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [ecosystems, query, sort]);

  const openEcosystem = useCallback(
    (name: string) => {
      trackEcosystemOpen(name, "explorer");
      navigate(`/ecosystem/${encodeURIComponent(name)}`);
    },
    [navigate]
  );

  if (loading) {
    return (
      <div className={styles.page}>
        <Skeleton height={36} width="45%" />
        <div className={styles.subtitle}>
          <Skeleton height={16} width="65%" />
        </div>
        <Skeleton height={40} radius={12} />
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} height={120} radius={16} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="⚠️"
          title={t("repo.error.title")}
          desc={error}
          action={<Button onClick={load}>{t("repo.error.retry")}</Button>}
        />
      </div>
    );
  }

  const risingTopics = trends?.top_rising_topics ?? [];
  const risingEcosystems = trends?.top_rising_ecosystems ?? [];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t("explorer.title")}</h1>
      <p className={styles.subtitle}>{t("explorer.desc")}</p>

      {/* 工具栏：筛选 + 排序 + 视图切换 */}
      <div className={styles.toolbar}>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("explorer.search")}
          className={styles.searchInput}
          aria-label={t("explorer.search")}
        />
        <select
          className={styles.sortSelect}
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort ecosystems"
        >
          <option value="repos">{t("explorer.sort.repos")}</option>
          <option value="trend">{t("explorer.sort.trend")}</option>
          <option value="name">{t("explorer.sort.name")}</option>
        </select>
        <div className={styles.viewToggle} role="tablist">
          <button
            role="tab"
            aria-selected={view === "cards"}
            className={view === "cards" ? styles.viewActive : styles.viewBtn}
            onClick={() => setView("cards")}
          >
            ▦ {t("explorer.view.cards")}
          </button>
          <button
            role="tab"
            aria-selected={view === "map"}
            className={view === "map" ? styles.viewActive : styles.viewBtn}
            onClick={() => setView("map")}
          >
            ◉ {t("explorer.view.map")}
          </button>
        </div>
      </div>

      {/* 生态区：卡片 / 图谱 */}
      {filtered.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t("explorer.noMatch.title")}
          desc={t("explorer.noMatch.desc")}
        />
      ) : view === "cards" ? (
        <div className={styles.grid}>
          {filtered.map((eco, i) => (
            <Card
              key={eco.name}
              hoverable
              className={styles.card}
              style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              onClick={() => openEcosystem(eco.name)}
              role="link"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openEcosystem(eco.name);
                }
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.name}>{eco.name}</span>
                <TrendBadge trend={eco.trend} />
              </div>
              <div className={styles.meta}>
                {eco.repo_count.toLocaleString()} {t("ecoList.repos")} ·{" "}
                {eco.category_count} {t("ecoList.categories")}
              </div>
              <div className={styles.score}>
                <span>{t("ecoDetail.trendScore")}</span>
                <span className={styles.scoreValue}>
                  {eco.trend_score.toFixed(2)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card padded={false} className={styles.mapCard}>
          <EcoMap ecos={filtered} onOpen={openEcosystem} />
          <div className={styles.mapHint}>{t("explorer.map.hint")}</div>
        </Card>
      )}

      {/* 趋势看板 */}
      <div className={styles.trendsSection}>
        <SectionTitle
          right={
            <div className={styles.windowToggle}>
              {(["7d", "30d"] as TrendWindow[]).map((w) => (
                <button
                  key={w}
                  className={trendWindow === w ? styles.viewActive : styles.viewBtn}
                  onClick={() => setTrendWindow(w)}
                >
                  {t(`explorer.window.${w}`)}
                </button>
              ))}
            </div>
          }
        >
          🔥 {t("explorer.trends.title")}
        </SectionTitle>

        {trendsLoading ? (
          <div className={styles.trendGrid}>
            <Skeleton height={280} radius={16} />
            <Skeleton height={280} radius={16} />
          </div>
        ) : trendsError ? (
          <EmptyState icon="📉" title={t("explorer.trends.failed")} />
        ) : (
          <div className={styles.trendGrid}>
            <Card>
              <div className={styles.panelTitle}>{t("explorer.trends.topics")}</div>
              {risingTopics.length === 0 ? (
                <div className={styles.panelEmpty}>{t("explorer.trends.empty")}</div>
              ) : (
                <ol className={styles.trendList}>
                  {risingTopics.slice(0, 10).map((tp, i) => (
                    <li key={tp.topic} className={styles.trendRow}>
                      <span className={styles.rank}>{i + 1}</span>
                      <span className={styles.trendName}>{tp.topic}</span>
                      <span className={styles.newCount}>
                        +{tp.count_7d} {t("explorer.new7d")}
                      </span>
                      <span className={styles.growth}>
                        {tp.growth_rate.toFixed(2)}×
                      </span>
                      <TrendBadge trend={tp.status} showLabel={false} />
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card>
              <div className={styles.panelTitle}>
                {t("explorer.trends.ecosystems")}
              </div>
              {risingEcosystems.length === 0 ? (
                <div className={styles.panelEmpty}>{t("explorer.trends.empty")}</div>
              ) : (
                <ol className={styles.trendList}>
                  {risingEcosystems.slice(0, 10).map((ec, i) => (
                    <li key={ec.ecosystem} className={styles.trendRow}>
                      <span className={styles.rank}>{i + 1}</span>
                      <Link
                        to={`/ecosystem/${encodeURIComponent(ec.ecosystem)}`}
                        className={styles.trendLink}
                        onClick={() => trackEcosystemOpen(ec.ecosystem, "explorer_trends")}
                      >
                        {ec.ecosystem}
                      </Link>
                      <span className={styles.growth}>
                        {ec.growth_rate.toFixed(2)}×
                      </span>
                      <TrendBadge trend={ec.status} showLabel={false} />
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
