import { ASSET_TYPE, FRAGMENT_TYPE, regionOfFragment, type CmsConfig, type RegionDef } from "@cms/core";
import { EmptyState, Skeleton, ToastProvider, applyTheme, type EditorTheme, type ThemePreference } from "@cms/ui";
import { render } from "@solidjs/web";
import { createStore, Loading, Match, Show, Switch, createEffect, createMemo, createSignal, lazy, onSettled, snapshot, untrack } from "solid-js";
import type { EditorApi, EditorSession } from "./api";
import { AppShell, REDIRECTS, SCHEDULED } from "./shell/AppShell";
import { AssetDetail, AssetLibrary } from "./content/assets/AssetLibrary";
import { EntryList } from "./content/EntryList";
import { ScheduledList } from "./content/ScheduledList";
import { RedirectList } from "./content/RedirectList";
// The design system's stylesheet first, then this package's layout on top of it.
import "@cms/ui/styles.css";
import "./editor.css";
import { EntryForm } from "./content/EntryForm";
import { AboutPage } from "./content/AboutPage";
import { EnvProvider, useEnv, type EditorEnv } from "./shell/env";
import { regionUrl } from "./shell/regions";
import { PageEditor } from "./page-editor/PageEditor";
import { createRouter } from "./shell/router";
import { httpEditorApi } from "./calls";

export interface EditorOptions {
  config: CmsConfig;
  /** The server's API. By default, the host's editor routes under `basePath` (`editorRoutes` in @cms/host). */
  api?: EditorApi;
  /** Where the editor is mounted in the host app, e.g. "/admin". */
  basePath: string;
  /** The host route that serves the preview document. */
  previewUrl: string;
}

// The component gallery is only loaded when someone opens it.
const Gallery = lazy(() => import("@cms/ui/gallery"));

type Route =
  | { view: "pages" }
  /** An admin address that leads nowhere (SMALL-16). */
  | { view: "missing" }
  | { view: "gallery" }
  /** The site's layout: the home page (or the last page opened), with its first region selected (REGION-4). */
  | { view: "layout" }
  | { view: "page"; id: string }
  /** A fragment on the canvas: by itself, or as one instance on a page shows it. */
  | { view: "fragment"; id: string; within?: { page: string; instance: string } }
  | { view: "assets" }
  | { view: "scheduled" }
  | { view: "redirects" }
  | { view: "asset"; id: string }
  | { view: "list"; type: string }
  | { view: "entry"; type: string; id: string | null };

function parse(path: string): Route {
  if (path === "/_ui") return { view: "gallery" };
  if (path === "/layout") return { view: "layout" };
  if (path === "/assets") return { view: "assets" };
  if (path === "/scheduled") return { view: "scheduled" };
  if (path === "/redirects") return { view: "redirects" };
  const asset = /^\/assets\/([^/]+)$/.exec(path);
  if (asset) return { view: "asset", id: decodeURIComponent(asset[1]!) };
  const placed = /^\/pages\/([^/]+)\/fragments\/([^/]+)\/([^/]+)$/.exec(path);
  if (placed) return { view: "fragment", id: decodeURIComponent(placed[3]!), within: { page: decodeURIComponent(placed[1]!), instance: decodeURIComponent(placed[2]!) } };
  const fragment = /^\/fragments\/([^/]+)$/.exec(path);
  if (fragment) return { view: "fragment", id: decodeURIComponent(fragment[1]!) };
  const page = /^\/pages\/([^/]+)$/.exec(path);
  if (page) return { view: "page", id: decodeURIComponent(page[1]!) };
  const entry = /^\/content\/([^/]+)\/([^/]+)$/.exec(path);
  if (entry) return { view: "entry", type: entry[1]!, id: entry[2] === "new" ? null : decodeURIComponent(entry[2]!) };
  const list = /^\/content\/([^/]+)$/.exec(path);
  if (list) return { view: "list", type: list[1]! };
  if (path === "/fragments") return { view: "list", type: FRAGMENT_TYPE };
  return path === "" || path === "/" || path === "/pages" ? { view: "pages" } : { view: "missing" };
}

const THEME_KEY = "cms-theme";
const isPreference = (value: unknown): value is ThemePreference => value === "light" || value === "dark" || value === "system";
/** The last theme this browser used, so the right one is on screen before the server has answered. */
const rememberedTheme = (): ThemePreference => {
  const stored = localStorage.getItem(THEME_KEY);
  return isPreference(stored) ? stored : "light";
};

