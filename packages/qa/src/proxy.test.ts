import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { relaxCsp, startProxy } from "../proxy/proxy";
import { openStore } from "./store";

const PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>Up</title></head><body><p>Hello</p></body></html>';
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const JSON_BODY = '{"ok":true,"list":[1,2,3]}';
const html = (body: string, headers: Record<string, string> = {}) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8", ...headers } });

let dir: string;
let upstream: ReturnType<typeof Bun.serve<{ protocol: string }>>;
let proxy: ReturnType<typeof startProxy>;
let other: number;
const ports = new Map<number, number>();
const at = (path: string) => `http://localhost:${proxy.port}${path}`;
const raw = (path: string, init: RequestInit = {}) => fetch(at(path), { redirect: "manual", decompress: false, ...init });
const direct = (path: string) => fetch(`http://localhost:${upstream.port}${path}`, { redirect: "manual", decompress: false });

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "qa-proxy-"));
  writeFileSync(join(dir, "flows.json"), JSON.stringify({ flows: [{ id: "f1", app: "news", title: "A flow", start: "/admin", steps: ["Do it"] }] }));
  upstream = Bun.serve<{ protocol: string }>({
    port: 0,
    fetch(request, server) {
      const url = new URL(request.url);
      if (url.pathname === "/ws") {
        const protocol = (request.headers.get("sec-websocket-protocol") ?? "").split(",")[0]!.trim();
        server.upgrade(request, { data: { protocol }, headers: protocol ? { "Sec-WebSocket-Protocol": protocol } : {} });
        return undefined;
      }
      const self = `http://localhost:${upstream.port}`;
      switch (url.pathname) {
        case "/":
          return html(PAGE);
        case "/headless":
          return html("<p>No head here</p>");
        case "/host":
          return new Response(request.headers.get("host"));
        case "/data.json":
          return new Response(JSON_BODY, { headers: { "content-type": "application/json", etag: '"v1"', "x-custom": "kept" } });
        case "/image.png":
          return new Response(PNG, { headers: { "content-type": "image/png", "cache-control": "max-age=60" } });
        case "/gzip":
          return new Response(Bun.gzipSync(Buffer.from(JSON_BODY)), { headers: { "content-type": "application/json", "content-encoding": "gzip" } });
        case "/gzip-page":
          return new Response(Bun.gzipSync(Buffer.from(PAGE)), { headers: { "content-type": "text/html", "content-encoding": "gzip" } });
        case "/echo":
          return request.text().then((body) => new Response(`${request.method} ${body}`));
        case "/redirect":
          return new Response(null, { status: 302, headers: { location: `${self}/signed-in?next=1` } });
        case "/relative-redirect":
          return new Response(null, { status: 303, headers: { location: "/admin" } });
        case "/cookies": {
          const headers = new Headers({ "content-type": "text/html" });
          headers.append("set-cookie", "session=abc; Path=/; HttpOnly");
          headers.append("set-cookie", "theme=dark; Path=/");
          return new Response("<p>ok</p>", { headers });
        }
        case "/csp":
          return html(PAGE, { "content-security-policy": "default-src 'none'; script-src 'self' 'nonce-page'; style-src 'self'; connect-src https://api.example; img-src 'self'" });
        case "/meta-csp":
          return html('<html><head><meta http-equiv="Content-Security-Policy" content="script-src \'self\'"></head><body></body></html>');
        case "/links":
          return html(`<html><head></head><body><a href="${self}/admin">Editor</a><a href="http://localhost:${other}/">Other</a><a href="/local">Local</a></body></html>`);
        default:
          return new Response("not found", { status: 404 });
      }
    },
    websocket: {
      open(ws) {
        ws.send(`hello ${ws.data.protocol}`);
      },
      message(ws, message) {
        ws.send(typeof message === "string" ? `echo ${message}` : message);
      },
    },
  });
  // A port nothing listens on.
  const closed = Bun.serve({ port: 0, fetch: () => new Response() });
  other = closed.port!;
  void closed.stop(true);
  proxy = startProxy({ app: "news", round: 3, port: 0, upstream: { port: upstream.port! }, store: openStore(join(dir, "round-3")), flowsFile: join(dir, "flows.json"), ports, apps: { news: "http://localhost:4200" }, overlay: "/* the overlay */" });
  ports.set(upstream.port!, proxy.port!);
});
afterAll(async () => {
  await proxy.stop(true);
  await upstream.stop(true);
  rmSync(dir, { recursive: true, force: true });
});

