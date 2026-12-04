# Solid 2.0 notes

Facts confirmed against the official docs or the installed packages (solid-js 2.0.2, @solidjs/web 2.0.2, @solidjs/vite-plugin 3.0.1), plus gotchas hit in this repo. Add to this file whenever something new is confirmed.

## Where to look first

- `node_modules/solid-js/CHEATSHEET.md`: every primitive, and "What changed from 1.x" at the end. It matches the installed version.
- `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`: one section per dev diagnostic code. A coded warning is a defect, never noise.
- `node_modules/@solidjs/web/skills/server-components/SKILL.md`: server components and slots.
- `node_modules/@solidjs/vite-plugin/README.md`: start mode, `serverFunctions`, deployment contract, testing posture.
- https://docs.solidjs.com/llms.txt indexes the docs. Any page is Markdown at its URL plus `.md`.
- In a workspace package these live under that package's own `node_modules` (Bun's isolated installs), e.g. `apps/reference/node_modules/solid-js`.

## Packages

- `solid-js/web` is now `@solidjs/web`. `solid-js/store` is part of `solid-js`. `@solidjs/vite-plugin` replaces `vite-plugin-solid`.
- tsconfig: `"jsx": "preserve"`, `"jsxImportSource": "@solidjs/web"`.
- SolidStart is not used. The plugin's start mode (`solid({ start: true, ssr: true })`) generates the entries around `src/App.tsx` and `src/Document.tsx`.
- A component library ships JSX source under a `solid` export condition, so the app compiles it for its own target (DOM, SSR or hydratable). Workspace packages need the same condition and must be listed in the app's `package.json`.

## Reactivity rules that differ from 1.x

- Writes are staged: `setX(1); x()` returns the old value until the microtask or `flush()`. Tests call `flush()` before asserting. There is no `batch`.
- `createEffect(compute, apply)` takes two functions. The one-argument form is an error.
- Stores are written through a draft: `setStore(s => { s.a.b = 1 })`. No path setters, no `produce`. `reconcile(data, "id")(draft.list)` runs against a draft.
- Props are never destructured. Call sites pass values, not accessors.
- No reactive reads at the top of a component body, and no signal or store writes there, in a memo, or in an effect's compute. `untrack` is not a fix for `STRICT_READ_UNTRACKED`.
- `onMount` is `onSettled` (return the cleanup). `Suspense`/`ErrorBoundary`/`SuspenseList` are `Loading`/`Errored`/`Reveal`. `Index` is `<For keyed={false}>`.
- `createResource` is gone: return a promise from `createMemo` or `createStore(fn)` and read it under `<Loading>`.
- `mergeProps`/`splitProps`/`unwrap` are `merge`/`omit`/`snapshot`. `<Ctx value={v}>` is the provider.
- `classList`, `use:`, `on:`, `attr:`, `bool:` are compile errors. Use `class={{ a: cond }}` and `ref={directive(args)}`.
- `dynamic(() => Comp)` from `@solidjs/web` replaces `<Dynamic>` (deprecated but still exported).
- Module scope is shared by every request on the server. Create state inside components or providers.

## SSR and hydration

- `renderToString` is synchronous and renders `Loading` fallbacks. `renderToStream` streams, and awaiting it gives the settled HTML. `renderToStringAsync` is gone.
- Hydratable output carries `_hk` attributes on elements and `<!--$-->…<!--/-->` markers around dynamic text. Text is split by those comments, so assert on elements, not on a whole sentence.
- `<NoHydration>` (from `solid-js`) renders its children with no hydration keys or serialized state, and the client skips that subtree.
- `<Hydration id="x">` re-enables hydration inside a `NoHydration` region under a new id namespace. The client hydrates that root alone with `hydrate(() => <C />, el, { renderId: "x" })`. This is the documented islands shape.
- `clientOnly(() => import("./X"))` renders a fallback on the server and loads the component after hydration.
- `isServer` is a build-time constant from `@solidjs/web`.
- Server functions: `"use server"` as the first statement of a function, or at the top of a module. Enabled by `serverFunctions: true`. During SSR the call runs in-process. From the browser it is a POST to `/_server/data/<id>`.
- Server components: a `"use server"` function that returns a template. The browser gets the markup and never the code. Client parts go in through typed slots (`Slot` from `@solidjs/web/frames`). Enabled by `serverFunctions: { components: true }`. Not yet used here; a candidate for RENDER-3/4.
- `import "server-only"` fails the build when the module reaches a client bundle.

