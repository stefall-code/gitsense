import { useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { EmptyState, Spinner } from "../components/ui";
import { useI18n } from "../i18n";

// 旧版 /result?owner=&repo= 兼容入口 — 重定向到 /r/:owner/:repo
export default function ResultPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const owner = searchParams.get("owner") || "";
  const repo = searchParams.get("repo") || "";

  useEffect(() => {
    if (owner && repo) {
      navigate(`/r/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { replace: true });
    } else {
      navigate("/", { replace: true });
    }
  }, [owner, repo, navigate]);

  return <EmptyState icon={<Spinner size={28} />} title={t("result.redirecting")} />;
}
