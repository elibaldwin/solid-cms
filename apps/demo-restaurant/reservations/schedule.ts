/** What the reservation service knows about one restaurant: its free tables for the next two weeks. */
export interface Availability {
  location: string;
  name: string;
  /** Days it takes bookings, in order. A day with no times left is listed with none. */
  days: { date: string; times: { time: string; /** The largest party a table at this time can seat; 0 when full. */ maxParty: number }[] }[];
}

/** When each restaurant takes bookings, by weekday (0 is Sunday). The Point is a counter in winter, with a few tables. */
const SITTINGS: Record<string, { name: string; days: number[]; from: string; to: string }[]> = {
  wharf: [
    { name: "Saltgrass Wharf", days: [0, 1, 2, 3, 4, 5, 6], from: "17:00", to: "21:30" },
    { name: "Saltgrass Wharf", days: [0, 6], from: "10:00", to: "13:30" },
  ],
  mill: [{ name: "Saltgrass Mill", days: [0, 2, 3, 4, 5, 6], from: "17:00", to: "21:00" }],
  point: [{ name: "Saltgrass Point", days: [0, 4, 5, 6], from: "11:30", to: "19:00" }],
};

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

/** A stable "how busy is it" for a slot, so the same day looks the same on every page and in every test run. */
function busy(key: string): number {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % 10;
}

export const knownLocations = Object.keys(SITTINGS);

/** Free tables for the next `days` days from `today`, less what has been booked. */
export function availability(location: string, today: Date, booked: ReadonlyMap<string, number>, days = 14): Availability | undefined {
  const sittings = SITTINGS[location];
  if (!sittings) return undefined;
  const out: Availability = { location, name: sittings[0]!.name, days: [] };
  for (let offset = 0; offset < days; offset++) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset));
    const date = day.toISOString().slice(0, 10);
    const open = sittings.filter((sitting) => sitting.days.includes(day.getUTCDay()));
    if (open.length === 0) continue;
    const times: Availability["days"][number]["times"] = [];
    for (const sitting of open) {
      for (let at = minutes(sitting.from); at <= minutes(sitting.to); at += 30) {
        const time = clock(at);
        const key = `${location} ${date} ${time}`;
        // Mostly free; some times only take small parties; one in ten is full.
        const score = busy(key);
        const capacity = score === 0 ? 0 : score < 4 ? 2 : score < 7 ? 4 : 8;
        times.push({ time, maxParty: Math.max(0, capacity - (booked.get(key) ?? 0)) });
      }
    }
    out.days.push({ date, times: times.sort((a, b) => a.time.localeCompare(b.time)) });
  }
  return out;
}

export const slotKey = (location: string, date: string, time: string) => `${location} ${date} ${time}`;