## Islands (confirmed in M1)

- `hydrate(fn, element, { renderId })` gathers only nodes whose `_hk` starts with `renderId`, anywhere under `element`. The container can be any ancestor, so an island needs no wrapper. Render ids must be prefix-free (we use `<blockId>:`).
- On the client, `<NoHydration>` returns `undefined` while hydrating and never reads its children. The parent insert then leaves the server nodes in place.
- A root hydration (`hydrate(fn, document)` with no `renderId`) gathers every `_hk` node, islands included, and warns "unclaimed server-rendered node(s)". Don't mix a hydrated document root with islands.
- `hydrate` can't be called from `onSettled`: it flushes, and `flush()` isn't re-entrant there. Call it from the client entry.
- Async memo values are serialized into the HTML unless the memo is created under `NoHydration`.
- Server `lazy` knows about `NoHydration`: no `modulepreload` for the component's own chunk there, but its imported chunks are still preloaded.
- For hydrated `lazy` components the server writes `_$HY.r["_assets"]`, a hydration-key-to-chunk map, and `hydrate` loads those modules before it starts. The compiler passes the module URL to `lazy` when it sees `lazy(() => import("./X"))`.
- Dev and prod SSR emit different comment markers and key numbering. Compare HTML within one build mode only.
- Server output is not byte-stable: the comment markers around a `lazy` component depend on whether it had already loaded when the page rendered. Compare HTML with comments stripped.
- Server function arguments are sent as JSON by default. An object with an `undefined` value is rejected ("not JSON-serializable"); leave the key out.
- Start-mode middleware is `(event, next) => Response` (`StartMiddleware` from `@solidjs/vite-plugin`), set with `start: { middleware }`. It fronts page renders and server-function calls alike, and `event.locals` is visible to server functions through `getRequestEvent()`.
- `parseCookieHeader` and `serializeCookie` come from `@solidjs/web`. There is no session API; a session is a signed cookie you compose.
- `dynamic(() => maybeComponent)` gives a stable component for a source that may change or be absent; a lazy component under it needs a `<Loading>` boundary.
- An authored `render` may return a `Response`, which is how a page gets its own status and headers.
- Authored entries: `src/entry-server.tsx` exports `render(request, context)` and may be async and return a string. Pass `virtual:solid-manifest` as `manifest` to `renderToStream`, and put `context.clientEntry` in your own script tag.
- Enumerated ARIA attributes take strings (`aria-expanded={open() ? "true" : "false"}`), not booleans.
- `const` type parameters make array literals `readonly`, which then fail a mutable-array constraint and silently fall back to the constraint.

## Client rendering from a store (confirmed in M3)

