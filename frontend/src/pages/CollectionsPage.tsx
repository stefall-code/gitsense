// 收藏页 — localStorage 收藏列表，可移除/清空
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import { useCollections, removeCollection, clearCollections } from "../collections";
import { useI18n } from "../i18n";
import { Button, Card, Badge, EmptyState, SectionTitle } from "../components/ui";
import styles from "./CollectionsPage.module.css";

function profilePath(fullName: string): string {
  const [owner, name] = fullName.split("/");
  return `/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

export default function CollectionsPage() {
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const items = useCollections();

  const handleClear = () => {
    if (window.confirm(t("collect.clear.confirm"))) {
      clearCollections();
    }
  };

  if (items.length === 0) {
    return (
      <div className={styles.page}>
        <EmptyState
          icon="⭐"
          title={t("collect.empty.title")}
          desc={t("collect.empty.desc")}
          action={<Button onClick={() => navigate("/")}>{t("collect.empty.action")}</Button>}
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <SectionTitle
          count={items.length}
          right={
            <div className={styles.headerActions}>
              {items.length >= 2 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/compare?repos=${items.slice(0, 4).map((i) => i.full_name).join(",")}`
                    )
                  }
                >
                  ⇄ {t("compare.button")}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={handleClear}>
                {t("collect.clear")}
              </Button>
            </div>
          }
        >
          {t("collect.title")}
        </SectionTitle>
      </div>
      <p className={styles.subtitle}>{t("collect.desc")}</p>

      <div className={styles.list}>
        {items.map((item, i) => (
          <Card
            key={item.full_name}
            hoverable
            className={styles.item}
            style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
          >
            <div className={styles.itemHead}>
              <div className={styles.itemMain}>
                <div className={styles.titleRow}>
                  <Link to={profilePath(item.full_name)} className={styles.titleLink}>
                    {item.full_name}
                  </Link>
                  <a
                    href={`https://github.com/${item.full_name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.extLink}
                    aria-label="Open on GitHub"
                  >
                    ↗
                  </a>
                </div>
                {item.description && <p className={styles.desc}>{item.description}</p>}
                <div className={styles.metaRow}>
                  {item.stars > 0 && (
                    <span className={styles.stars}>★ {item.stars.toLocaleString()}</span>
                  )}
                  {item.language && <Badge tone="neutral">{item.language}</Badge>}
                  {item.ecosystem && <Badge tone="accent">{item.ecosystem}</Badge>}
                  {(item.topics ?? []).slice(0, 4).map((topic) => (
                    <Badge key={topic} tone="neutral">
                      {topic}
                    </Badge>
                  ))}
                  <span className={styles.addedAt}>
                    {t("collect.addedAt")}{" "}
                    {new Date(item.added_at).toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US")}
                  </span>
                </div>
              </div>
              <button
                className={styles.removeBtn}
                onClick={() => removeCollection(item.full_name)}
                aria-label={t("collect.remove")}
                title={t("collect.remove")}
              >
                ×
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
