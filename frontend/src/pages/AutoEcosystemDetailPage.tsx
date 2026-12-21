import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getAutoEcosystem } from "../api";
import type { AutoEcosystemDetail, AutoEcoRepo } from "../types";
import { Button, Card, Skeleton, EmptyState, SectionTitle } from "../components/ui";
import { useI18n } from "../i18n";
import styles from "./AutoEcosystemDetailPage.module.css";

function RepoItem({ repo, index }: { repo: AutoEcoRepo; index: number }) {
  const [owner, name] = repo.full_name.split("/");
  return (
    <Link
      to={`/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`}
      className={styles.repoItem}
      style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
    >
      <span className={styles.repoMain}>
        <span className={styles.repoName}>{repo.full_name}</span>
        {repo.description && <span className={styles.repoDesc}>{repo.description}</span>}
      </span>
      <span className={styles.repoMeta}>
        {repo.language && <span className={styles.repoLang}>{repo.language}</span>}
        <span className={styles.stars}>★ {repo.stars.toLocaleString()}</span>
      </span>
    </Link>
  );
}

export default function AutoEcosystemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [data, setData] = useState<AutoEcosystemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const numId = Number(id);
    if (!id || !Number.isInteger(numId)) {
      navigate("/ecosystems/auto");
      return;
    }

    setLoading(true);
    setError("");
    getAutoEcosystem(numId)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.skeletonStack}>
          <Skeleton height={36} width="45%" />
          <Skeleton height={90} radius={16} />
          <Skeleton height={200} radius={16} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="⚠️"
          title={t("repo.error.title")}
          desc={error || t("autoEco.empty")}
          action={
            <Button onClick={() => navigate("/ecosystems/auto")}>{t("autoEco.back")}</Button>
          }
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.back}>
        <Button variant="ghost" size="sm" onClick={() => navigate("/ecosystems/auto")}>
          ← {t("autoEco.back")}
        </Button>
      </div>

      {/* Header */}
      <Card className={styles.header}>
        <div className={styles.headRow}>
          <h1 className={styles.title}>{data.name}</h1>
          {data.is_emerging && (
            <span className={styles.emergingBadge}>{t("autoEco.emerging")}</span>
          )}
        </div>
        <div className={styles.meta}>
          {data.repo_count.toLocaleString()} {t("ecoList.repos")} · {data.topic_count}{" "}
          {t("autoEco.topics")}
          {data.rule_mapping && (
            <>
              {" · "}
              <Link
                className={styles.ruleLink}
                to={`/ecosystem/${encodeURIComponent(data.rule_mapping)}`}
              >
                {data.rule_mapping} →
              </Link>
            </>
          )}
        </div>
        {data.top_topics.length > 0 && (
          <div className={styles.topics}>
            {data.top_topics.map((topic) => (
              <span key={topic} className={styles.topicChip}>
                {topic}
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Stats */}
      <Card className={styles.stats}>
        <div>
          <div className={styles.statLabel}>{t("ecoDetail.trendScore")}</div>
          <div className={styles.statValue}>{data.trend_score.toFixed(2)}</div>
        </div>
        <div>
          <div className={styles.statLabel}>{t("ecoList.repos")}</div>
          <div className={styles.statValue}>{data.repo_count.toLocaleString()}</div>
        </div>
        <div>
          <div className={styles.statLabel}>{t("autoEco.topics")}</div>
          <div className={styles.statValue}>{data.topic_count}</div>
        </div>
      </Card>

      {/* Sub-Ecosystems */}
      {data.children.length > 0 && (
        <div className={styles.section}>
          <SectionTitle count={data.children.length}>{t("autoEco.children")}</SectionTitle>
          <div className={styles.childGrid}>
            {data.children.map((child) => (
              <Card
                key={child.id}
                hoverable
                className={styles.childCard}
                onClick={() => navigate(`/ecosystem/auto/${child.id}`)}
                role="link"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/ecosystem/auto/${child.id}`);
                  }
                }}
              >
                <div className={styles.childName}>{child.name}</div>
                <div className={styles.childMeta}>
                  {child.repo_count.toLocaleString()} {t("ecoList.repos")}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Top Repos */}
      {data.repos.length > 0 && (
        <div className={styles.section}>
          <SectionTitle count={data.repos.length}>{t("ecoDetail.topRepos")}</SectionTitle>
          <div className={styles.repoList}>
            {data.repos.map((repo, i) => (
              <RepoItem key={repo.full_name} repo={repo} index={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}