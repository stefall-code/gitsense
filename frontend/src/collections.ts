// 收藏存储 — localStorage 持久化 + 跨组件/跨标签页同步（G82：不做账号系统）
import { useSyncExternalStore } from "react";
import type { RepoSummary } from "./types";

export interface CollectedRepo extends RepoSummary {
  ecosystem?: string;
  added_at: number;
}

const KEY = "gitsense-collections";
const EVENT = "gitsense-collections-change";

let cache: CollectedRepo[] | null = null;

function read(): CollectedRepo[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CollectedRepo[]) : [];
    cache = Array.isArray(parsed) ? parsed : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: CollectedRepo[]) {
  cache = items;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // 存储不可用时仅保留内存态
  }
  window.dispatchEvent(new Event(EVENT));
}

/** 切换收藏状态，返回切换后是否已收藏 */
export function toggleCollection(repo: RepoSummary, ecosystem?: string): boolean {
  const items = read();
  const existing = items.some((i) => i.full_name === repo.full_name);
  if (existing) {
    write(items.filter((i) => i.full_name !== repo.full_name));
    return false;
  }
  write([{ ...repo, ecosystem, added_at: Date.now() }, ...items]);
  return true;
}

export function removeCollection(fullName: string) {
  write(read().filter((i) => i.full_name !== fullName));
}

export function clearCollections() {
  write([]);
}

function subscribe(callback: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null; // 其他标签页修改后失效缓存
      callback();
    }
  };
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCollections(): CollectedRepo[] {
  return useSyncExternalStore(subscribe, read);
}

export function useIsCollected(fullName: string): boolean {
  return useCollections().some((i) => i.full_name === fullName);
}