describe("QA-1 and QA-6: HTML", () => {
  test("gets the script as the first child of head", async () => {
    const response = await raw("/");
    const body = await response.text();
    expect(body).toMatch(/^<!doctype html><html><head><script src="\/__qa\/overlay\.js" data-qa-app="news" data-qa-round="3"[^>]*><\/script><meta charset="utf-8">/);
    expect(body.match(/__qa\/overlay/g)).toHaveLength(1);
    expect(body).toEndWith("<p>Hello</p></body></html>");
  });

  test("without a head, gets it before the first element", async () => {
    expect(await (await raw("/headless")).text()).toMatch(/^<script src="\/__qa\/overlay\.js"[^>]*><\/script><p>No head here<\/p>$/);
  });

  test("encoded, is decoded, given the script, and sent without its encoding", async () => {
    const response = await raw("/gzip-page", { headers: { "accept-encoding": "gzip" } });
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("content-length")).toBeNull();
    expect(await response.text()).toContain('<head><script src="/__qa/overlay.js"');
  });

  test("absolute links to an upstream port point at its proxy", async () => {
    const body = await (await raw("/links")).text();
    expect(body).toContain(`<a href="http://localhost:${proxy.port}/admin">Editor</a>`);
    expect(body).toContain(`<a href="http://localhost:${other}/">Other</a>`);
    expect(body).toContain('<a href="/local">Local</a>');
  });

  test("keeps the browser's Host, so the app sees the proxy's address", async () => {
    expect(await (await raw("/host")).text()).toBe(`localhost:${proxy.port}`);
  });
});

describe("QA-1 and QA-6: everything else", () => {
  test.each(["/data.json", "/image.png", "/gzip"])("%s is byte-identical, headers included", async (path) => {
    const [mine, theirs] = await Promise.all([raw(path, { headers: { "accept-encoding": "gzip" } }), direct(path)]);
    const headers = (response: Response) => [...response.headers].filter(([name]) => name !== "date");
    expect(headers(mine)).toEqual(headers(theirs));
    expect(new Uint8Array(await mine.arrayBuffer())).toEqual(new Uint8Array(await theirs.arrayBuffer()));
  });

  test("a request's method and body go through", async () => {
    expect(await (await raw("/echo", { method: "POST", body: "a=1" })).text()).toBe("POST a=1");
  });

  test("Location is rewritten to the proxy's port", async () => {
    const response = await raw("/redirect");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`http://localhost:${proxy.port}/signed-in?next=1`);
    expect((await raw("/relative-redirect")).headers.get("location")).toBe("/admin");
  });

  test("every Set-Cookie is kept", async () => {
    expect((await raw("/cookies")).headers.getSetCookie()).toEqual(["session=abc; Path=/; HttpOnly", "theme=dark; Path=/"]);
  });
});

describe("QA-1: Content-Security-Policy", () => {
  test("is relaxed with a nonce the script carries", async () => {
    const response = await raw("/csp");
    const policy = response.headers.get("content-security-policy")!;
    const nonce = /'nonce-([^']+)'/.exec(policy.split(";").find((part) => part.trim().startsWith("style-src"))!)![1]!;
    expect(policy).toBe(`default-src 'none'; script-src 'self' 'nonce-page' 'nonce-${nonce}'; style-src 'self' 'nonce-${nonce}'; connect-src https://api.example 'self'; img-src 'self' blob: data:`);
    expect(await response.text()).toContain(`nonce="${nonce}" data-qa-nonce="${nonce}"`);
    expect((await raw("/csp")).headers.get("content-security-policy")).not.toContain(nonce);
  });

  test("in a meta tag, is relaxed the same way", async () => {
    const body = await (await raw("/meta-csp")).text();
    const nonce = /data-qa-nonce="([^"]+)"/.exec(body)![1]!;
    expect(body).toContain(`<meta http-equiv="Content-Security-Policy" content="script-src 'self' 'nonce-${nonce}'">`);
  });

  test("relaxing adds only what the script needs", () => {
    expect(relaxCsp("default-src 'self'", "n")).toBe("default-src 'self'; script-src 'self' 'nonce-n'; style-src 'self' 'nonce-n'; img-src 'self' blob: data:");
    // A nonce would turn 'unsafe-inline' off, so the page's inline scripts would stop.
    expect(relaxCsp("script-src 'unsafe-inline'; style-src 'unsafe-inline'", "n")).toBe("script-src 'unsafe-inline' 'self'; style-src 'unsafe-inline'");
    expect(relaxCsp("frame-ancestors 'none'", "n")).toBe("frame-ancestors 'none'");
    expect(relaxCsp("script-src 'none', img-src *", "n")).toBe("script-src 'nonce-n', img-src * 'self' blob: data:");
  });
});

