import { ASSET_TYPE, labelOf } from "@cms/core";
import { Button, Icon, Menu, type IconNode, type MenuItem } from "@cms/ui";
import type { JSX } from "@solidjs/web";
import { CalendarClock, ChevronsUpDown, Database, FileText, Images, LayoutTemplate, LogOut, Monitor, Moon, Palette, Settings2, Sun } from "@cms/ui/icons";
import { For, Show } from "solid-js";
import { useEnv } from "./env";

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
/** The `current` of the Scheduled screen, which lists no one type. */
export const SCHEDULED = "#scheduled";

export function AppShell(props: { current: string | null; children: JSX.Element }) {
  const env = useEnv();
  // Assets have a screen of their own.
  const structured = () => [...env.config.types.values()].filter((def) => !env.config.pages.has(def.name) && def.name !== ASSET_TYPE);
  const link = (to: string, label: string, icon: IconNode, current: () => boolean) => (
    <a class="cms-nav-link" aria-current={current() ? "page" : undefined} {...env.router.link(to)}>
      <Icon icon={icon} />
      {label}
    </a>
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
          {link(env.basePath, "Pages", FileText, () => props.current === null)}
          {link(`${env.basePath}/assets`, "Assets", Images, () => props.current === ASSET_TYPE)}
          {link(`${env.basePath}/scheduled`, "Scheduled", CalendarClock, () => props.current === SCHEDULED)}
          <For each={structured()}>
            {(def) => link(`${env.basePath}/content/${def.name}`, labelOf(def, def.name), def.singleton ? Settings2 : Database, () => props.current === def.name)}
          </For>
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
    </div>
  );
}

/** A list or form screen's top: its title, what it is, and its actions. */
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
