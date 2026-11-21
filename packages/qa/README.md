# @cms/qa

A tool for a manual QA round (M31, section 3.7 of `docs/REQUIREMENTS-v4.md`). It puts a proxy in front of each demo
that adds a comment overlay to every page, and keeps the comments in `qa/round-<n>/`. Nothing else in the repository
depends on it or knows about it: deleting this folder leaves everything as it was.

## How to run a QA round

1. Start the round from the repository root:

   ```
   bun packages/qa/src/cli.ts --round 1 news store restaurant
   ```

   The demos start as `bun scripts/demo.ts` starts them, moved 10000 ports up, and the proxies take the usual
   addresses: the list of demos at http://localhost:4000, and the demos at 4200, 4300 and 4400. Stop `bun run demo`
   first if it is running: the round won't start on ports in use. An app you already run elsewhere can be proxied
   too: `bun packages/qa/src/cli.ts --app reference --port 3000` serves it on port 3001.
2. Open a demo. The **QA** button (drag it aside if it covers something) or Alt+Shift+Q opens the panel.
3. **Flows** lists the route in `qa/flows.json`: start one from its link, and tick it when it's done.
4. **New comment** picks an element: hover, click, or Esc to cancel; "No element" leaves a note on the page as a
   whole. Write what you saw, choose its kind, severity and flow, paste or drop screenshots, and save. The URL, the
   editor screen, the element, the viewport, the color scheme and the console errors since load are kept with it.
5. **Comments** lists this app's comments: edit, delete, or "Go there" to see the element again.
6. Ctrl-C stops the demos and the proxies. Then write the report for triage:

   ```
   bun packages/qa/src/cli.ts report --round 1
   ```

   It goes to `qa/round-1/report.md`, grouped by app, flow, kind and severity. Commit `qa/round-1/` like any doc.

## Checks

`bun run test` here runs the proxy, store, report and modularity tests, then one Playwright test of the overlay
against an invented app. None needs a running demo.