- `children(() => <Comp />)` resolves a component's output to its DOM nodes. `.toArray()` lists them, and returning the accessor itself inserts them. This is how block roots are captured without wrappers.
- A props object can be built by hand with getters (`Object.defineProperty(props, name, { get })`) and passed to `createComponent`. Reads through it are tracked like any other prop read.
- A store setter that returns a value replaces state with it. Wrap calls whose result you don't want stored: `setStore((draft) => { applyOp(draft, op); })`.
- A per-item renderer that only runs once is better written as a plain function called from the `<For>` or `mapArray` callback than as a component. The lint rules treat every component's props as reactive and reject early returns.
- `untrack` is right for values that never change for an object's lifetime (a block's id and type). It is not a way to silence a warning.
- `render()` requires a `<Loading>` boundary above async reads, lazy components included. Calling `lazyComp.preload()` first makes the following render synchronous.
- `<Show keyed>` passes the raw value and re-creates its child when the value changes. That is the simplest way to re-mount a view per id.
- `snapshot(store)` gives the plain data for sending to a server function. It reads without tracking: a memo that only snapshots never re-runs. Use `snapshot(deep(store))` when the memo must follow nested changes.
- Reading a store straight after writing it returns the old value, inside the same function too. Compute from the value you just wrote, not from the store.
- Code that keeps a reference to a nested store object must have that object updated in place. Assigning a new object to the parent key leaves the kept reference pointing at the old one.
- Inside a store setter, objects read from the draft are only good until the setter returns. Anything kept (an undo entry holding a removed item) must be copied to plain data first.
- `<Show when={n} keyed>{(value) => …}</Show>` re-creates its child whenever `n` changes, and the child function must declare its parameter. A counter in a store makes a cheap "rebuild this subtree" switch.
- A list of inputs rendered with `<Repeat>` (by position) keeps each input, and its focus, while the list's items are replaced. `<For>` keyed by identity would re-create them.
- Server functions declared in a `"use server"` module can be passed around as an object (`import * as api from "./server/editor"`).

## Build and deploy

- `vite build` writes `dist/client` and `dist/server/server.js`, which exports `handleRequest(request)` and a default `{ fetch }`. `start: { nodeServer: true }` also writes `dist/server/node.js`, which serves the static files and listens on `PORT`.
- The island-only client baseline is 61 kB (23.6 kB gzip): the Solid runtime chunk plus the entry.

## Testing

- Vitest with the plugin compiles tests for the client. Set `environment: "jsdom"` yourself. A project with `environment: "node"` gets the server build.
- Confirmed: with `solid({ ssr: true })` and Vitest projects, a `node` project renders with `renderToString` from the server build while a `jsdom` project in the same config tests the browser build (`packages/solid/vitest.config.ts`).
- `@solidjs/diagnostics` has `captureArtifact`, `expectNoDiagnostics` and `expectRerunBudget` for asserting on diagnostics and re-runs.
- Lint: `eslint-plugin-solid/configs/v2` through oxlint's `jsPlugins`.

## Gotchas hit here

- One client build shares chunks between everything in it. Code only the editor used was hoisted into the chunk published pages load. Separate Vite environments are the fix (DECISIONS 0015).
- When any plugin defines a `buildApp` hook, Vite no longer builds the environments that hook doesn't build. Check `environment.isBuilt` and build the rest.
- The dev server can hold two copies of a module (page render and server functions load separately), so `instanceof` on your own error classes fails. Check by shape (`isValidationError`).
- JSONB does not keep object key order (it sorts by key length, then bytes). Anything whose output depends on key order, like compiled CSS, has to sort for itself.
- Server and client write inline styles in different declaration orders, and form values as attribute versus property. Compare DOM through a canonical form.

- The default Node on this machine (22.13) is too old for `oxlint.config.ts` (needs 22.18) and for jsdom 31's undici. Vite, Vitest and oxlint therefore run on Bun (`bun --bun`). See DECISIONS 0002.
- Vitest's default `forks` pool does not start under Bun. `pool: "threads"` works.
- oxlint prints nothing at all when the run is clean.

## UI libraries and Solid 2.0 (checked 2026-11-19, for `@cms/ui`)