export function Editor(props: EditorOptions & { api: EditorApi }) {
  const router = createRouter();
  const [user, setUser] = createSignal<EditorSession["user"]>();
  const [theme, setThemeSignal] = createSignal<ThemePreference>(rememberedTheme());
  // A store, so a list that reads one preference isn't asked again when another one is written (a column's width).
  const [preferences, setPreferences] = createStore<Record<string, unknown>>({});
  const setPreference = (key: string, value: string | number | boolean | object) => {
    setPreferences((draft) => {
      draft[key] = value;
    });
    void props.api.savePreference(key, value);
  };
  const setTheme = (next: ThemePreference) => {
    setThemeSignal(next);
    localStorage.setItem(THEME_KEY, next);
    void props.api.savePreference("theme", next);
  };
  // The theme preference and the host's branding go onto the document, where every overlay can see them.
  createEffect(
    () => [theme(), props.config.editor.theme] as const,
    ([preference, branding]) => applyTheme(preference, branding as EditorTheme | undefined),
  );
  onSettled(() => {
    document.documentElement.classList.add("cms-document");
    void props.api.loadSession().then((session) => {
      setUser(session.user);
      setPreferences((draft) => {
        Object.assign(draft, session.preferences);
      });
      // The stored preference is the user's; the browser's copy only avoids a flash before this arrives.
      const stored = session.preferences.theme;
      if (isPreference(stored) && stored !== theme()) {
        setThemeSignal(stored);
        localStorage.setItem(THEME_KEY, stored);
      }
    });
    return router.dispose;
  });

  const route = createMemo(() => parse(router.path().slice(props.basePath.length)));
  // A string that changes whenever the view has to be built afresh.
  const key = () => JSON.stringify(route());
  /** KEEP-1: the page or fragment editor the address asks for. It is drawn apart from the other screens, and kept. */
  const editorRoute = createMemo(() => {
    const current = route();
    if (current.view === "page") return current;
    if (current.view === "fragment" && (current.within || !regionOfFragment(props.config, current.id))) return current;
    return undefined;
  });
  // The editor kept, by its route's key: the last one opened, until another is opened, it is let go, or it has been away
  // for longer than the config's keepEditorMinutes (KEEP-3).
  const [kept, setKept] = createSignal<string>();
  createEffect(
    () => (editorRoute() ? key() : undefined),
    (at) => {
      if (at !== undefined) setKept(at);
    },
  );
  const inFront = () => editorRoute() !== undefined && kept() === key();
  createEffect(
    () => [kept(), inFront()] as const,
    ([at, front]) => {
      if (at === undefined || front) return;
      const timer = setTimeout(() => setKept((now) => (now === at ? undefined : now)), (env.config.editor.keepEditorMinutes ?? 30) * 60_000);
      return () => clearTimeout(timer);
    },
  );
  const view = <T extends Route["view"]>(name: T) => {
    const current = route();
    return current.view === name ? (current as Extract<Route, { view: T }>) : undefined;
  };
  // The host's config, API and paths are what the editor was mounted with: they don't change while it lives,
  // so every screen can read them as plain values.
  const env: EditorEnv = {
    ...untrack(() => ({ config: props.config, api: props.api, basePath: props.basePath, previewUrl: props.previewUrl })),
    router,
    user,
    theme,
    setTheme,
    // Tracked by its key; given as plain data, since a preference is written whole and often sent back to the server.
    preference: (key) => {
      const value = preferences[key];
      return value !== null && typeof value === "object" ? snapshot(value) : value;
    },
    setPreference,
  };

  // An address for a type the site doesn't have (a list, an entry or a new one) says so, rather than listing nothing.
  const unknownType = () => {
    const type = view("list")?.type ?? view("entry")?.type;
    return type !== undefined && !props.config.types.has(type) && type !== FRAGMENT_TYPE ? type : undefined;
  };

  return (
    <EnvProvider value={env}>
      <ToastProvider>
        <div class="cms-ui cms-app">
          <Show when={editorRoute() ? undefined : key()} keyed>
            {(_key) => (
              <Switch
                fallback={
                  <AppShell current={view("scheduled") ? SCHEDULED : view("redirects") ? REDIRECTS : view("assets") || view("asset") ? ASSET_TYPE : (view("list")?.type ?? view("entry")?.type ?? null)}>
                    <Switch fallback={<EntryList />}>
                      <Match when={view("scheduled")}>
                        <ScheduledList />
                      </Match>
                      <Match when={view("redirects")}>
                        <RedirectList />
                      </Match>
                      <Match when={view("assets")}>
                        <AssetLibrary />
                      </Match>
                      <Match when={view("asset")}>{(asset) => <AssetDetail id={asset().id} />}</Match>
                      <Match when={unknownType()}>{(type) => <UnknownType type={type()} />}</Match>
                      <Match when={view("missing")}>
                        <UnknownType />
                      </Match>
                      <Match when={view("list")}>{(list) => <EntryList type={list().type} />}</Match>
                      <Match when={view("entry")}>
                        {(entry) => (
                          // ABOUT-1: a page or a fragment is edited on its canvas; its second screen is About.
                          <Show when={entry().id && (props.config.pages.has(entry().type) || entry().type === FRAGMENT_TYPE) ? entry().id : null} fallback={<EntryForm type={entry().type} id={entry().id} />} keyed>
                            {(id) => <AboutPage type={entry().type} id={id} />}
                          </Show>
                        )}
                      </Match>
                    </Switch>
                  </AppShell>
                }
              >
                <Match when={view("fragment") && regionOfFragment(props.config, view("fragment")!.id)}>{(region) => <RegionRedirect region={region()} />}</Match>
                <Match when={view("layout")}>
                  <Show when={[...props.config.regions.values()][0]} fallback={<AppShell current={null}><EmptyState title="No editable layout" description="This site's header and footer are set in code, so there's nothing to edit here." /></AppShell>}>
                    {(region) => <RegionRedirect region={region()} />}
                  </Show>
                </Match>
                <Match when={view("gallery")}>
                  <Loading>
                    <Gallery theme={theme()} onTheme={setTheme} />
                  </Loading>
                </Match>
              </Switch>
            )}
          </Show>
          <Show when={kept()} keyed>
            {(at) => {
              const opened = JSON.parse(at) as Extract<Route, { view: "page" | "fragment" }>;
              return (
                <div class="cms-kept" data-away={inFront() ? undefined : ""} inert={inFront() ? undefined : true}>
                  <PageEditor id={opened.id} within={opened.view === "fragment" ? opened.within : undefined} away={!inFront()} onGone={() => setKept(undefined)} />
                </div>
              );
            }}
          </Show>
        </div>
      </ToastProvider>
    </EnvProvider>
  );
}

