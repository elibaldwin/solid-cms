import { schemeAttribute, type CmsConfig } from "@cms/core";
import { PREVIEW_BRIDGE, PREVIEW_READY, type PreviewBridge } from "@cms/solid";
import { createEffect, createSignal, onSettled, type Accessor } from "solid-js";

/**
 * The editor's side of the preview (ONE-6): it waits for the preview's bridge in the frame and hands it to `onReady`,
 * whose cleanup runs when the editor goes. It keeps the preview's outlines in the editor's colors and scale, and the
 * site's own color-scheme switch on the scheme being previewed.
 */
export function connectPreview(options: {
  frame: () => HTMLIFrameElement | undefined;
  config: CmsConfig;
  theme: () => unknown;
  scale: () => number;
  scheme: () => "light" | "dark";
  onReady(bridge: PreviewBridge): Promise<(() => void) | undefined>;
}): Accessor<PreviewBridge | undefined> {
  const [bridge, setBridge] = createSignal<PreviewBridge>();
  onSettled(() => {
    let active = true;
    const stop: (() => void)[] = [];
    const ready = new Promise<PreviewBridge>((resolve) => {
      const take = () => {
        const found = (options.frame()?.contentWindow as unknown as Record<string, PreviewBridge | undefined> | null)?.[PREVIEW_BRIDGE];
        if (found) resolve(found);
      };
      const onMessage = (event: MessageEvent) => {
        if (event.source === options.frame()?.contentWindow && event.data === PREVIEW_READY) take();
      };
      window.addEventListener("message", onMessage);
      stop.push(() => window.removeEventListener("message", onMessage));
      take();
    });
    void ready.then(async (found) => {
      if (!active) return;
      setBridge(found);
      const cleanup = await options.onReady(found);
      if (cleanup) {
        if (active) stop.push(cleanup);
        else cleanup();
      }
    });
    return () => {
      active = false;
      for (const dispose of stop) dispose();
    };
  });

  // The preview's outlines take the editor's colors, whatever theme and branding are in effect.
  createEffect(
    () => [bridge(), options.theme()] as const,
    ([ready]) => {
      if (!ready) return;
      const handle = requestAnimationFrame(() => {
        const tokens = getComputedStyle(document.documentElement);
        const token = (name: string) => tokens.getPropertyValue(name).trim();
        ready.setTheme({
          "--cms-overlay-accent": token("--cms-accent"),
          "--cms-overlay-accent-contrast": token("--cms-accent-contrast"),
          "--cms-overlay-danger": token("--cms-danger-fill"),
          "--cms-overlay-fragment": token("--cms-fragment"),
          "--cms-overlay-surface": token("--cms-surface"),
          "--cms-overlay-added": token("--cms-success"),
          "--cms-overlay-moved": token("--cms-warning"),
          "--cms-overlay-font": `${token("--cms-weight-medium")} ${token("--cms-text-xs")}/${token("--cms-leading-tight")} ${token("--cms-font")}`,
        });
      });
      return () => cancelAnimationFrame(handle);
    },
  );
  // A zoomed preview's labels and outlines stay the same size on screen.
  createEffect(
    () => [bridge(), options.scale()] as const,
    ([ready, scale]) => {
      ready?.setTheme({ "--cms-overlay-unzoom": String(1 / scale) });
    },
  );
  // The site's color-scheme switch, for hosts that declared one: per-scheme tokens follow it as well as the media query.
  createEffect(
    () => [bridge(), options.scheme()] as const,
    ([ready, resolved]) => {
      const attribute = schemeAttribute(options.config);
      if (ready && attribute) ready.setRootAttribute(attribute, resolved);
    },
  );
  return bridge;
}
