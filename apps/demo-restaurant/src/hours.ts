export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export interface Hours {
  day: Day;
  opens: string;
  closes: string;
  service?: string;
}
export interface HoursException {
  date: string;
  label: string;
  closed?: boolean;
  opens?: string;
  closes?: string;
}

export const DAYS: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const DAY_NAMES: Record<Day, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
/** All three restaurants keep the coast's time. */
export const TIME_ZONE = "America/New_York";

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** "17:30" as "5:30 pm", "12:00" as "noon". */
export function clockTime(time: string): string {
  const total = minutes(time);
  if (total === 12 * 60) return "noon";
  if (total === 0 || total === 24 * 60) return "midnight";
  const hour = Math.floor(total / 60) % 12 || 12;
  const minute = total % 60;
  return `${hour}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${total >= 12 * 60 ? "pm" : "am"}`;
}

/** The date, weekday and minutes past midnight at a restaurant, at an instant. */
function localNow(now: Date): { date: string; day: Day; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, day: String(parts.weekday).slice(0, 3).toLowerCase() as Day, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const dayOf = (date: string): Day => DAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]!;

/** The opening times of one date: an exception's, when there is one, or the weekday's. */
function sittings(hours: readonly Hours[], exceptions: readonly HoursException[], date: string): { opens: string; closes: string }[] {
  const exception = exceptions.find((each) => each.date === date);
  if (exception?.closed) return [];
  if (exception?.opens && exception.closes) return [{ opens: exception.opens, closes: exception.closes }];
  return hours.filter((each) => each.day === dayOf(date)).sort((a, b) => minutes(a.opens) - minutes(b.opens));
}

/** Whether a restaurant is open at an instant, and what to say about it. */
export function openStatus(hours: readonly Hours[], exceptions: readonly HoursException[], now: Date): { open: boolean; text: string } {
  const here = localNow(now);
  const today = sittings(hours, exceptions, here.date);
  const current = today.find((each) => here.minutes >= minutes(each.opens) && here.minutes < (minutes(each.closes) || 24 * 60));
  if (current) return { open: true, text: `Open now, until ${clockTime(current.closes)}` };
  const laterToday = today.find((each) => minutes(each.opens) > here.minutes);
  if (laterToday) return { open: false, text: `Closed now, opens today at ${clockTime(laterToday.opens)}` };
  for (let ahead = 1; ahead <= 14; ahead++) {
    const date = addDays(here.date, ahead);
    const first = sittings(hours, exceptions, date)[0];
    if (first) return { open: false, text: `Closed now, opens ${ahead === 1 ? "tomorrow" : DAY_NAMES[dayOf(date)]} at ${clockTime(first.opens)}` };
  }
  return { open: false, text: "Closed for now" };
}
