import { Link } from "react-router-dom";
import type { StackRepo } from "../types";
import { SectionTitle } from "./ui";
import { useI18n } from "../i18n";
import styles from "./TrendPanel.module.css";

interface Props {
  repos: StackRepo[];
  ecosystemName: string;
}

export default function TrendPanel({ repos, ecosystemName }: Props) {
  const { t } = useI18n();
  if (repos.length === 0) return null;

  return (
    <div>
      <SectionTitle>
        🔥 {t("trend.title")} {ecosystemName}
      </SectionTitle>
      <div className={styles.chips}>
        {repos.map((repo, i) => {
          const [owner, name] = repo.full_name.split("/");
          return (
            <Link
              key={repo.full_name}
              to={`/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`}
              className={styles.chip}
              style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
            >
              <span className={styles.chipArrow}>↑</span>
              {name}
              <span className={styles.chipStars}>★{repo.stars.toLocaleString()}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