/** A layout region is never shown on its own (PREVIEW-3, REGION-4): its own address leads to it on a page that draws it. */
function RegionRedirect(props: { region: RegionDef }) {
  const env = useEnv();
  const [nowhere, setNowhere] = createSignal(false);
  onSettled(() => {
    void regionUrl(env, untrack(() => props.region)).then((url) => {
      if (url) env.router.navigate(url, { replace: true });
      else setNowhere(true);
    });
  });
  return (
    <AppShell current={null}>
      <Show when={nowhere()} fallback={<Skeleton lines={4} />}>
        <EmptyState title={`The ${props.region.label.toLowerCase()} isn't used on any page`} description="It can be edited once a page displays it." />
      </Show>
    </AppShell>
  );
}

/** Mounts the editor into the host app. Returns a function that unmounts it. */
export function mountEditor(root: HTMLElement, options: EditorOptions): () => void {
  // The editor owns its document: it fills the viewport and scrolls inside its own panels.
  document.documentElement.classList.add("cms-document");
  root.classList.add("cms-root");
  // The server's frame (NAV-3) goes in the same task as the editor arrives: no frame is painted in between.
  root.replaceChildren();
  return render(() => <Editor {...options} api={options.api ?? httpEditorApi(options.basePath)} />, root);
}

/** What an address for a type the site doesn't have shows, or one that leads nowhere (SMALL-16). */
function UnknownType(props: { type?: string }) {
  const env = useEnv();
  return (
    <EmptyState title="This page doesn't exist." description={props.type === undefined ? "Nothing in the editor is at this address." : `This site has no content called "${props.type}".`}>
      <a class="cms-button" data-variant="secondary" {...env.router.link(env.basePath)}>
        Back to pages
      </a>
    </EmptyState>
  );
}
