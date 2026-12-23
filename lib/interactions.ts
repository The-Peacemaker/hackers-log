import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

export const REACTION_TYPES = ['fire', 'interesting', 'insightful', 'accurate'] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export interface ReactionCounts {
  fire: number;
  interesting: number;
  insightful: number;
  accurate: number;
}

export interface CommentEntry {
  id: string;
  slug: string;
  name: string;
  body: string;
  createdAt: string;
  parentId: string | null;
}

interface StoreShape {
  reactions: Record<string, ReactionCounts>;
  comments: Record<string, CommentEntry[]>;
  views: Record<string, number>;
}

function emptyStore(): StoreShape {
  return { reactions: {}, comments: {}, views: {} };
}

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'interactions.json');
const REDIS_KEY = 'benedicts-notebook:interactions:v1';

const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const useUpstash = Boolean(upstashUrl && upstashToken);

function emptyCounts(): ReactionCounts {
  return { fire: 0, interesting: 0, insightful: 0, accurate: 0 };
}

function normalizeStore(raw: unknown): StoreShape {
  const store: StoreShape = emptyStore();
  if (!raw || typeof raw !== 'object') return store;
  const data = raw as Partial<StoreShape>;

  if (data.views && typeof data.views === 'object') {
    for (const [slug, value] of Object.entries(data.views)) {
      const count = Number(value);
      if (Number.isFinite(count) && count > 0) {
        store.views[slug] = Math.min(999_999_999, Math.floor(count));
      }
    }
  }

  if (data.reactions && typeof data.reactions === 'object') {
    for (const [slug, counts] of Object.entries(data.reactions)) {
      const c = (counts || {}) as Partial<ReactionCounts>;
      store.reactions[slug] = {
        fire: Math.max(0, Number(c.fire) || 0),
        interesting: Math.max(0, Number(c.interesting) || 0),
        insightful: Math.max(0, Number(c.insightful) || 0),
        accurate: Math.max(0, Number(c.accurate) || 0),
      };
    }
  }

  if (data.comments && typeof data.comments === 'object') {
    for (const [slug, list] of Object.entries(data.comments)) {
      if (!Array.isArray(list)) continue;
      store.comments[slug] = list
        .filter((c): c is CommentEntry => Boolean(c && typeof c === 'object' && typeof (c as CommentEntry).body === 'string'))
        .map(c => ({
          id: String(c.id || randomUUID()),
          slug,
          name: String(c.name || 'Anonymous'),
          body: String(c.body),
          createdAt: String(c.createdAt || new Date().toISOString()),
          parentId: c.parentId ? String(c.parentId) : null,
        }));
    }
  }

  return store;
}

async function readUpstash(): Promise<StoreShape> {
  try {
    const res = await fetch(`${upstashUrl}/get/${encodeURIComponent(REDIS_KEY)}`, {
      headers: { Authorization: `Bearer ${upstashToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return emptyStore();
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return emptyStore();
    return normalizeStore(JSON.parse(json.result));
  } catch {
    return emptyStore();
  }
}

async function writeUpstash(store: StoreShape): Promise<void> {
  const res = await fetch(`${upstashUrl}/set/${encodeURIComponent(REDIS_KEY)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${upstashToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(JSON.stringify(store)),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to persist interactions to Upstash');
}

async function readFileStore(): Promise<StoreShape> {
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

async function writeFileStore(store: StoreShape): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = `${STORE_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(temp, STORE_FILE);
}

// Serialize mutations within this process so concurrent requests cannot clobber each other.
let queue: Promise<unknown> = Promise.resolve();

function withLock<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function loadStore(): Promise<StoreShape> {
  return useUpstash ? readUpstash() : readFileStore();
}

async function saveStore(store: StoreShape): Promise<void> {
  if (useUpstash) {
    await writeUpstash(store);
  } else {
    await writeFileStore(store);
  }
}

export async function getPostInteractions(slug: string): Promise<{
  reactions: ReactionCounts;
  comments: CommentEntry[];
}> {
  const store = await loadStore();
  return {
    reactions: store.reactions[slug] || emptyCounts(),
    comments: (store.comments[slug] || []).slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export async function getViews(slug: string): Promise<number> {
  const store = await loadStore();
  return store.views[slug] || 0;
}

export async function incrementViews(slug: string): Promise<number> {
  return withLock(async () => {
    const store = await loadStore();
    const next = Math.min(999_999_999, (store.views[slug] || 0) + 1);
    store.views[slug] = next;
    await saveStore(store);
    return next;
  });
}

export async function adjustReaction(
  slug: string,
  type: ReactionType,
  action: 'add' | 'remove'
): Promise<ReactionCounts> {
  return withLock(async () => {
    const store = await loadStore();
    const current = store.reactions[slug] || emptyCounts();
    const delta = action === 'add' ? 1 : -1;
    const next = Math.min(1_000_000, Math.max(0, current[type] + delta));
    const updated: ReactionCounts = { ...current, [type]: next };
    store.reactions[slug] = updated;
    await saveStore(store);
    return updated;
  });
}

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeCommentName(raw: unknown): string {
  const name = cleanText(raw, 40).replace(/\s+/g, ' ');
  return name || 'Anonymous';
}

export function sanitizeCommentBody(raw: unknown): string {
  return cleanText(raw, 2000);
}

export async function addComment(
  slug: string,
  input: { name?: unknown; body?: unknown; parentId?: unknown }
): Promise<CommentEntry> {
  const name = sanitizeCommentName(input.name);
  const body = sanitizeCommentBody(input.body);
  if (!body) throw new Error('COMMENT_EMPTY');

  return withLock(async () => {
    const store = await loadStore();
    const list = store.comments[slug] || [];
    let parentId: string | null = null;
    if (input.parentId) {
      const parent = list.find(c => c.id === String(input.parentId));
      if (parent) {
        // Keep threads one level deep so conversations stay readable.
        parentId = parent.parentId || parent.id;
      }
    }
    const entry: CommentEntry = {
      id: randomUUID(),
      slug,
      name,
      body,
      createdAt: new Date().toISOString(),
      parentId,
    };
    store.comments[slug] = [...list, entry];
    await saveStore(store);
    return entry;
  });
}

export function isValidReactionType(value: unknown): value is ReactionType {
  return typeof value === 'string' && (REACTION_TYPES as readonly string[]).includes(value);
}
