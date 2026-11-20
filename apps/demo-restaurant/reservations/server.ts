import { availability, knownLocations, slotKey } from "./schedule";

/**
 * A stand-in for a reservation platform: a separate HTTP API that owns the tables, as Saltgrass's would.
 * The site reads availability in one call per page (the CMS's "reservations" source) and posts bookings to it.
 *
 *   GET  /availability?ids=wharf,mill   free tables for the next two weeks, by restaurant
 *   POST /bookings                      { location, date, time, party, name, email } → { reference } or 409
 *   GET  /stats                         how many calls each route has had, for tests
 *
 * Run it alone with `bun reservations/server.ts` (port 4490, or RESERVATIONS_PORT).
 */
export function startReservations(port: number) {
  const booked = new Map<string, number>();
  const stats = { availability: 0, bookings: 0 };
  let references = 0;
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  return Bun.serve({
    port,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/availability") {
        stats.availability++;
        const ids = (url.searchParams.get("ids") ?? "").split(",").filter((id) => knownLocations.includes(id));
        return json(Object.fromEntries(ids.map((id) => [id, availability(id, new Date(), booked)])));
      }
      if (url.pathname === "/bookings" && request.method === "POST") {
        stats.bookings++;
        const body = (await request.json()) as { location?: string; date?: string; time?: string; party?: number; name?: string; email?: string };
        const party = Number(body.party);
        if (!body.location || !body.date || !body.time || !body.name || !body.email || !(party >= 1 && party <= 8)) return json({ error: "Some details were missing." }, 400);
        const slot = availability(body.location, new Date(), booked)
          ?.days.find((day) => day.date === body.date)
          ?.times.find((each) => each.time === body.time);
        if (!slot || slot.maxParty < party) return json({ error: "That table has just been taken. Please choose another time." }, 409);
        const key = slotKey(body.location, body.date, body.time);
        booked.set(key, (booked.get(key) ?? 0) + party);
        references++;
        return json({ reference: `SG-${String(4800 + references)}` });
      }
      if (url.pathname === "/stats") return json(stats);
      return json({ error: "Not found." }, 404);
    },
  });
}

if (import.meta.main) {
  const server = startReservations(Number(process.env.RESERVATIONS_PORT ?? 4490));
  console.log(`The mock reservation service is at http://localhost:${server.port}`);
}
