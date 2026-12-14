/** One member opening one published AQ View note. A second open does not add another person. */
export type AnalysisRead = { userId: string; noteId: string; at: string; admin: boolean };

export function analysisReadCounts(reads: AnalysisRead[]) {
  const byNote = new Map<string, Set<string>>();
  const people = new Set<string>();
  for (const row of reads) {
    if (row.admin || !row.userId || !row.noteId) continue;
    people.add(row.userId);
    const seen = byNote.get(row.noteId) ?? new Set<string>();
    seen.add(row.userId);
    byNote.set(row.noteId, seen);
  }
  return { people: people.size, byNote: new Map([...byNote].map(([id, set]) => [id, set.size])) };
}

export function peopleCount(count: number) {
  return count === 1 ? "1 person" : `${count} people`;
}
