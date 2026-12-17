// Offline only. One synthetic row per room, in hours since creation.
// Run separately per creation date and relationship type. No names or room identifiers.
export function summarizeRooms(rows) {
  const metrics = Object.fromEntries(
    ['arrival24h', 'paired24h', 'bothActive24h', 'bothBackDays2to7'].map((key) => [
      key,
      { success: 0, eligible: 0 },
    ])
  );
  for (const { age, arrival, paired, actions = [[], []], visits = [[], []] } of rows) {
    const within = (hour, start, end) => Number.isFinite(hour) && hour >= start && hour < end;
    function count(key, eligible, success) {
      if (!eligible) return;
      metrics[key].eligible++;
      if (success) metrics[key].success++;
    }
    count('arrival24h', age >= 24, within(arrival, 0, 24));
    count('paired24h', age >= 24, within(paired, 0, 24));
    if (!Number.isFinite(paired)) continue;
    const first = actions.map((times) =>
      Math.min(...times.filter((at) => within(at, paired, Infinity)))
    );
    const together = Math.max(...first);
    count('bothActive24h', age >= paired + 24, together < paired + 24);
    count(
      'bothBackDays2to7',
      age >= together + 168,
      visits.every((times) => times.some((at) => within(at, together + 24, together + 168)))
    );
  }
  return metrics;
}
