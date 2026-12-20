import { Link } from "react-router-dom";
import type { SimilarRepository, RecommendationFeatures } from "../types";
import { trackRecommendationClick } from "../analytics";
import { useI18n } from "../i18n";
import { Card, Badge } from "./ui";
import CollectButton from "./CollectButton";
import styles from "./RepoCard.module.css";

interface RepoCardProps {
  item: SimilarRepository;
  rank: number;
  fromRepo?: string;
}

function scoreTone(score: number): string {
  if (score >= 0.8) return styles.scoreHigh;
  if (score >= 0.6) return styles.scoreMid;
  if (score >= 0.4) return styles.scoreLow;
  return styles.scoreBase;
}

const FEATURE_DEFS: { key: keyof RecommendationFeatures; label: string }[] = [
  { key: "embedding_score", label: "emb" },
  { key: "graph_score", label: "graph" },
  { key: "trend_score", label: "trend" },
  { key: "topic_score", label: "topic" },
  { key: "popularity_score", label: "pop" },
];

export default function RepoCard({ item, rank, fromRepo }: RepoCardProps) {
  const repo = item.repository;
  const { t, tr } = useI18n();

  const handleClick = () => {
    trackRecommendationClick(repo.full_name, fromRepo || "", rank);
  };

  const profilePath = `/r/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}`;
  const githubUrl = `https://github.com/${repo.full_name}`;

  return (
    <Card
      hoverable
      className={styles.repoCard}
      style={{ animationDelay: `${Math.min(rank - 1, 8) * 60}ms` }}
    >
      <div className={styles.head}>
        <div className={styles.headMain}>
          <div className={styles.titleRow}>
            <span className={styles.rank}>#{rank}</span>
            <Link to={profilePath} onClick={handleClick} className={styles.titleLink}>
              {repo.full_name}
            </Link>
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClick}
              className={styles.extLink}
              aria-label="Open on GitHub"
            >
              ↗
            </a>
            <CollectButton repo={repo} ecosystem={item.ecosystem} iconOnly />
          </div>
          <p className={styles.desc}>{repo.description || t("repo.noDescription")}</p>
          <div className={styles.metaRow}>
            {repo.stars > 0 && (
              <span className={styles.stars}>★ {repo.stars.toLocaleString()}</span>
            )}
            {repo.language && <Badge tone="neutral">{repo.language}</Badge>}
            {item.ecosystem && <Badge tone="accent">{item.ecosystem}</Badge>}
          </div>
        </div>
        <div className={`${styles.score} ${scoreTone(item.score)}`}>
          {item.score.toFixed(2)}
        </div>
      </div>

      {item.reasons && item.reasons.length > 0 && (
        <ul className={styles.reasons}>
          {item.reasons.map((reason, i) => (
            <li key={i}>{tr(reason)}</li>
          ))}
        </ul>
      )}

      {repo.topics && repo.topics.length > 0 && (
        <div className={styles.topics}>
          {repo.topics.slice(0, 6).map((topic) => (
            <Badge key={topic} tone="accent">
              {topic}
            </Badge>
          ))}
        </div>
      )}

      {item.features && (
        <div className={styles.features}>
          {FEATURE_DEFS.filter((f) => item.features[f.key] > 0).map((f) => (
            <span key={f.key} className={styles.feature}>
              {f.label}
              <span className={styles.featureBar}>
                <span
                  className={styles.featureFill}
                  style={{ width: `${Math.min(item.features[f.key], 1) * 100}%` }}
                />
              </span>
              {item.features[f.key].toFixed(2)}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
