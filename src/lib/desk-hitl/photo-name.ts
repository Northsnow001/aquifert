/** Keeps the file extension when the desk types a new photo name. */
export function photoDisplayName(name: string, fallback: string) {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!cleaned) return "";
  if (/\.[a-z0-9]{2,5}$/i.test(cleaned)) return cleaned;
  const ext = fallback.match(/\.[a-z0-9]{2,5}$/i)?.[0] || ".jpg";
  return `${cleaned}${ext}`;
}

export function shownFileName(file: { filename: string; displayName?: string }) {
  return (file.displayName || file.filename).trim();
}
