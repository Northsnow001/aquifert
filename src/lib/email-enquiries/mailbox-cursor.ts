/** Which mailbox messages are new. The first check records the current end and does not import older mail. */

export function openingUid(uidNext: number) {
  if (!Number.isFinite(uidNext) || uidNext < 1) return 0;
  return Math.floor(uidNext) - 1;
}

export function freshUids(after: number, found: number[], limit = 15) {
  return found.filter((uid) => Number.isFinite(uid) && uid > after).sort((a, b) => a - b).slice(0, limit);
}