- **None of the Solid headless libraries run on 2.0 yet.** `@kobalte/core` 0.13.14 pins `solid-js ^1.9.8`; `@ark-ui/solid` (through `@zag-js/solid`), `corvu` and `lucide-solid` allow 1.x in their peer ranges and import what 2.0 removed: the `solid-js/web` and `solid-js/store` subpaths, `mergeProps`, `splitProps`, `onMount`, one-argument `createEffect`. Re-check before adding any Solid UI dependency: the test is whether it imports from `solid-js/web`.
- **What works instead:** framework-free packages. `@floating-ui/dom` positions things; `lucide` exports each icon as data (`[tag, attrs][]`), which a ten-line `<Icon>` draws.
- **The platform does most of a headless library's job now.** `popover="auto"` gives the top layer, Escape, click-outside and focus return; a button with `popovertarget` toggles it without the reopen-on-click problem. `<dialog>.showModal()` gives the focus trap and inert background. Because top-layer elements stay where they are in the DOM, they inherit custom properties and need no `<Portal>`.
- `showPopover()` throws if called while the browser is showing or hiding another popover, which is exactly when focus returns to a trigger. Anything shown on focus (a tooltip) must defer to a later task and tolerate the throw.
- A page-level `keydown` handler that calls `preventDefault()` on Escape stops popovers from closing. Check for an open popover or dialog first.
- jsdom has no popover or dialog top layer, so `@cms/ui` is tested in a real browser, on the gallery page.

## More gotchas (M12)

- `innerHTML` is refused by the lint rules, even for static data. Build nodes with `createElementNS` in an effect.
- Enumerated attributes take strings: `spellcheck="false"`, not `spellcheck={false}` (which removes the attribute).
- Reading `props.x` inside a `ref` callback is an untracked read (`STRICT_READ_UNTRACKED`). Keep the element in a variable and read props in an effect.
- An effect's apply function (the second argument) must not read signals either. To update state from its previous value there, use the setter's function form: `setTab((tab) => …)`.
- A helper called inside a `<For>` callback with a reactive argument (`link(…, props.current === id)`) evaluates it once. Pass an accessor and read it in the JSX.
- `<Show when={props.children}>{props.children}</Show>` creates the children twice. Resolve them once with `children(() => props.children)`.
- A value that isn't reactive (localStorage) can't drive `disabled`. Mirror it into the store when it changes.
- `indeterminate` is a property with no attribute: set it from an effect.
- A side-effect import (`import "./styles.css"`) in a module of a package marked side-effect-free is dropped by the production build when only that module's re-exports are used. Dev keeps it, so only the built app shows it. List the module in `sideEffects`, and have the app's entry import the stylesheet too.
- Vite's built entry doesn't load its own CSS: the document has to link what the manifest lists for the entry and for the chunks it imports (`adminEntries().editorCss`), dependencies first.
- A function passed to a non-JSX call (`startDrag(…, () => props.x)`) trips the reactivity lint when it reads props. Keep such callbacks free of reactive reads (look the value up from plain data).
- An effect's apply function may return only a cleanup function or nothing. An arrow with an expression body that happens to return a value (`(v) => setX(v)`) halts the reactive system with "invalid cleanup value". Use a block body.
- A text box whose value is committed on `change` (a CSS value, a hex color) must keep what is being typed in a draft signal: binding `value` straight to the committed value lets any re-run of the template write it back over the typing (`UNCOMMITTED_INPUT_OVERWRITTEN`). `CommitInput` in `@cms/ui` does this.
- Chromium may report a computed keyword in another spelling than the one authored (`align-items: flex-end` came back as `flow-end` in 159). Assert computed keywords loosely and the compiled CSS exactly.

## `lazy` on the server (M14)

- The Vite plugin rewrites a literal `lazy(() => import("./x"))` to pass the module's URL as a third argument. On the server, every render of such a component asks the client manifest for that module's assets, even under `<NoHydration>` (for its CSS and preloads), and logs `Asset manifest returned no client assets for module …` with `console.error` when the module isn't in the client build. Production builds log it too.
- `lazy(load)` where `load` is a variable gets no module URL. Under `<NoHydration>` it then does no asset lookup at all and just waits for the module. That is what `deferred()` in `@cms/solid` is. Outside `<NoHydration>` a `lazy` without a URL falls back to a `$$moduleUrl` export of the loaded module, so islands must use the literal form.
- A server `lazy` exposes `.moduleUrl` (a string only when the build injected one) and `.preload`.
- Bun can run a module that imports `lazy` from `solid-js`, but not one that imports a `.tsx` Solid component: its JSX transform looks for `jsxDEV` in `@solidjs/web`. Anything the CLI loads has to keep components behind `import()`.