describe("QA-1 and QA-6: websockets", () => {
  test("pass both ways, with the subprotocol", async () => {
    const socket = new WebSocket(`ws://localhost:${proxy.port}/ws?token=1`, ["vite-hmr"]);
    socket.binaryType = "arraybuffer";
    const received: (string | number[])[] = [];
    const done = new Promise<void>((resolve, reject) => {
      socket.onerror = () => reject(new Error("The socket failed."));
      socket.onmessage = (event: MessageEvent<string | ArrayBuffer>) => {
        received.push(typeof event.data === "string" ? event.data : [...new Uint8Array(event.data)]);
        if (received.length === 1) {
          socket.send("ping");
          socket.send(new Uint8Array([1, 2, 3]));
        }
        if (received.length === 3) resolve();
      };
    });
    await done;
    expect(socket.protocol).toBe("vite-hmr");
    expect(received).toEqual(["hello vite-hmr", "echo ping", [1, 2, 3]]);
    const closed = new Promise<void>((resolve) => (socket.onclose = () => resolve()));
    socket.close();
    await closed;
  });
});

describe("QA-1 and QA-3: its own API", () => {
  test("serves the overlay, the flows and the apps", async () => {
    const script = await raw("/__qa/overlay.js");
    expect(script.headers.get("content-type")).toContain("javascript");
    expect(await script.text()).toBe("/* the overlay */");
    expect(((await (await raw("/__qa/flows")).json()) as { flows: { id: string }[] }).flows.map((flow) => flow.id)).toEqual(["f1"]);
    expect(await (await raw("/__qa/apps")).json()).toEqual({ app: "news", round: 3, apps: { news: "http://localhost:4200" } });
  });

  test("keeps comments", async () => {
    const json = { "content-type": "application/json" };
    const created = await raw("/__qa/comments", { method: "POST", headers: json, body: JSON.stringify({ app: "news", kind: "bug", text: "Broken", context: { url: "/" }, images: [{ type: "image/png", data: PNG.toString("base64") }] }) });
    expect(created.status).toBe(201);
    const comment = (await created.json()) as { id: string; images: string[] };
    expect(new Uint8Array(await (await raw(`/__qa/images/${comment.images[0]}`)).arrayBuffer())).toEqual(new Uint8Array(PNG));
    expect((await raw(`/__qa/comments/${comment.id}`, { method: "PATCH", headers: json, body: JSON.stringify({ text: "Fixed?" }) })).status).toBe(200);
    expect(readFileSync(join(dir, "round-3", "comments.ndjson"), "utf8")).toContain('"text":"Fixed?"');
    expect((await raw("/__qa/comments", { method: "POST", headers: json, body: JSON.stringify({ app: "news", kind: "nope", text: "", context: {} }) })).status).toBe(400);
    expect((await raw("/__qa/images/..%2Fcomments.ndjson")).status).toBe(400);
    expect((await raw(`/__qa/comments/${comment.id}`, { method: "DELETE" })).status).toBe(204);
    expect(await (await raw("/__qa/comments")).json()).toEqual([]);
    expect((await raw("/__qa/marks/f1", { method: "PUT", headers: json, body: '{"done":true}' })).status).toBe(200);
    expect(await (await raw("/__qa/marks")).json()).toEqual({ f1: true });
  });

  test("says the app is starting while it is down", async () => {
    const down = startProxy({ app: "news", round: 1, port: 0, upstream: { port: other }, store: openStore(join(dir, "round-1")), flowsFile: join(dir, "flows.json"), ports, apps: {}, overlay: "" });
    try {
      const page = await fetch(`http://localhost:${down.port}/admin`, { headers: { accept: "text/html" } });
      expect(page.status).toBe(503);
      const body = await page.text();
      expect(body).toContain("Starting");
      expect(body).toContain('<head><script src="/__qa/overlay.js"');
      expect((await fetch(`http://localhost:${down.port}/data.json`)).status).toBe(502);
    } finally {
      await down.stop(true);
    }
  });
});

test("the proxy fronts only an app on this machine", () => {
  const options = { app: "news", round: 3, port: 0, store: openStore(join(dir, "round-3")), flowsFile: join(dir, "flows.json"), ports: new Map<number, number>(), apps: {}, overlay: "" };
  expect(() => startProxy({ ...options, upstream: { host: "example.com", port: 80 } })).toThrow("only fronts an app on this machine");
});
