import type { ServerWebSocket } from "bun";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { InputError, type Store } from "../src/store";
import type { Flow } from "../src/types";

export interface ProxyOptions {
  /** The app's name, as the overlay and the comments know it. */
  app: string;
  round: number;
  port: number;
  upstream: { host?: string; port: number };
  store: Store;
  flowsFile: string;
  /** Upstream port to proxy port, for every proxy in the process, read on each request. */
  ports: Map<number, number>;
  /** App name to proxy origin, so a flow's link opens on the right port. */
  apps: Record<string, string>;
  /** The bundled overlay script. */
  overlay: string;
  hostname?: string;
}

interface Tunnel {
  upstream: WebSocket;
  client?: ServerWebSocket<Tunnel>;
  /** What the upstream sent before the browser's side was open. */
  pending: (string | ArrayBuffer)[];
}

/** Bundles the overlay into one classic script. */
export async function buildOverlay(): Promise<string> {
  const result = await Bun.build({ entrypoints: [join(import.meta.dir, "..", "src", "overlay", "main.ts")], target: "browser", format: "iife" });
  if (!result.success) throw new AggregateError(result.logs, "The overlay didn't build.");
  return result.outputs[0]!.text();
}

/** The only hosts an upstream may be on. */
export const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

const LOCAL_URL = /\b(https?|wss?):\/\/(localhost|127\.0\.0\.1|\[::1\]):(\d+)/g;
/** Points absolute local URLs at an upstream's port to its proxy. */
export const rewritePorts = (text: string, ports: Map<number, number>) =>
  text.replace(LOCAL_URL, (match, scheme: string, host: string, port: string) => {
    const proxied = ports.get(Number(port));
    return proxied === undefined ? match : `${scheme}://${host}:${proxied}`;
  });

const hasNonceOrHash = (values: string[]) => values.some((value) => /^'(nonce|sha256|sha384|sha512)-/.test(value));

/**
 * A Content-Security-Policy relaxed only as far as the overlay needs: its script and its shadow root's style get a
 * nonce, it may fetch from its own origin, and it may show pasted images. A directive copied from default-src is
 * added only when it changes something.
 */
export function relaxCsp(header: string, nonce: string): string {
  return header
    .split(",")
    .map((policy) => {
      const directives = policy
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const [name = "", ...values] = part.split(/\s+/);
          return { name: name.toLowerCase(), values };
        });
      const fallback = directives.find((directive) => directive.name === "default-src");
      const relax = (name: string, change: (values: string[]) => string[], derive: boolean) => {
        const existing = directives.find((directive) => directive.name === name);
        if (existing) existing.values = change(existing.values);
        else if (derive && fallback) {
          const values = change([...fallback.values]);
          if (values.join(" ") !== fallback.values.join(" ")) directives.push({ name, values });
        }
      };
      const add = (values: string[], ...extra: string[]) => [...values.filter((value) => value !== "'none'"), ...extra.filter((value) => !values.includes(value))];
      // A nonce would switch 'unsafe-inline' off and stop the page's own inline scripts, so 'self' is added instead.
      const script = (values: string[]) => (values.includes("'unsafe-inline'") && !hasNonceOrHash(values) ? add(values, "'self'") : add(values, `'nonce-${nonce}'`));
      const style = (values: string[]) => (values.includes("'unsafe-inline'") && !hasNonceOrHash(values) ? values : add(values, `'nonce-${nonce}'`));
      relax("script-src", script, true);
      relax("script-src-elem", script, false);
      relax("style-src", style, true);
      relax("style-src-elem", style, false);
      relax("connect-src", (values) => add(values, "'self'"), true);
      relax("img-src", (values) => add(values, "'self'", "blob:", "data:"), true);
      return directives.map((directive) => [directive.name, ...directive.values].join(" ")).join("; ");
    })
    .join(", ");
}

