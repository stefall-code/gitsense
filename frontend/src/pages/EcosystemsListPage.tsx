import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getEcosystems } from "../api";
import type { EcosystemSummary } from "../types";
import { Button, Card, Skeleton, EmptyState } from "../components/ui";
import TrendBadge from "../components/TrendBadge";
import { useI18n } from "../i18n";
import styles from "./EcosystemsListPage.module.css";

export default function EcosystemsListPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [ecosystems, setEcosystems] = useState<EcosystemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  if (loading) {
    return (
      <div className={styles.page}>
        <Skeleton height={32} width="40%" />
        <div className={styles.subtitle}>
          <Skeleton height={16} width="60%" />
        </div>
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 6 }).map((_, i) => (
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

  if (ecosystems.length === 0) {
    return (
      <div className={styles.statePage}>
        <EmptyState icon="🌱" title={t("ecoList.empty")} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t("ecoList.title")}</h1>
      <p className={styles.subtitle}>
        {ecosystems.length} {t("nav.ecosystems")}
      </p>

      <div className={styles.grid}>
        {ecosystems.map((eco, i) => (
          <Card
            key={eco.name}
            hoverable
            className={styles.card}
            style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
            onClick={() => navigate(`/ecosystem/${encodeURIComponent(eco.name)}`)}
            role="link"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate(`/ecosystem/${encodeURIComponent(eco.name)}`);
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
              <span className={styles.scoreValue}>{eco.trend_score.toFixed(2)}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
