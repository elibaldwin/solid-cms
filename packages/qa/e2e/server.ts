import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildOverlay, startProxy } from "../proxy/proxy";
import { openStore } from "../src/store";

// An invented app behind the proxy, for the overlay's browser test. Its policy is strict, so the test also shows the
// proxy relaxing it just enough.
const dir = process.env.QA_E2E_DIR!;
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Upstream</title><link rel="stylesheet" href="/app.css"></head>
<body><main><h1>An invented app</h1><section data-block="hero" aria-label="Hero"><p>Some text</p><button type="button" data-action="go">Go</button></section>
<iframe src="/frame" title="Preview"></iframe>
<button type="button" data-open>Open the dialog</button>
<dialog aria-label="A modal"><p id="an-element-whose-id-is-long-enough-to-run-past-the-panel-edge-if-nothing-wrapped-it">Inside the dialog</p><button type="button" data-close>Close</button></dialog></main>
<script nonce="page">document.querySelector("button").addEventListener("click", () => (document.title = "clicked")); document.querySelector("[data-open]").addEventListener("click", () => document.querySelector("dialog").showModal()); document.querySelector("[data-close]").addEventListener("click", () => document.querySelector("dialog").close()); console.error("upstream failed on load:", 42);</script>
</body></html>`;
const FRAME = '<!doctype html><html><head><title>Frame</title></head><body><p data-frame-block="1">Inside</p><script nonce="page">console.warn("a warning in the frame")</script></body></html>';
const POLICY = "default-src 'self'; script-src 'self' 'nonce-page'; style-src 'self'";

const upstream = Bun.serve({
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/app.css") return new Response("body { font: 16px system-ui; margin: 2rem; } iframe { width: 300px; height: 120px; }", { headers: { "content-type": "text/css" } });
    const body = pathname === "/frame" ? FRAME : pathname === "/" ? PAGE : null;
    if (!body) return new Response("Not found", { status: 404 });
    return new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": POLICY } });
  },
});
writeFileSync(join(dir, "flows.json"), JSON.stringify({ flows: [
  { id: "try-it", app: "demo", title: "Try the button", start: "/", steps: ["Press Go."] },
  // Round 1's flow titles were long: the flow menu is as wide as its longest option (QAT-2).
  { id: "a-long-one", app: "demo", title: "A flow whose title is long enough that its option in the flow menu is wider than the whole panel is", start: "/", steps: ["Read it."] },
] }));
const port = Number(process.env.QA_E2E_PORT);
const ports = new Map([[upstream.port!, port]]);
startProxy({ app: "demo", round: 1, port, upstream: { port: upstream.port! }, store: openStore(join(dir, "round-1")), flowsFile: join(dir, "flows.json"), ports, apps: { demo: `http://localhost:${port}` }, overlay: await buildOverlay() });
