import type { StartMiddleware } from "@solidjs/vite-plugin";
import { book } from "./reservations";

/**
 * The reservation flow's one server step: the details form posts here with the choices made on the earlier steps,
 * the reservation service books the table (and checks it is still free), and the browser goes to the confirmation,
 * or back to the details with the reason.
 */
export const bookingRoute: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  if (url.pathname !== "/reserve/book" || event.request.method !== "POST") return next();
  const form = await event.request.formData();
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const back = (location: string) => new Response(null, { status: 303, headers: { location } });
  const request = { location: text("location"), date: text("date"), time: text("time"), party: Number(text("party")), name: text("name"), email: text("email"), phone: text("phone"), notes: text("notes") };
  if (!request.location || !request.date || !request.time || !request.name || !request.email) return back("/reserve/details?problem=missing");
  const booked = await book(request);
  if ("error" in booked) return back(`/reserve/details?problem=${encodeURIComponent(booked.error)}`);
  return back(`/reserve/confirmed?reference=${encodeURIComponent(booked.reference)}`);
};
