import type { ExternalSource } from "@cms/core/server";
import type { Availability } from "../../reservations/schedule";

/**
 * Where the reservation service is. RESERVATIONS_URL points at a real one; without it, the demo starts its mock on
 * RESERVATIONS_PORT (4490) the first time it is needed, and fails if something else holds the port, in this process but reached only over HTTP.
 */
const holder = globalThis as { __saltReservations?: Promise<string> };
export function reservationsUrl(): Promise<string> {
  if (process.env.RESERVATIONS_URL) return Promise.resolve(process.env.RESERVATIONS_URL);
  return (holder.__saltReservations ??= (async () => {
    const port = Number(process.env.RESERVATIONS_PORT ?? 4490);
    // Its own mock, or nothing: whatever else answers on the port (another run's, say) isn't this site's (TEST-2).
    const { startReservations } = await import("../../reservations/server");
    try {
      startReservations(port);
    } catch (error) {
      throw new Error(`The mock reservation service can't listen on port ${port}: ${(error as Error).message}. Set RESERVATIONS_PORT to a free port, or RESERVATIONS_URL to a running service.`);
    }
    return `http://localhost:${port}`;
  })());
}

/** The CMS's "reservations" source: every restaurant a page shows tables for, in one request. */
export const reservationsSource: ExternalSource = {
  async resolve(ids) {
    const response = await fetch(`${await reservationsUrl()}/availability?ids=${ids.map(encodeURIComponent).join(",")}`);
    if (!response.ok) throw new Error(`The reservation service answered ${response.status}.`);
    return (await response.json()) as Record<string, Availability>;
  },
};

export interface BookingRequest {
  location: string;
  date: string;
  time: string;
  party: number;
  name: string;
  email: string;
  phone?: string;
  notes?: string;
}

export async function book(request: BookingRequest): Promise<{ reference: string } | { error: string }> {
  const response = await fetch(`${await reservationsUrl()}/bookings`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
  return (await response.json()) as { reference: string } | { error: string };
}
