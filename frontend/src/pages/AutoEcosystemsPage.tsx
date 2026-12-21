import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAutoEcosystems } from "../api";
import type { AutoEcosystemSummary } from "../types";
import { Button, Card, Skeleton, EmptyState } from "../components/ui";
import { useI18n } from "../i18n";
import styles from "./AutoEcosystemsPage.module.css";

export default function AutoEcosystemsPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [ecosystems, setEcosystems] = useState<AutoEcosystemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emergingOnly, setEmergingOnly] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAutoEcosystems()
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
            <Skeleton key={i} height={140} radius={16} />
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
        <EmptyState icon="🌱" title={t("autoEco.empty")} />
      </div>
    );
  }

  const visible = emergingOnly ? ecosystems.filter((e) => e.is_emerging) : ecosystems;
  const emergingCount = ecosystems.filter((e) => e.is_emerging).length;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t("autoEco.title")}</h1>
      <p className={styles.subtitle}>{t("autoEco.desc")}</p>

      <div className={styles.filters}>
        <Button
          variant={emergingOnly ? "ghost" : "primary"}
          size="sm"
          onClick={() => setEmergingOnly(false)}
        >
          {t("autoEco.all")} ({ecosystems.length})
        </Button>
        <Button
          variant={emergingOnly ? "primary" : "ghost"}
          size="sm"
          onClick={() => setEmergingOnly(true)}
        >
          {t("autoEco.emerging")} ({emergingCount})
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="🌱" title={t("autoEco.empty")} />
      ) : (
        <div className={styles.grid}>
          {visible.map((eco, i) => (
            <Card
              key={eco.id}
              hoverable
              className={styles.card}
              style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              onClick={() => navigate(`/ecosystem/auto/${eco.id}`)}
              role="link"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate(`/ecosystem/auto/${eco.id}`);
                }
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.name}>{eco.name}</span>
                {eco.is_emerging && (
                  <span className={styles.emergingBadge}>{t("autoEco.emerging")}</span>
                )}
              </div>
              <div className={styles.meta}>
                {eco.repo_count.toLocaleString()} {t("ecoList.repos")} · {eco.topic_count}{" "}
                {t("autoEco.topics")}
              </div>
              {eco.top_topics.length > 0 && (
                <div className={styles.topics}>
                  {eco.top_topics.slice(0, 4).map((topic) => (
                    <span key={topic} className={styles.topicChip}>
                      {topic}
                    </span>
                  ))}
                </div>
              )}
              <div className={styles.score}>
                <span>{t("ecoDetail.trendScore")}</span>
                <span className={styles.scoreValue}>{eco.trend_score.toFixed(2)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}