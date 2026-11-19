/** What a form handler is given: the fields that were sent, by name, and the request they came in. */
export type FormHandler = (fields: Record<string, string>, request: Request) => void | Promise<void>;

/** The field a person never sees. A script that fills in every field fills this one too. */
export const HONEYPOT = "website_url";

/**
 * The server side of the Form block. A form posts to `<path>/<its name>`, the handler registered under that name
 * is called, and the browser is sent back to the page it came from, at the form's thank-you message.
 * Returns null for requests that aren't a form post, so a host can try it before its own routes.
 */
export function createFormHandler(handlers: Readonly<Record<string, FormHandler>>, options: { path?: string } = {}): (request: Request) => Promise<Response | null> {
  const base = (options.path ?? "/forms").replace(/\/$/, "");
  return async (request) => {
    const url = new URL(request.url);
    if (request.method !== "POST" || !url.pathname.startsWith(`${base}/`)) return null;
    const name = decodeURIComponent(url.pathname.slice(base.length + 1));
    const handler = Object.hasOwn(handlers, name) ? handlers[name] : undefined;
    if (!handler) return new Response("No such form.", { status: 404 });
    const form = await request.formData();
    const fields: Record<string, string> = {};
    for (const [key, value] of form) if (typeof value === "string" && key !== HONEYPOT) fields[key] = value;
    // A filled honeypot gets the same answer as a real post, and nothing else.
    if (!form.get(HONEYPOT)) await handler(fields, request);
    // Back to the page the form is on, never to another site.
    let back = "/";
    try {
      const from = new URL(request.headers.get("referer") ?? "", url);
      if (from.origin === url.origin) back = from.pathname + from.search;
    } catch {
      back = "/";
    }
    return new Response(null, { status: 303, headers: { location: `${back}#${sentId(name)}` } });
  };
}

/** The id of a form's thank-you message, which the redirect after a post points at. */
export const sentId = (name: string) => `form-${name.replace(/[^\w-]/g, "-")}-sent`;
