// 收藏页 — 阶段 4 完整实现（当前为占位）
import { useI18n } from "../i18n";
import { EmptyState } from "../components/ui";

export default function CollectionsPage() {
  const { t } = useI18n();
  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: "40px 20px" }}>
      <EmptyState icon="⭐" title={t("coming.title")} desc={t("coming.desc")} />
    </div>
  );
}
