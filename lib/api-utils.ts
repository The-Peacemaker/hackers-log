import fs from 'fs';
import path from 'path';

export function postExists(slug: string): boolean {
  if (!/^[a-z0-9-]+$/i.test(slug)) return false;
  const postsDirectory = path.join(process.cwd(), 'content', 'posts');
  return fs.existsSync(path.join(postsDirectory, `${slug}.md`));
}

// Small in-memory rate limiter for write endpoints. Good enough to stop casual abuse.
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000));
    buckets.set(key, hits);
    return { ok: false, retryAfter };
  }
  hits.push(now);
  buckets.set(key, hits);
  // Opportunistic cleanup so the map doesn't grow forever.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (!v.some(t => now - t < windowMs)) buckets.delete(k);
    }
  }
  return { ok: true, retryAfter: 0 };
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}
