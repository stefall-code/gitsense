import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getDiscovery } from "../api";
import type { DiscoveryResponse } from "../types";
import RepoCard from "../components/RepoCard";
import EcosystemHeader from "../components/EcosystemHeader";
import TechStackTree from "../components/TechStackTree";
import TrendPanel from "../components/TrendPanel";
import CollectButton from "../components/CollectButton";
import { Button, Card, Badge, Skeleton, EmptyState, SectionTitle, Spinner } from "../components/ui";
import { trackShare } from "../analytics";
import { useI18n } from "../i18n";
import styles from "./RepoProfilePage.module.css";

export default function RepoProfilePage() {
  const { owner, repo } = useParams<{ owner: string; repo: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [data, setData] = useState<DiscoveryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shareMsg, setShareMsg] = useState("");
  const [pollCount, setPollCount] = useState(0);

  useEffect(() => {
    setPollCount(0);
  }, [owner, repo]);

  useEffect(() => {
    if (!owner || !repo) {
      navigate("/");
      return;
    }

    if (pollCount === 0) setLoading(true);
    setError("");

    let timer: number | undefined;
    getDiscovery(owner, repo, { limit: 10 })
      .then((res) => {
        setData(res);
        if (res.status === "indexing" && pollCount < 12) {
          timer = window.setTimeout(() => setPollCount((c) => c + 1), 5000);
        }
      })
      .catch((err) => {
        if (err.message.includes("not found") || err.message.includes("404")) {
          setError("NOT_FOUND");
        } else if (err.message.includes("not indexed") || err.message.includes("no embedding")) {
          setError("NOT_INDEXED");
        } else {
          setError(err.message);
        }
      })
      .finally(() => setLoading(false));

    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [owner, repo, navigate, pollCount]);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setShareMsg(t("repo.share.copied"));
      trackShare(`${owner}/${repo}`);
      setTimeout(() => setShareMsg(""), 2000);
    } catch {
      setShareMsg(t("repo.share.failed"));
    }
  };

  const openGithub = () => {
    window.open(`https://github.com/${owner}/${repo}`, "_blank", "noopener");
  };

  const trendingRepos = (data?.stack?.categories ?? []).flatMap((c) => c.trending ?? []);

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.skeletonStack}>
          <Skeleton height={40} width="55%" />
          <Skeleton height={16} width="80%" />
          <Skeleton height={90} radius={16} />
          <Skeleton height={140} radius={16} />
          <Skeleton height={140} radius={16} />
          <Skeleton height={140} radius={16} />
        </div>
      </div>
    );
  }

  if (data?.status === "indexing") {
    const timedOut = pollCount >= 12;
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon={timedOut ? "⏳" : <Spinner size={36} />}
          title={timedOut ? t("repo.indexing.timeout") : t("repo.indexing.title")}
          desc={`${owner}/${repo} ${t("repo.indexing.desc")}`}
          action={
            <div className={styles.stateActions}>
              {timedOut && <Button onClick={() => setPollCount(0)}>{t("repo.indexing.refresh")}</Button>}
              <Button variant="secondary" onClick={openGithub}>
                {t("repo.viewGithub")}
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (error === "NOT_FOUND") {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="🔍"
          title={t("repo.notFound.title")}
          desc={`${owner}/${repo} ${t("repo.notFound.desc")}`}
          action={<Button onClick={() => navigate("/")}>{t("repo.notFound.button")}</Button>}
        />
      </div>
    );
  }

  if (error === "NOT_INDEXED") {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="📋"
          title={t("repo.notIndexed.title")}
          desc={`${owner}/${repo} ${t("repo.notIndexed.desc")}`}
          action={
            <div className={styles.stateActions}>
              <Button onClick={() => navigate("/")}>{t("repo.notIndexed.explore")}</Button>
              <Button variant="secondary" onClick={openGithub}>
                {t("repo.viewGithub")}
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.statePage}>
        <EmptyState
          icon="⚠️"
          title={t("repo.error.title")}
          desc={t("repo.error.desc")}
          action={<Button onClick={() => window.location.reload()}>{t("repo.error.retry")}</Button>}
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.nav}>
        <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
          ← {t("repo.newSearch")}
        </Button>
        <div className={styles.navActions}>
          {data?.repo && (
            <CollectButton repo={data.repo} ecosystem={data.ecosystem?.name || undefined} />
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/compare?repos=${owner}/${repo}`)}
          >
            ⇄ {t("compare.button")}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleShare}>
            {shareMsg || `🔗 ${t("repo.share")}`}
          </Button>
        </div>
      </div>

      {/* Repo Header */}
      <Card className={styles.header}>
        <h1 className={styles.title}>
          <a
            href={`https://github.com/${owner}/${repo}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.titleLink}
          >
            {owner}/{repo}
          </a>
          <span className={styles.extIcon}>↗</span>
        </h1>
        {data?.repo.description && <p className={styles.desc}>{data.repo.description}</p>}
        <div className={styles.meta}>
          {(data?.repo?.stars ?? 0) > 0 && (
            <span className={styles.metaItem}>★ {data!.repo.stars.toLocaleString()}</span>
          )}
          {data?.repo.language && <Badge tone="neutral">{data.repo.language}</Badge>}
          {(data?.repo.topics ?? []).slice(0, 6).map((topic) => (
            <Badge key={topic} tone="accent">
              {topic}
            </Badge>
          ))}
        </div>
      </Card>

      {/* Ecosystem Header */}
      {data?.ecosystem && data.ecosystem.name ? (
        <EcosystemHeader ecosystem={data.ecosystem} fromRepo={`${owner}/${repo}`} />
      ) : (
        data && <div className={styles.noEco}>{t("repo.noEcosystem")}</div>
      )}

      {/* Recommendations */}
      <div className={styles.section}>
        <SectionTitle count={data?.recommendations?.length ?? 0}>
          {t("repo.similarTitle")}
        </SectionTitle>

        {(data?.recommendations ?? []).length === 0 ? (
          <EmptyState icon="🔎" title={t("repo.noSimilar")} desc={t("repo.noSimilar.hint")} />
        ) : (
          <div className={styles.recList}>
            {(data?.recommendations ?? []).map((item, i) => (
              <RepoCard
                key={item.repository.full_name}
                item={item}
                rank={i + 1}
                fromRepo={`${owner}/${repo}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Tech Stack Tree */}
      {(data?.stack?.categories ?? []).length > 0 && (
        <div className={styles.section}>
          <Card>
            <TechStackTree stack={data!.stack} />
          </Card>
        </div>
      )}

      {/* Trend Panel */}
      {trendingRepos.length > 0 && data?.ecosystem && (
        <div className={styles.section}>
          <TrendPanel repos={trendingRepos} ecosystemName={data.ecosystem.name} />
        </div>
      )}
    </div>
  );
}
