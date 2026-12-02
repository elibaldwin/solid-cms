import type { Block } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createSignal, onSettled, untrack } from "solid-js";
import type { ListRow } from "../api";
import { createPreviewFrame } from "../page-editor/preview";
import { useEnv } from "../shell/env";
import { PublicationBadge } from "./Status";

/** The width a fragment is drawn at before it is scaled down to its tile: a tablet's, where its words can still be read. */
const DRAWN_AT = 768;

const usedText = (count: number | undefined) => (count === undefined ? "" : count === 0 ? "Not used on a page" : count === 1 ? "Used on 1 page" : `Used on ${count} pages`);

/**
 * How many drawn previews the gallery holds at most, besides those near the screen: the tiles seen last keep theirs, so
 * one scrolled back to shows at once (TILE-1). Set from a measurement on the real fragments (PROGRESS, M63).
 */
export const KEPT_TILES = 24;
/** How far past the gallery's edges a tile counts as near: it starts drawing before it shows. */
const NEAR = "50% 0px";

/** Which tiles hold their preview: those near the screen, then the most recently near, up to the limit in all. */
function createKeeper(limit: number) {
  const near = new Set<string>();
  let recent: string[] = [];
  const [held, setHeld] = createSignal<ReadonlySet<string>>(new Set());
  const settle = () => {
    const next = new Set(near);
    for (let at = recent.length - 1; at >= 0 && next.size < limit; at -= 1) next.add(recent[at]!);
    setHeld(next);
  };
  return {
    holds: (id: string) => held().has(id),
    near(id: string, now: boolean) {
      if (now) {
        near.add(id);
        recent = [...recent.filter((each) => each !== id), id];
      } else near.delete(id);
      settle();
    },
    gone(id: string) {
      near.delete(id);
      recent = recent.filter((each) => each !== id);
      settle();
    },
  };
}
type Keeper = ReturnType<typeof createKeeper>;

/** A fragment drawn small and live, loaded when its tile comes near the screen and kept as the keeper says (PROTO-3). */
function TileFrame(props: { id: string; name: string; room: { width: number; height: number }; onDrawn: () => void }) {
  const env = useEnv();
  const id = untrack(() => props.id);
  const onDrawn = untrack(() => props.onDrawn);
  const scale = () => props.room.width / DRAWN_AT;
  const frame = createPreviewFrame({
    src: env.previewUrl,
    config: env.config,
    theme: env.theme,
    scale,
    scheme: () => "light",
    async onReady(ready) {
      ready.compare([]);
      const loaded = await env.api.loadPage(id);
      if (!loaded) return undefined;
      const { blocks, ...fields } = loaded.data;
      try {
        await ready.load({ type: loaded.type, fields, blocks: (blocks as Block[] | undefined) ?? [] }, loaded.resolved, loaded.fragments);
      } catch (error) {
        // A tile scrolled away while it loaded has let its frame go, and what was loading with it.
        if (frame.element()?.isConnected) throw error;
        return undefined;
      }
      onDrawn();
      return undefined;
    },
  });
  return <frame.Frame class="cms-gallery-frame" title={`Preview of ${props.name}`} width={DRAWN_AT} height={Math.ceil(props.room.height / scale())} />;
}

function GalleryTile(props: { row: ListRow; name: string; href: string; keeper: Keeper }) {
  const env = useEnv();
  const keeper = untrack(() => props.keeper);
  const held = () => keeper.holds(props.row.id);
  const [room, setRoom] = createSignal({ width: 0, height: 0 });
  const [used, setUsed] = createSignal<number>();
  const [drawn, setDrawn] = createSignal(false);
  let thumb: HTMLDivElement | undefined;
  // A preview let go is drawn again when it is next held.
  createEffect(held, (holding) => {
    if (!holding) setDrawn(false);
  });
  onSettled(() => {
    const id = untrack(() => props.row.id);
    let asked = false;
    const sight = new IntersectionObserver(
      ([entry]) => {
        const visible = entry?.isIntersecting ?? false;
        keeper.near(id, visible);
        if (visible && !asked) {
          asked = true;
          void env.api.fragmentPages(id).then((pages) => setUsed(pages.length));
        }
      },
      { root: thumb?.closest(".cms-gallery"), rootMargin: NEAR },
    );
    const size = new ResizeObserver(([entry]) => {
      if (entry) setRoom({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    if (thumb) {
      sight.observe(thumb);
      size.observe(thumb);
    }
    return () => {
      sight.disconnect();
      size.disconnect();
      keeper.gone(id);
    };
  });
  return (
    <li class="cms-gallery-tile">
      <div
        ref={(element) => {
          thumb = element;
        }}
        class="cms-gallery-thumb"
        data-drawn={drawn() ? "" : undefined}
        aria-hidden="true"
        inert
      >
        <Show when={held() && room().width > 0}>
          <TileFrame id={props.row.id} name={props.name} room={room()} onDrawn={() => setDrawn(true)} />
        </Show>
      </div>
      <a class="cms-gallery-name cms-truncate" {...env.router.link(props.href)}>
        {props.name}
      </a>
      <div class="cms-gallery-meta">
        <PublicationBadge published={props.row.published} draft={props.row.draft} scheduled={props.row.scheduled} short />
        <span class="cms-muted cms-truncate">{usedText(used())}</span>
      </div>
    </li>
  );
}

/**
 * The Fragments list as a gallery (PROTO-3): each fragment drawn small and live, with its name, its status and the pages
 * it is used on. A tile draws its preview as it comes near the screen, and the tiles seen last keep theirs (TILE-1).
 */
export function FragmentGallery(props: { label: string; rows: readonly ListRow[]; name: (row: ListRow) => string; href: (row: ListRow) => string; empty: JSX.Element; footer: JSX.Element }) {
  const keeper = createKeeper(KEPT_TILES);
  return (
    <div class="cms-gallery-wrap">
      <Show when={props.rows.length > 0} fallback={props.empty}>
        <ul class="cms-gallery" aria-label={props.label}>
          <For each={props.rows} keyed={(row) => row.id}>
            {(row) => <GalleryTile row={row()} name={props.name(row())} href={props.href(row())} keeper={keeper} />}
          </For>
        </ul>
      </Show>
      {props.footer}
    </div>
  );
}
