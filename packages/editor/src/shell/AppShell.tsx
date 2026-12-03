import { ASSET_TYPE } from "@cms/core";
import { Button, Icon, Menu, fullText, type IconNode, type MenuItem } from "@cms/ui";
import type { JSX } from "@solidjs/web";
import { ChevronRight, ChevronsUpDown, LayoutTemplate, LogOut, Monitor, Moon, Palette, Sun } from "@cms/ui/icons";
import { For, Show, createEffect, createSignal, onSettled } from "solid-js";
import type { PageSummary } from "../api";
import { CommandPalette, ShortcutsDialog, type Command } from "./CommandPalette";
import { useEnv } from "./env";
import { editorKeys, keysOf } from "./keys";
import { NAV_FOLDED_KEY, navGroups, REDIRECTS, SCHEDULED, type NavGroup } from "./frame";
import { typeListLabel } from "./labels";
import { editRegionLabel, regionUrl } from "./regions";

export { REDIRECTS, SCHEDULED };

/** The host's mark and name, or the default ones. */
export function Brand() {
  const env = useEnv();
  const theme = () => env.config.editor.theme;
  return (
    <span class="cms-brand">
      <Show when={theme()?.logo} fallback={<span class="cms-brand-mark" aria-hidden="true"><Icon icon={LayoutTemplate} /></span>}>
        {(logo) => <img class="cms-brand-logo" src={logo()} alt="" />}
      </Show>
      <span class="cms-brand-name">{theme()?.productName ?? "CMS"}</span>
    </span>
  );
}

/** The frame around the list and form screens: the content navigation on the left, the screen on the right. */