## Context, realms and timing (M14, rich text)

- `useContext` throws when there is neither a provider nor a default, and an explicit `undefined` default counts as none. A context that may be absent gets `createContext<T | null>(null)`.
- A provider is one more owner. Wrapping an island's component in one on the server shifts its hydration keys, so the client has to hydrate the same tree: `createComponent(Context, { value, get children() { … } })`.
- `<Match when={x}>{(value) => use(value())}</Match>` reads the accessor untracked (STRICT_READ_UNTRACKED). Read the source inside the JSX expression instead.
- The server-function codec accepts plain JSON only, and "plain" means this window's `Object`. An object made in an iframe has another prototype: copy it with a JSON round trip first.
- An effect whose compute returns a fresh array or object applies every time the compute re-runs, whether or not what is in it changed.
- oxlint's Solid rules treat any parameter named `props` as reactive, in plain TypeScript too.

## Props that are objects, and writes that wait (M14, menus)

- `prop={{ a: x, b: signal() }}` makes a new object every time `signal()` changes. Everything downstream that reads `props.prop.a` then re-runs, though `a` didn't change. When what re-runs is an async memo (a picker's search), the write that caused it is held until the request settles: the screen is a round trip behind, and a read of the store just after the write returns the old value. Build such an object once, with a getter for the part that changes: `{ a: x, get b() { return signal(); } }`.
- A store setter given its own proxies back in a new order (`draft.list = [draft.list[2], draft.list[0]]`) shows the new order and snapshots the old. Give it plain copies.
- `flush()` applies staged writes at once, which an event handler needs when the next event may arrive before the scheduler's own flush.

## Found while building fragments (M15)

- An object spread reads every property it copies. `{ ...context, more }`, where `context` has a getter over a store or signal, is a reactive read at that point: untracked if it runs in a `<Show>` callback, and frozen at the value it had then. Write the copied properties out, and keep the live one a getter.
- A reactive list from `mapArray` handed to `<Show>` as plain children (`<Show when={…}>{list()}</Show>`) is read by `<Show>` untracked (`STRICT_READ_UNTRACKED`). Return a `createMemo` that chooses between the list and its fallback instead.
- A prop that is an inline `async` arrow (`onCreate={async () => …}`) trips the lint rule against async tracked scopes. Name the function outside the JSX.

## Found while building M22

- A write that an async read depends on is held back from plain reads until that read settles, even from code outside any reactive scope, such as a timer. The editor's session read its document with `snapshot(state.doc)` 100 ms after an edit. When the edit was a picked asset that the field then looked up, a slow lookup meant the session saw the old document, decided no references had changed, and never asked the server to resolve the new one. A setter's draft holds every staged write: code that must see the latest value reads it there (`setState((draft) => { copy = JSON.parse(JSON.stringify(draft.doc)) })`). `apps/reference/e2e/assets.spec.ts` slows the lookup to keep this covered.

- **An async memo that reads a form value holds back every write to that value** until it resolves (M33). A RefPicker that looked up labels in a memo keyed on the field's value made a reordered menu publish in its old order. Keep lookups for display off the value's path: an effect that fills a store.

## A large value read once (M75)

- Solid's development build warns `HUGE_FAN_IN` when one computation tracks more than 2,000 values. Passing `groups={derive(props.list)}` compiles to a getter: every computation that reads `props.groups` derives it again and subscribes to every field the derivation read.
- `createMemo(() => derive(snapshot(props.value)))` tracks only `props.value` itself. Use it for a value the page editor can't change, such as other entries' fields from a query. Also use it for one the editor only ever replaces whole: a JSON field's edit, its undo and a reload all write a new value at the prop's own path (`applyOp`'s `setAt`). The memo derives once, and each reader reads the memo.
- `snapshot(deep(x))` still subscribes to every record it reaches, so it is no help against the warning.

