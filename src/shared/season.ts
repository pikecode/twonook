import { getTodayKey } from './dailyContent';
import type { FestiveThemeId, SoundscapeState } from './protocol';

// Follow the same UTC+8 calendar as daily fortunes, including on devices abroad.
export function seasonFor(now = Date.now()) {
  const key = getTodayKey(now);
  const md = key.slice(5);
  const year = Number(key.slice(0, 4));
  const season: FestiveThemeId = md >= '12-26' || md <= '01-03'
    ? 'newyear'
    : md >= '12-01' ? 'christmas' : 'none';
  return { season, newYear: md >= '12-26' ? year + 1 : year };
}

// A saved seasonal ID enables decorations. Only an explicit opt-out persists across seasons.
export function roomTheme(season: FestiveThemeId, saved?: FestiveThemeId): FestiveThemeId {
  return saved === 'none' ? 'none' : season;
}

export function inSeason(id: string, season: FestiveThemeId) {
  if (id === 'christmas' || id === 'christmas_quiz') return season === 'christmas';
  if (id === 'newyear' || id === 'newyear_quiz') return season === 'newyear';
  return true;
}

export function seasonalSound(sound: SoundscapeState, now: number): SoundscapeState {
  if (sound.track !== 'christmas' && sound.secondaryTrack !== 'christmas') return sound;
  if (seasonFor(now).season === 'christmas' && sound.startedAt &&
      getTodayKey(now).slice(0, 4) === getTodayKey(sound.startedAt).slice(0, 4)) return sound;
  if (sound.track !== 'christmas') return { ...sound, secondaryTrack: null };
  if (sound.secondaryTrack && sound.secondaryTrack !== 'christmas') {
    return { ...sound, track: sound.secondaryTrack, secondaryTrack: null };
  }
  return { active: false, track: 'rain', secondaryTrack: null, startedAt: null, startedBy: null };
}
