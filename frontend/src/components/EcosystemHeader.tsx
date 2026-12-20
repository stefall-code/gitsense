import type { EcosystemInfo } from "../types";
import { useNavigate } from "react-router-dom";
import { trackEcosystemOpen } from "../analytics";
import { Card } from "./ui";
import TrendBadge from "./TrendBadge";
import { useI18n } from "../i18n";
import styles from "./EcosystemHeader.module.css";

interface Props {
  ecosystem: EcosystemInfo;
  fromRepo?: string;
}

export default function EcosystemHeader({ ecosystem, fromRepo }: Props) {
  const navigate = useNavigate();
  const { t } = useI18n();

  const handleClick = () => {
    trackEcosystemOpen(ecosystem.name, fromRepo || "");
    navigate(`/ecosystem/${encodeURIComponent(ecosystem.name)}`);
  };

  return (
    <Card
      hoverable
      className={styles.header}
      onClick={handleClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      <div className={styles.row}>
        <span className={styles.icon}>🏗️</span>
        <span className={styles.name}>{ecosystem.name}</span>
        <TrendBadge trend={ecosystem.trend} />
        <span className={styles.viewAll}>{t("ecoHeader.viewAll")}</span>
      </div>
      <div className={styles.meta}>
        {t("ecoHeader.subcategory")}: <strong>{ecosystem.subcategory}</strong> ·{" "}
        {ecosystem.repo_count} {t("ecoHeader.repos")}
      </div>
    </Card>
  );
}
