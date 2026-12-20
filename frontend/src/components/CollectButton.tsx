// 收藏按钮 — ★/☆ 切换，localStorage 持久化
import type { RepoSummary } from "../types";
import { toggleCollection, useIsCollected } from "../collections";
import { useI18n } from "../i18n";
import styles from "./CollectButton.module.css";

interface CollectButtonProps {
  repo: RepoSummary;
  ecosystem?: string;
  /** 仅图标模式（用于卡片标题行） */
  iconOnly?: boolean;
}

export default function CollectButton({ repo, ecosystem, iconOnly }: CollectButtonProps) {
  const { t } = useI18n();
  const collected = useIsCollected(repo.full_name);
  const label = collected ? t("collect.remove") : t("collect.add");

  const cls = [
    styles.btn,
    iconOnly && styles.iconOnly,
    collected && styles.active,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      className={cls}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleCollection(repo, ecosystem);
      }}
      aria-pressed={collected}
      aria-label={label}
      title={label}
    >
      <span className={styles.star} aria-hidden="true">
        {collected ? "★" : "☆"}
      </span>
      {!iconOnly && <span>{collected ? t("collect.saved") : t("collect.add")}</span>}
    </button>
  );
}
