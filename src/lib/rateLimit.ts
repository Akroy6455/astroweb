// Simple per-IP rate limit for the public /mcp endpoint. Counts are kept in
// memory per server instance, so it's a soft limit that stops a single client
// from hammering the calculations; add a Vercel Firewall rule for a hard one.

const WINDOW_MS = 60_000;
const buckets = new Map<string, number[]>();

export function clientIp(req: { headers: { get(name: string): string | null } }): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd?.split(',')[0] || req.headers.get('x-real-ip') || 'unknown').trim();
}

/** Returns seconds to wait if `key` made `limit` or more requests in the last minute. */
export function rateLimited(key: string, limit: number): number | null {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < WINDOW_MS)) buckets.delete(k);
  }
  return null;
}
