import { createHash, randomBytes, timingSafeEqual } from "crypto";

export function newUploadToken() {
  return randomBytes(24).toString("base64url");
}

export function hashUploadToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string, hash: string) {
  const left = Buffer.from(hashUploadToken(token), "hex");
  const right = Buffer.from(hash, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function linkExpiry(from = new Date()) {
  return new Date(from.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
}

const hits = new Map<string, { count: number; reset: number }>();

export function allowPublicHit(key: string, limit = 30) {
  const now = Date.now();
  const row = hits.get(key);
  if (!row || row.reset < now) {
    hits.set(key, { count: 1, reset: now + 60_000 });
    return true;
  }
  if (row.count >= limit) return false;
  row.count += 1;
  return true;
}
