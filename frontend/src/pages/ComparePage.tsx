// 仓库对比页 — /compare?repos=a/b,c/d，最多 4 个仓库并排对比
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getDiscovery, parseRepoInput } from "../api";
import type { DiscoveryResponse } from "../types";
import TrendBadge from "../components/TrendBadge";
import { Button, Card, Badge, Input, EmptyState, Spinner, Skeleton } from "../components/ui";
import { useI18n } from "../i18n";
import styles from "./ComparePage.module.css";

const MAX_REPOS = 4;

type Entry =
  | { state: "loading" }
  | { state: "ok"; data: DiscoveryResponse }
  | { state: "indexing" }
  | { state: "error"; message: string };

// 解析 URL 中的 repos 参数：去重、限量、归一化
function parseReposParam(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const parsed = parseRepoInput(part);
    if (!parsed) continue;
    const name = `${parsed.owner}/${parsed.repo}`;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= MAX_REPOS) break;
  }
  return out;
}

function profilePath(fullName: string): string {
  const [owner, name] = fullName.split("/");
  return `/r/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

export default function ComparePage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const repos = parseReposParam(searchParams.get("repos"));
  const reposKey = repos.join(",");

  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [input, setInput] = useState("");
  const [inputErr, setInputErr] = useState("");
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const loadRepo = (name: string) => {
    const [owner, repo] = name.split("/");
    setEntries((prev) => ({ ...prev, [name]: { state: "loading" } }));
    getDiscovery(owner, repo, { limit: 1 })
      .then((data) => {
        setEntries((prev) => ({
          ...prev,
          [name]: data.status === "indexing" ? { state: "indexing" } : { state: "ok", data },
        }));
      })
      .catch((err: Error) => {
        setEntries((prev) => ({ ...prev, [name]: { state: "error", message: err.message } }));
      });
  };

  // 只拉取尚未加载的仓库，已加载结果作为缓存复用
  useEffect(() => {
    const list = reposKey ? reposKey.split(",") : [];
    for (const name of list) {
      if (!entriesRef.current[name]) loadRepo(name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reposKey]);

  const setRepos = (list: string[]) => {
    setSearchParams(list.length ? { repos: list.join(",") } : {});
  };

  const handleAdd = () => {
    const parsed = parseRepoInput(input);
    if (!parsed) {
      setInputErr(t("compare.invalid"));
      return;
    }
    const name = `${parsed.owner}/${parsed.repo}`;
    if (repos.some((r) => r.toLowerCase() === name.toLowerCase())) {
      setInputErr(t("compare.duplicate"));
      return;
    }
    if (repos.length >= MAX_REPOS) {
      setInputErr(t("compare.limit"));
      return;
    }
    setInputErr("");
    setInput("");
    setRepos([...repos, name]);
  };

  const removeRepo = (name: string) => {
    setRepos(repos.filter((r) => r !== name));
  };

  const okEntries = repos
    .map((name) => ({ name, entry: entries[name] }))
    .filter((x): x is { name: string; entry: Extract<Entry, { state: "ok" }> } => x.entry?.state === "ok");
  const maxStars = Math.max(0, ...okEntries.map((x) => x.entry.data.repo?.stars ?? 0));

  const cell = (name: string, render: (data: DiscoveryResponse) => ReactNode) => {
    const entry = entries[name];
    if (entry?.state === "ok") return render(entry.data);
    return <span className={styles.dash}>—</span>;
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t("compare.title")}</h1>
        <p className={styles.subtitle}>{t("compare.desc")}</p>
      </div>

      {/* 添加仓库 */}
      <div className={styles.addRow}>
        <Input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (inputErr) setInputErr("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
          placeholder={t("compare.addPlaceholder")}
          aria-label={t("compare.addPlaceholder")}
          className={styles.addInput}
        />
        <Button onClick={handleAdd} disabled={repos.length >= MAX_REPOS}>
          {t("compare.add")}
        </Button>
      </div>
      {inputErr && <p className={styles.inputErr}>{inputErr}</p>}

      {/* 当前对比仓库 chips */}
      {repos.length > 0 && (
        <div className={styles.chips}>
          {repos.map((name) => (
            <span key={name} className={styles.chip}>
              {name}
              <button
                className={styles.chipRemove}
                onClick={() => removeRepo(name)}
                aria-label={`${t("compare.remove")} ${name}`}
                title={t("compare.remove")}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {repos.length === 0 ? (
        <EmptyState
          icon="⇄"
          title={t("compare.empty.title")}
          desc={t("compare.empty.desc")}
          action={<Button onClick={() => navigate("/")}>{t("compare.empty.action")}</Button>}
        />
      ) : (
        <>
          <Card padded={false} className={styles.tableCard}>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.labelCol} scope="col" />
                    {repos.map((name) => {
                      const entry = entries[name];
                      return (
                        <th key={name} scope="col" className={styles.repoCol}>
                          <div className={styles.colHead}>
                            <div className={styles.colTitleRow}>
                              <Link to={profilePath(name)} className={styles.colTitle}>
                                {name}
                              </Link>
                              <a
                                href={`https://github.com/${name}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.extLink}
                                aria-label="Open on GitHub"
                              >
                                ↗
                              </a>
                            </div>
                            {entry?.state === "loading" && (
                              <div className={styles.colStatus}>
                                <Spinner size={14} />
                              </div>
                            )}
                            {entry?.state === "indexing" && (
                              <div className={styles.colStatus}>
                                <span className={styles.statusText}>{t("compare.indexing")}</span>
                                <button className={styles.retryBtn} onClick={() => loadRepo(name)}>
                                  {t("compare.retry")}
                                </button>
                              </div>
                            )}
                            {entry?.state === "error" && (
                              <div className={styles.colStatus}>
                                <span className={styles.statusErr}>
                                  {entry.message.includes("not indexed") || entry.message.includes("no embedding")
                                    ? t("compare.notIndexed")
                                    : t("compare.failed")}
                                </span>
                                <button className={styles.retryBtn} onClick={() => loadRepo(name)}>
                                  {t("compare.retry")}
                                </button>
                              </div>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.stars")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) => {
                          const stars = data.repo?.stars ?? 0;
                          const isBest = okEntries.length >= 2 && stars > 0 && stars === maxStars;
                          return isBest ? (
                            <Badge tone="success" title={t("compare.best")}>
                              ★ {stars.toLocaleString()}
                            </Badge>
                          ) : (
                            <span className={styles.stars}>★ {stars.toLocaleString()}</span>
                          );
                        })}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.language")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          data.repo?.language ? (
                            <Badge tone="neutral">{data.repo.language}</Badge>
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.ecosystem")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          data.ecosystem?.name ? (
                            <Link
                              to={`/ecosystem/${encodeURIComponent(data.ecosystem.name)}`}
                              className={styles.ecoLink}
                            >
                              {data.ecosystem.name}
                            </Link>
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.subcategory")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          data.ecosystem?.subcategory ? (
                            <span>{data.ecosystem.subcategory}</span>
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.trend")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          data.ecosystem?.trend ? (
                            <TrendBadge trend={data.ecosystem.trend} />
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.topics")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          (data.repo?.topics ?? []).length > 0 ? (
                            <div className={styles.topicList}>
                              {(data.repo.topics ?? []).slice(0, 6).map((topic) => (
                                <Badge key={topic} tone="accent">{topic}</Badge>
                              ))}
                            </div>
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={styles.rowLabel}>{t("compare.description")}</th>
                    {repos.map((name) => (
                      <td key={name}>
                        {cell(name, (data) =>
                          data.repo?.description ? (
                            <p className={styles.desc}>{data.repo.description}</p>
                          ) : (
                            <span className={styles.dash}>—</span>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          {repos.length < 2 && (
            <p className={styles.hint}>{t("compare.needMore")}</p>
          )}
          {repos.some((name) => entries[name]?.state === "loading") && (
            <div className={styles.loadingBar}>
              <Skeleton height={12} width="40%" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
