import { Badge } from "./ui";
import { useI18n } from "../i18n";

// 趋势方向图标（rising/declining/stable）
export function trendIcon(trend: string): string {
  return trend === "rising" ? "↑" : trend === "declining" ? "↓" : "→";
}

// 统一的趋势徽标：颜色与文案跟随主题和语言
export default function TrendBadge({
  trend,
  showLabel = true,
}: {
  trend: string;
  showLabel?: boolean;
}) {
  const { t } = useI18n();
  const tone =
    trend === "rising" ? "success" : trend === "declining" ? "danger" : "neutral";
  const label =
    trend === "rising"
      ? t("trend.rising")
      : trend === "declining"
      ? t("trend.declining")
      : t("trend.stable");
  return (
    <Badge tone={tone}>
      {trendIcon(trend)}
      {showLabel ? ` ${label}` : ""}
    </Badge>
  );
}
