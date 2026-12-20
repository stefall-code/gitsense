import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getEcosystem } from "../api";
import type { EcosystemDetail as EcosystemDetailType, StackRepo } from "../types";
import TechStackTree from "../components/TechStackTree";
import TrendBadge from "../components/TrendBadge";
import { Button, Card, Skeleton, EmptyState, SectionTitle } from "../components/ui";
import { useI18n } from "../i18n";
import styles from "./EcosystemDetailPage.module.css";

function RepoItem({ repo, index }: { repo: StackRepo; index: number }) {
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
        <TrendBadge trend={repo.trend} showLabel={false} />
      </span>
    </Link>
  );
}

export default function EcosystemDetailPage() {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [data, setData] = useState<EcosystemDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!name) {
      navigate("/ecosystems");
      return;
    }

    setLoading(true);
    setError("");
    getEcosystem(name)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [name, navigate]);

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.skeletonStack}>
          <Skeleton height={36} width="45%" />
          <Skeleton height={90} radius={16} />
          <Skeleton height={200} radius={16} />
          <Skeleton height={160} radius={16} />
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
          action={
            <Button onClick={() => navigate("/ecosystems")}>{t("ecoDetail.back")}</Button>
          }
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="🌱"
          title={t("ecoList.empty")}
          action={
            <Button onClick={() => navigate("/ecosystems")}>{t("ecoDetail.back")}</Button>
          }
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.back}>
        <Button variant="ghost" size="sm" onClick={() => navigate("/ecosystems")}>
          ← {t("ecoDetail.back")}
        </Button>
      </div>

      {/* Header */}
      <Card className={styles.header}>
        <div className={styles.headRow}>
          <h1 className={styles.title}>{data.name}</h1>
          <TrendBadge trend={data.trend} />
        </div>
        <div className={styles.meta}>
          {data.repo_count.toLocaleString()} {t("ecoList.repos")} ·{" "}
          {data.categories.length} {t("ecoList.categories")}
        </div>
      </Card>

      {/* Stats */}
      <Card className={styles.stats}>
        <div>
          <div className={styles.statLabel}>{t("ecoDetail.trendScore")}</div>
          <div className={styles.statValue}>{data.trend_score.toFixed(2)}</div>
        </div>
        <div>
          <div className={styles.statLabel}>{t("ecoDetail.growthRate")}</div>
          <div className={styles.statValue}>{data.growth_rate.toFixed(2)}x</div>
        </div>
        <div>
          <div className={styles.statLabel}>{t("ecoDetail.categories")}</div>
          <div className={styles.statValue}>{data.categories.length}</div>
        </div>
      </Card>

      {/* Technology Stack */}
      {data.categories.length > 0 && (
        <div className={styles.section}>
          <Card>
            <TechStackTree stack={{ ecosystem: data.name, categories: data.categories }} />
          </Card>
        </div>
      )}

      {/* Top Repos */}
      {data.top_repos.length > 0 && (
        <div className={styles.section}>
          <SectionTitle count={data.top_repos.length}>{t("ecoDetail.topRepos")}</SectionTitle>
          <div className={styles.repoList}>
            {data.top_repos.map((repo, i) => (
              <RepoItem key={repo.full_name} repo={repo} index={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
