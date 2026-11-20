import type { StartMiddleware } from "@solidjs/vite-plugin";
import { placeOrder } from "./commerce";

/**
 * The mock checkout's one server step: the basket the form sent goes to the commerce platform as an order, which
 * checks prices and stock itself. The browser is sent to the confirmation, or back with the reason it failed.
 */
export const checkoutRoute: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  if (url.pathname !== "/checkout/place" || event.request.method !== "POST") return next();
  const form = await event.request.formData();
  let lines: { id: string; variant: string; quantity: number }[] = [];
  try {
    lines = JSON.parse(String(form.get("lines") ?? "[]")) as typeof lines;
  } catch {
    lines = [];
  }
  const back = (location: string) => new Response(null, { status: 303, headers: { location } });
  if (!Array.isArray(lines) || lines.length === 0 || !form.get("name") || !form.get("email")) return back("/checkout?problem=empty");
  const placed = await placeOrder(lines);
  if ("error" in placed) return back(`/checkout?problem=${encodeURIComponent(placed.error)}`);
  return back(`/checkout/thanks?order=${encodeURIComponent(placed.order)}&total=${placed.total}`);
};
