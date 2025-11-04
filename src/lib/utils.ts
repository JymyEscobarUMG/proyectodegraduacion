export function paginate<T>(items: T[], page: number = 1, pageSize: number = 10) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  return { total, page, pageSize, items: items.slice(start, end) };
}

export function textMatches(o: any, q: string) {
  if (!q) return true;
  const s = JSON.stringify(o).toLowerCase();
  return s.includes(q.toLowerCase());
}
