import { useState } from "react";
import { Link } from "react-router-dom";
import type { TechStackTree as TechStackTreeType, StackRepo } from "../types";
import { SectionTitle } from "./ui";
import { trendIcon } from "./TrendBadge";
import { useI18n } from "../i18n";
import styles from "./TechStackTree.module.css";

interface Props {
  stack: TechStackTreeType;
}

function trendClass(trend: string): string {
  return trend === "rising"
    ? styles.trendUp
    : trend === "declining"
    ? styles.trendDown
    : styles.trendFlat;
}

function RepoItem({ repo }: { repo: StackRepo }) {
  const [owner, name] = repo.full_name.split("/");
  return (
    <Link
      to={`/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`}
      className={styles.repoItem}
    >
      <span className={styles.repoMain}>
        <span className={styles.repoName}>{repo.full_name}</span>
        {repo.language && <span className={styles.repoLang}>{repo.language}</span>}
      </span>
      <span className={styles.repoMeta}>
        <span className={styles.stars}>★ {repo.stars.toLocaleString()}</span>
        <span className={trendClass(repo.trend)}>{trendIcon(repo.trend)}</span>
      </span>
    </Link>
  );
}

export default function TechStackTree({ stack }: Props) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggle = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div>
      <SectionTitle count={stack.categories.length}>{t("stack.title")}</SectionTitle>

      {stack.categories.map((cat) => {
        const isOpen = expanded[cat.name] ?? true;
        return (
          <div key={cat.name} className={styles.category}>
            <button
              onClick={() => toggle(cat.name)}
              className={styles.catButton}
              aria-expanded={isOpen}
            >
              <span
                className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`}
              >
                ▶
              </span>
              {cat.name}
              <span className={styles.catCount}>({cat.repo_count})</span>
            </button>

            {isOpen && (
              <div className={styles.repoList}>
                {(cat.top_repos ?? []).map((repo) => (
                  <RepoItem key={repo.full_name} repo={repo} />
                ))}
                {(cat.trending ?? []).length > 0 && (
                  <div className={styles.trending}>
                    <span className={styles.trendingLabel}>
                      🔥 {t("stack.trending")}:
                    </span>{" "}
                    {(cat.trending ?? []).map((r) => r.full_name.split("/")[1]).join(", ")}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
