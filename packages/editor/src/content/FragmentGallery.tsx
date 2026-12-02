import type { Block } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { For, Show, createSignal, onSettled, untrack } from "solid-js";
import type { ListRow } from "../api";
import { createPreviewFrame } from "../page-editor/preview";
import { useEnv } from "../shell/env";
import { PublicationBadge } from "./Status";

/** The width a fragment is drawn at before it is scaled down to its tile: a tablet's, where its words can still be read. */
const DRAWN_AT = 768;

const usedText = (count: number | undefined) => (count === undefined ? "" : count === 0 ? "Not used on a page" : count === 1 ? "Used on 1 page" : `Used on ${count} pages`);

/** A fragment drawn small and live, loaded while its tile is on screen and let go when it leaves (PROTO-3). */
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

function GalleryTile(props: { row: ListRow; name: string; href: string }) {
  const env = useEnv();
  const [seen, setSeen] = createSignal(false);
  const [room, setRoom] = createSignal({ width: 0, height: 0 });
  const [used, setUsed] = createSignal<number>();
  const [drawn, setDrawn] = createSignal(false);
  let thumb: HTMLDivElement | undefined;
  onSettled(() => {
    const id = untrack(() => props.row.id);
    let asked = false;
    const sight = new IntersectionObserver(([entry]) => {
      const visible = entry?.isIntersecting ?? false;
      setSeen(visible);
      if (!visible) setDrawn(false);
      if (visible && !asked) {
        asked = true;
        void env.api.fragmentPages(id).then((pages) => setUsed(pages.length));
      }
    });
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
        <Show when={seen() && room().width > 0}>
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
 * it is used on. Only the tiles on screen hold a preview, so scrolling the list never loads more than a screenful.
 */
export function FragmentGallery(props: { label: string; rows: readonly ListRow[]; name: (row: ListRow) => string; href: (row: ListRow) => string; empty: JSX.Element; footer: JSX.Element }) {
  return (
    <div class="cms-gallery-wrap">
      <Show when={props.rows.length > 0} fallback={props.empty}>
        <ul class="cms-gallery" aria-label={props.label}>
          <For each={props.rows} keyed={(row) => row.id}>
            {(row) => <GalleryTile row={row()} name={props.name(row())} href={props.href(row())} />}
          </For>
        </ul>
      </Show>
      {props.footer}
    </div>
  );
}
