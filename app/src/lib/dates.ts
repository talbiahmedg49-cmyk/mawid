import type { Doctor, Lang } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
// Local calendar date as YYYY-MM-DD (never toISOString, which is UTC).
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
export const today = () => ymd(new Date());
export const hhmm = (t: string) => t.slice(0, 5);
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

const LOCALES: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-u-nu-latn' };
export const fmtDay = (s: string, lang: Lang, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALES[lang], opts).format(parseDay(s));
/** Same, with only the first letter in capitals ("Samedi 12 décembre"). */
export const fmtDayCap = (s: string, lang: Lang, opts: Intl.DateTimeFormatOptions) => {
  const out = fmtDay(s, lang, opts);
  return out.charAt(0).toUpperCase() + out.slice(1);
};
export const fmtClock = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALES[lang], { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const weekdayName = (i: number, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'short' }).format(new Date(2024, 0, 7 + i)); // 7 Jan 2024 was a Sunday

/** All start times in a doctor's working day that are not busy and not already past. */
export function freeSlots(doc: Doctor, day: string, busy: string[]): string[] {
  if (!doc.work_days.includes(parseDay(day).getDay())) return [];
  const taken = new Set(busy.map(hhmm));
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: string[] = [];
  for (let m = toMin(doc.start_time); m + doc.slot_minutes <= toMin(doc.end_time); m += doc.slot_minutes) {
    const t = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    if (day === today() && m <= nowMin) continue;
    if (!taken.has(t)) out.push(t);
  }
  return out;
}
