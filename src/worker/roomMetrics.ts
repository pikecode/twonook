import type { RelationshipVibe, VibeMetricSummary } from '../shared/protocol';
import { hasCompleteWindow, hasCompleteDay7Window } from '../shared/returnWindow';

interface DailyVibe {
  day: string;
  vibe: RelationshipVibe;
  created: number;
  second_joined: number;
  next_day_return: number;
  day7_return: number;
}

export function summarizeVibes(rows: Iterable<DailyVibe>, now: number): VibeMetricSummary[] {
  const groups = new Map<RelationshipVibe, VibeMetricSummary>();
  for (const row of rows) {
    const group = groups.get(row.vibe) ?? {
      vibe: row.vibe,
      created: 0,
      secondJoined: 0,
      nextDayReturn: 0,
      day7Return: 0,
      nextDayEligible: 0,
      day7Eligible: 0,
    };
    group.created += row.created;
    group.secondJoined += row.second_joined;
    if (hasCompleteWindow(row.day, now)) {
      group.nextDayEligible += row.created;
      group.nextDayReturn += row.next_day_return;
    }
    if (hasCompleteDay7Window(row.day, now)) {
      group.day7Eligible += row.created;
      group.day7Return += row.day7_return;
    }
    groups.set(row.vibe, group);
  }
  return [...groups.values()].sort((a, b) => b.created - a.created);
}