const escapeAttribute = (text: string) => text.replace(/[&"<>]/g, (char) => `&#${char.charCodeAt(0)};`);

/** Adds the overlay's script to an HTML response, first in its head, and points its links at the proxies. */
function inject(response: Response, options: ProxyOptions, nonce: string): Response {
  const script = `<script src="/__qa/overlay.js" data-qa-app="${escapeAttribute(options.app)}" data-qa-round="${options.round}" nonce="${nonce}" data-qa-nonce="${nonce}"></script>`;
  let placed = false;
  return new HTMLRewriter()
    .on("*", {
      element(element) {
        if (placed || element.tagName === "html") return;
        placed = true;
        // Without a head, the parser puts a script before the first element into the implied one.
        if (element.tagName === "head") element.prepend(script, { html: true });
        else element.before(script, { html: true });
      },
    })
    .on("a[href]", {
      element(element) {
        const href = element.getAttribute("href")!;
        const rewritten = rewritePorts(href, options.ports);
        if (rewritten !== href) element.setAttribute("href", rewritten);
      },
    })
    .on("meta[http-equiv]", {
      element(element) {
        const content = element.getAttribute("content");
        if (element.getAttribute("http-equiv")!.toLowerCase() === "content-security-policy" && content) element.setAttribute("content", relaxCsp(content, nonce));
      },
    })
    .onDocument({
      end(end) {
        if (!placed) end.append(script, { html: true });
      },
    })
    .transform(response);
}

const DECODERS: Record<string, string> = { gzip: "gzip", "x-gzip": "gzip", deflate: "deflate", br: "brotli", zstd: "zstd" };

/** An HTML body, decoded. */
function decoded(body: ReadableStream<Uint8Array>, encoding: string | null): ReadableStream<Uint8Array> {
  let stream = body;
  for (const coding of (encoding ?? "").split(",").map((part) => part.trim().toLowerCase()).filter((part) => part && part !== "identity").reverse()) {
    const format = DECODERS[coding];
    if (!format) throw new Error(`An HTML response's encoding, ${coding}, isn't one the proxy reads.`);
    stream = stream.pipeThrough(new DecompressionStream(format as CompressionFormat) as unknown as TransformStream<Uint8Array, Uint8Array>);
  }
  return stream;
}

const starting = (app: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"><title>Starting ${escapeAttribute(app)}…</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:4rem auto;max-width:32rem;padding:0 1rem;color:#555}</style></head><body><p>${escapeAttribute(app)} is starting… This page reloads itself.</p></body></html>`;

const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store" } });

async function readFlows(path: string): Promise<Flow[]> {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(await readFile(path, "utf8")) as { flows?: unknown };
  return Array.isArray(parsed.flows) ? (parsed.flows as Flow[]).filter((flow) => typeof flow?.id === "string" && typeof flow.app === "string") : [];
}

async function api(request: Request, url: URL, options: ProxyOptions): Promise<Response> {
  const { store } = options;
  const [, , resource = "", name = ""] = url.pathname.split("/");
  const method = request.method;
  const body = async () => {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) throw new InputError("Send JSON.");
    try {
      return (await request.json()) as unknown;
    } catch {
      throw new InputError("The body isn't JSON.");
    }
  };
  try {
    const key = decodeURIComponent(name);
    if (resource === "overlay.js" && method === "GET") return new Response(options.overlay, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" } });
    if (resource === "apps" && method === "GET") return json({ app: options.app, round: options.round, apps: options.apps });
    if (resource === "flows" && method === "GET") return json({ flows: await readFlows(options.flowsFile) });
    if (resource === "comments" && !name && method === "GET") return json(await store.list());
    if (resource === "comments" && !name && method === "POST") return json(await store.add(await body()), 201);
    if (resource === "comments" && name && method === "PATCH") return json(await store.edit(key, await body()));
    if (resource === "comments" && name && method === "DELETE") {
      await store.remove(key);
      return new Response(null, { status: 204 });
    }
    if (resource === "images" && method === "GET") {
      const image = Bun.file(store.imagePath(key));
      return (await image.exists()) ? new Response(image, { headers: { "cache-control": "no-store" } }) : json({ error: "No such image." }, 404);
    }
    if (resource === "marks" && !name && method === "GET") return json(await store.marks());
    if (resource === "marks" && name && method === "PUT") {
      const { done } = (await body()) as { done?: unknown };
      return json(await store.mark(key, done as boolean));
    }
    return json({ error: "Not found." }, 404);
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, 400);
    if (error instanceof URIError) return json({ error: "Not a valid name." }, 400);
    console.error(error);
    return json({ error: "The QA tool failed." }, 500);
  }
}

/** A proxy in front of one app: it adds the overlay to its HTML and passes everything else through as it is. */
export function startProxy(options: ProxyOptions) {
  if (!LOOPBACK.has(options.upstream.host ?? "localhost")) throw new Error(`The QA proxy only fronts an app on this machine, not ${options.upstream.host}.`);
  const host = options.upstream.host ?? "localhost";
  const origin = `${host}:${options.upstream.port}`;

  return Bun.serve<Tunnel>({
    port: options.port,
    ...(options.hostname ? { hostname: options.hostname } : {}),
    idleTimeout: 0,
    maxRequestBodySize: 160 * 1024 * 1024,
    async fetch(request, server) {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/__qa/")) return api(request, url, options);

      if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
        const protocols = (request.headers.get("sec-websocket-protocol") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
        const headers: Record<string, string> = {};
        for (const name of ["cookie", "origin", "user-agent"]) {
          const value = request.headers.get(name);
          if (value) headers[name] = value;
        }
        const upstream = new WebSocket(`ws://${origin}${url.pathname}${url.search}`, { protocols, headers } as unknown as string[]);
        upstream.binaryType = "arraybuffer";
        const tunnel: Tunnel = { upstream, pending: [] };
        upstream.addEventListener("message", (event: MessageEvent<string | ArrayBuffer>) => {
          if (tunnel.client) tunnel.client.send(event.data);
          else tunnel.pending.push(event.data);
        });
        const opened = await new Promise<boolean>((resolve) => {
          upstream.addEventListener("open", () => resolve(true), { once: true });
          upstream.addEventListener("error", () => resolve(false), { once: true });
          upstream.addEventListener("close", () => resolve(false), { once: true });
        });
        if (!opened) return new Response("The app's websocket didn't open.", { status: 502 });
        upstream.addEventListener("close", (event: CloseEvent) => tunnel.client?.close(closable(event.code), event.reason));
        const answer = upstream.protocol ? { "Sec-WebSocket-Protocol": upstream.protocol } : undefined;
        return server.upgrade(request, { data: tunnel, ...(answer ? { headers: answer } : {}) }) ? undefined : new Response("Upgrade failed.", { status: 400 });
      }

      const wantsHtml = (request.headers.get("accept") ?? "").includes("text/html");
      const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
      const headers = new Headers(request.headers);
      let upstream: Response;
      try {
        upstream = await fetch(`http://${origin}${url.pathname}${url.search}`, {
          method: request.method,
          headers,
          ...(request.body ? { body: request.body, duplex: "half" } : {}),
          redirect: "manual",
          decompress: false,
        } as RequestInit);
      } catch {
        if (!wantsHtml) return new Response(`${options.app} isn't answering yet.`, { status: 502 });
        return inject(new Response(starting(options.app), { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }), options, nonce);
      }

      const responseHeaders = new Headers(upstream.headers);
      const location = responseHeaders.get("location");
      if (location) responseHeaders.set("location", rewritePorts(location, options.ports));
      const isHtml = (responseHeaders.get("content-type") ?? "").toLowerCase().startsWith("text/html");
      if (!isHtml || !upstream.body || request.method === "HEAD") {
        return location ? new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders }) : upstream;
      }
      const body = decoded(upstream.body, responseHeaders.get("content-encoding"));
      responseHeaders.delete("content-encoding");
      responseHeaders.delete("content-length");
      const policy = responseHeaders.get("content-security-policy");
      if (policy) responseHeaders.set("content-security-policy", relaxCsp(policy, nonce));
      return inject(new Response(body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders }), options, nonce);
    },
    websocket: {
      open(client) {
        for (const message of client.data.pending.splice(0)) client.send(message);
        client.data.client = client;
        if (client.data.upstream.readyState >= WebSocket.CLOSING) client.close(1000);
      },
      message(client, message) {
        client.data.upstream.send(message);
      },
      close(client, code, reason) {
        const { upstream } = client.data;
        if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) upstream.close(closable(code), reason);
      },
    },
  });
}

/** A close code that may be sent: the reserved ones, such as 1005 and 1006, become 1000. */
const closable = (code: number) => (code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000);