export function AppShell(props: { current: string | null; children: JSX.Element }) {
  const env = useEnv();
  // ⌘K here goes places: every page, every list, assets and what is scheduled, and the editor's theme.
  const [palette, setPalette] = createSignal(false);
  const [shortcuts, setShortcuts] = createSignal(false);
  const [pages, setPages] = createSignal<PageSummary[]>([]);
  const openPalette = async () => {
    setPages(await env.api.listPages());
    setPalette(true);
  };
  const commands = (): Command[] => {
    const go = (label: string, url: string, keywords?: string): Command => ({ id: url, group: "Go to", label, ...(keywords ? { keywords } : {}), run: () => env.router.navigate(url) });
    return [
      go("All pages", env.basePath),
      go("Assets", `${env.basePath}/assets`),
      go("Scheduled", `${env.basePath}/scheduled`),
      go("Redirects", `${env.basePath}/redirects`, "old addresses moved pages"),
      ...[...env.config.pages.keys()].map((name) => ({ ...go(typeListLabel(env.config, name), `${env.basePath}/content/${name}`, "list pages"), detail: "Pages" })),
      ...structured().map((def) => ({ ...go(typeListLabel(env.config, def.name), `${env.basePath}/content/${def.name}`, "list content"), ...(def.group ? { detail: def.group } : {}) })),
      ...pages().map((page) => ({ ...go(page.title || "Untitled", `${env.basePath}/pages/${encodeURIComponent(page.id)}`), ...(page.path ? { detail: page.path } : {}) })),
      // A layout region is selected on the page last opened that draws it, or else the home page (REGION-4).
      ...[...env.config.regions.values()].map(
        (region): Command => ({
          id: `region-${region.name}`,
          group: "Action",
          label: editRegionLabel(region),
          keywords: "layout region every page",
          run: () => {
            void regionUrl(env, region).then((url) => {
              if (url) env.router.navigate(url);
            });
          },
        }),
      ),
      ...(["light", "dark", "system"] as const).map((theme): Command => ({ id: `theme-${theme}`, group: "Theme", label: theme === "system" ? "Match the system" : `${theme[0]!.toUpperCase()}${theme.slice(1)} theme`, run: () => env.setTheme(theme) })),
      { id: "shortcuts", group: "Help", label: "Keyboard shortcuts", shortcut: keysOf("help"), run: () => setShortcuts(true) },
    ];
  };
  createEffect(
    () => true,
    () => {
      const onKey = editorKeys({ palette: () => void openPalette(), help: () => setShortcuts(true) });
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    },
  );
  // Assets have a screen of their own.
  const structured = () => [...env.config.types.values()].filter((def) => !env.config.pages.has(def.name) && def.name !== ASSET_TYPE);
  const link = (to: string, label: string, icon: IconNode, current: () => boolean) => (
    <a class="cms-nav-link" aria-current={current() ? "page" : undefined} {...env.router.link(to)}>
      <Icon icon={icon} />
      <span class="cms-truncate" ref={fullText()}>
        {label}
      </span>
    </a>
  );
  // Which groups of types this person folded (GROUP-2), kept with their preferences; the browser's copy lets the
  // frame drawn before the editor loads fold them too.
  const copy = (() => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(NAV_FOLDED_KEY) ?? "[]");
      return Array.isArray(kept) ? (kept as string[]) : [];
    } catch {
      return [];
    }
  })();
  const folded = (): string[] => {
    const kept = env.preference("nav.folded");
    return Array.isArray(kept) ? (kept as string[]) : env.user() ? [] : copy;
  };
  createEffect(folded, (names) => {
    try {
      localStorage.setItem(NAV_FOLDED_KEY, JSON.stringify(names));
    } catch {}
  });
  const fold = (name: string) => env.setPreference("nav.folded", folded().includes(name) ? folded().filter((each) => each !== name) : [...folded(), name]);
  const nav = () => navGroups(env.config, env.basePath);
  // A heading that folds the items under it: Pages, and each group of types (TYPES-1, GROUP-2).
  const group = (each: NavGroup) => (
    <div class="cms-nav-group" data-nav-group={each.id}>
      <h2 class="cms-nav-heading">
        <button type="button" class="cms-nav-fold" aria-expanded={folded().includes(each.id) ? "false" : "true"} onClick={() => fold(each.id)}>
          <Icon icon={ChevronRight} size="sm" />
          <span class="cms-caps cms-truncate" ref={fullText()}>
            {each.name}
          </span>
        </button>
      </h2>
      <Show when={!folded().includes(each.id)}>
        <div class="cms-nav-group-items">
          <For each={each.items}>{(item) => link(item.href, item.label, item.icon, () => props.current === item.current)}</For>
        </div>
      </Show>
    </div>
  );
  const account = (): MenuItem[] => [
    { heading: "Theme" },
    { label: "Light", icon: Sun, checked: env.theme() === "light", onSelect: () => env.setTheme("light") },
    { label: "Dark", icon: Moon, checked: env.theme() === "dark", onSelect: () => env.setTheme("dark") },
    { label: "Match system", icon: Monitor, checked: env.theme() === "system", onSelect: () => env.setTheme("system") },
    { separator: true },
    { label: "Design system", icon: Palette, onSelect: () => env.router.navigate(`${env.basePath}/_ui`) },
    { label: "Sign out", icon: LogOut, onSelect: () => location.assign(`${env.basePath}/logout`) },
  ];
  return (
    <div class="cms-shell">
      <div class="cms-sidebar">
        <a class="cms-sidebar-brand" {...env.router.link(env.basePath)}>
          <Brand />
        </a>
        <nav class="cms-nav" aria-label="Content">
          {group(nav().pages)}
          <Show when={nav().items.length > 0}>
            <div class="cms-nav-items">
              <For each={nav().items}>{(item) => link(item.href, item.label, item.icon, () => props.current === item.current)}</For>
            </div>
          </Show>
          <For each={nav().groups}>{(each) => group(each)}</For>
        </nav>
        <Menu
          label="Account"
          placement="top-start"
          items={account()}
          trigger={(trigger) => (
            <Button variant="ghost" class="cms-account" iconEnd={ChevronsUpDown} {...trigger}>
              <span class="cms-avatar" aria-hidden="true">
                {(env.user()?.id ?? "?").charAt(0).toUpperCase()}
              </span>
              <span class="cms-account-name">{env.user()?.id ?? "Account"}</span>
            </Button>
          )}
        />
      </div>
      <main class="cms-main">{props.children}</main>
      <CommandPalette open={palette()} commands={commands} onClose={() => setPalette(false)} />
      <ShortcutsDialog open={shortcuts()} onClose={() => setShortcuts(false)} />
    </div>
  );
}

/** A list or form screen's top: its title, what it is, and its actions. */
/**
 * A form's head (FILL-2): the back link, the heading, the status and the actions stay at the top of the page while what
 * is below scrolls under them. A field brought into view, by the keyboard or a problem's link, lands below the head.
 */
export function PageHead(props: { children: JSX.Element }) {
  let head: HTMLDivElement | undefined;
  onSettled(() => {
    const main = head?.closest<HTMLElement>(".cms-main");
    if (!head || !main) return;
    const observer = new ResizeObserver(() => (main.style.scrollPaddingBlockStart = `${head!.offsetHeight}px`));
    observer.observe(head);
    return () => {
      observer.disconnect();
      main.style.scrollPaddingBlockStart = "";
    };
  });
  return (
    <div ref={head} class="cms-page-head">
      {props.children}
    </div>
  );
}

export function PageHeader(props: { title: string; description?: string; back?: { label: string; to: string }; children?: JSX.Element }) {
  const env = useEnv();
  return (
    <header class="cms-page-header">
      <div class="cms-page-heading">
        <Show when={props.back}>
          {(back) => (
            <a class="cms-back" {...env.router.link(back().to)}>
              ← {back().label}
            </a>
          )}
        </Show>
        <h1 class="cms-h1">{props.title}</h1>
        <Show when={props.description}>
          <p class="cms-muted">{props.description}</p>
        </Show>
      </div>
      <div class="cms-page-actions">{props.children}</div>
    </header>
  );
}
