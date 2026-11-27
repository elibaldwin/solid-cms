import type { Block, Change, ChangeValue, FieldChange, WordPart } from "@cms/core";
import type { Mark } from "@cms/solid";
import { Badge, Button, Dialog, EmptyState, SegmentedControl, Select, Skeleton, Slider, type Tone } from "@cms/ui";
import { For, Match, Show, Switch, createEffect, createSignal, onSettled, untrack } from "solid-js";
import type { EntryChanges, VersionSide } from "../api";
import { connectPreview } from "../page-editor/preview";
import { presetsOf } from "../page-editor/viewport";
import { useEnv } from "../shell/env";

type Mode = "side" | "slider";
type Drawn = NonNullable<EntryChanges["drawn"]>;

const sideValue = (side: VersionSide) => (typeof side === "number" ? `v${side}` : side);
const parseSide = (value: string): VersionSide => (value.startsWith("v") ? Number(value.slice(1)) : (value as VersionSide));
const sideLabel = (side: VersionSide) => (side === "published" ? "Published" : side === "draft" ? "Draft" : `Version ${side}`);
const sideWords = (side: VersionSide) => (side === "published" ? "what is published" : side === "draft" ? "the draft" : `version ${side}`);
const KIND_WORDS = { published: "published", discarded: "discarded draft", replaced: "replaced draft" } as const;
const VERBS: Record<Exclude<Change["kind"], "field">, { word: string; tone: Tone }> = {
  added: { word: "Added", tone: "success" },
  removed: { word: "Removed", tone: "danger" },
  moved: { word: "Moved", tone: "warning" },
  changed: { word: "Changed", tone: "accent" },
};

function blockIds(blocks: readonly Block[], into = new Set<string>()): Set<string> {
  for (const block of blocks) {
    into.add(block.id);
    for (const children of Object.values(block.slots ?? {})) blockIds(children, into);
  }
  return into;
}

/** Long stretches of unchanged words are shortened around the change, so the words taken out and put in stand out. */
function shortened(parts: readonly WordPart[]): WordPart[] {
  // How much unchanged text is kept on each side of a change, in characters.
  const contextCharacters = 60;
  return parts.map((part, index) => {
    if (part.op !== "same" || part.text.length <= contextCharacters * 2) return part;
    const first = index === 0;
    const last = index === parts.length - 1;
    if (first && last) return part;
    const start = first ? "" : part.text.slice(0, contextCharacters);
    const end = last ? "" : part.text.slice(-contextCharacters);
    return { op: "same", text: `${start}${first ? "… " : " … "}${end}`.replace(/ … $/, " …") };
  });
}

function ChangeDetail(props: { change: ChangeValue; data: EntryChanges }) {
  const picture = (side: { asset?: string; url?: string } | undefined) => (side?.asset ? props.data.assets[side.asset] : side?.url ? { url: side.url, name: side.url } : undefined);
  const names = (ids: readonly string[]) => ids.map((id) => props.data.entries[id] ?? "An entry that no longer exists").join(", ") || "None";
  return (
    <Switch>
      <Match when={props.change.kind === "text" && props.change}>
        {(text) => (
          <p class="cms-diff-words">
            <For each={shortened(text().parts)}>
              {(part) =>
                part.op === "out" ? (
                  <del>
                    <span class="cms-sr-only">Taken out: </span>
                    {part.text}
                  </del>
                ) : part.op === "in" ? (
                  <ins>
                    <span class="cms-sr-only">Put in: </span>
                    {part.text}
                  </ins>
                ) : (
                  <span>{part.text}</span>
                )
              }
            </For>
          </p>
        )}
      </Match>
      <Match when={props.change.kind === "image" && props.change}>
        {(image) => (
          <div class="cms-diff-pictures">
            <For each={[{ caption: "Before", side: image().before }, { caption: "After", side: image().after }]}>
              {(each) => (
                <figure class="cms-diff-picture">
                  <Show when={picture(each.side)} fallback={<span class="cms-diff-none">None</span>}>
                    {(shown) => <img src={shown().url} alt={`${each.caption}: ${shown().name}`} loading="lazy" />}
                  </Show>
                  <figcaption class="cms-muted">{each.caption}</figcaption>
                </figure>
              )}
            </For>
          </div>
        )}
      </Match>
      <Match when={props.change.kind === "value" && props.change}>
        {(value) => (
          <p class="cms-diff-value">
            <span class="cms-diff-old">{value().before || "Empty"}</span>
            <span aria-hidden="true"> → </span>
            <span class="cms-sr-only"> changed to </span>
            <span class="cms-diff-new">{value().after || "Empty"}</span>
          </p>
        )}
      </Match>
      <Match when={props.change.kind === "entries" && props.change}>
        {(value) => (
          <p class="cms-diff-value">
            <span class="cms-diff-old">{names(value().before)}</span>
            <span aria-hidden="true"> → </span>
            <span class="cms-sr-only"> changed to </span>
            <span class="cms-diff-new">{names(value().after)}</span>
          </p>
        )}
      </Match>
      <Match when={props.change.kind === "changed"}>
        <p class="cms-muted">Changed</p>
      </Match>
    </Switch>
  );
}

function FieldList(props: { fields: readonly FieldChange[]; data: EntryChanges }) {
  return (
    <ul class="cms-diff-fields">
      <For each={props.fields}>
        {(field) => (
          <li>
            <span class="cms-diff-field">{field.label}</span>
            <ChangeDetail change={field.change} data={props.data} />
          </li>
        )}
      </For>
    </ul>
  );
}

/** DIFF-1 and DIFF-5: the changes in words. A block's line brings it into view on both sides (DIFF-2). */
function ChangeList(props: { data: EntryChanges; drawn: boolean; current: string | null; onPick: (change: Change) => void }) {
  return (
    <ol class="cms-diff-list" aria-label="Changes">
      <For each={props.data.changes}>
        {(change) => {
          const item = change;
          if (item.kind === "field")
            return (
              <li class="cms-diff-item">
                <h3 class="cms-diff-title">{item.label}</h3>
                <ChangeDetail change={item.change} data={props.data} />
              </li>
            );
          const verb = VERBS[item.kind];
          const where = item.kind === "moved" ? `from ${item.from} to ${item.where}` : item.where;
          const title = (
            <>
              <Badge tone={verb.tone}>{verb.word}</Badge> <span class="cms-diff-name">{item.name}</span>
              <span class="cms-muted cms-diff-where">{where}</span>
            </>
          );
          return (
            <li class="cms-diff-item" aria-current={props.current === item.block ? "true" : undefined}>
              <Show when={props.drawn} fallback={<h3 class="cms-diff-title">{title}</h3>}>
                <h3 class="cms-diff-title">
                  <button type="button" class="cms-diff-pick-line" onClick={() => props.onPick(item)}>
                    {title}
                  </button>
                </h3>
              </Show>
              <Show when={item.kind === "changed" && item.fields.length > 0}>
                <FieldList fields={(item as Extract<Change, { kind: "changed" }>).fields} data={props.data} />
              </Show>
            </li>
          );
        }}
      </For>
    </ol>
  );
}

function marksFor(changes: readonly Change[], side: "before" | "after"): Mark[] {
  const marks = new Map<string, Mark>();
  for (const change of changes) {
    if (change.kind === "field") continue;
    if (change.kind === "added" && side === "before") continue;
    if (change.kind === "removed" && side === "after") continue;
    const had = marks.get(change.block);
    if (had) marks.set(change.block, { ...had, label: "Moved and changed" });
    else marks.set(change.block, { block: change.block, tone: change.kind, label: VERBS[change.kind].word });
  }
  return [...marks.values()];
}

/** Maps a point on one side to the other through the points both share, in order. */
function through(points: readonly (readonly [number, number])[], at: number): number {
  let low = points[0] ?? [0, 0];
  for (const high of points.slice(1)) {
    if (at <= high[0]) return high[0] === low[0] ? high[1] : low[1] + ((at - low[0]) * (high[1] - low[1])) / (high[0] - low[0]);
    low = high;
  }
  return low[1] + (at - low[0]);
}

/**
 * DIFF-2 to DIFF-4: the two versions drawn as the site draws them, at one width. Side by side they scroll together,
 * lined up block by block; with the slider they are one page, a divider between them.
 */
function Frames(props: {
  drawn: Drawn;
  changes: readonly Change[];
  labels: { before: string; after: string };
  mode: Mode;
  width: number;
  split: number;
  onSplit: (split: number) => void;
  scheme: "light" | "dark";
  register: (reveal: (change: Change) => void) => void;
}) {
  const env = useEnv();
  let pane: HTMLDivElement | undefined;
  let beforeFrame: HTMLIFrameElement | undefined;
  let afterFrame: HTMLIFrameElement | undefined;
  let afterBox: HTMLDivElement | undefined;
  const [room, setRoom] = createSignal({ width: 0, height: 0, gap: 0 });
  onSettled(() => {
    let handle = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(handle);
      handle = requestAnimationFrame(() => {
        if (!pane) return;
        setRoom({ width: pane.clientWidth, height: pane.clientHeight, gap: Number.parseFloat(getComputedStyle(pane).columnGap) || 0 });
      });
    });
    observer.observe(pane!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(handle);
    };
  });
  const scale = () => Math.max(0.05, Math.min(1, (props.mode === "side" ? (room().width - room().gap) / 2 : room().width) / props.width));
  const frameStyle = () => ({ width: `${props.width}px`, height: `${Math.max(1, Math.floor(room().height / scale()))}px`, transform: `scale(${scale()})`, "color-scheme": props.scheme });
  const boxStyle = () => ({ width: `${Math.floor(props.width * scale())}px` });

  const before = connectPreview({ frame: () => beforeFrame, config: env.config, theme: env.theme, scale, scheme: () => props.scheme, onReady: async () => undefined });
  const after = connectPreview({ frame: () => afterFrame, config: env.config, theme: env.theme, scale, scheme: () => props.scheme, onReady: async () => undefined });
  const windowOf = (side: "before" | "after") => (side === "before" ? beforeFrame : afterFrame)?.contentWindow ?? null;
  const bridgeOf = (side: "before" | "after") => (side === "before" ? before() : after());

  // Where the two sides were last scrolled to by the other: that scroll is followed, not led.
  const expected = new Map<"before" | "after", number>();
  const scrollTo = (side: "before" | "after", top: number) => {
    const view = windowOf(side);
    if (!view) return;
    const most = view.document.documentElement.scrollHeight - view.innerHeight;
    const next = Math.round(Math.max(0, Math.min(most, top)));
    if (Math.abs(next - view.scrollY) < 1) return;
    expected.set(side, next);
    view.scrollTo({ top: next, behavior: "instant" });
  };
  /** The blocks both sides have, in the same order: the top and bottom of each, on both sides (DIFF-3). */
  const shared = (): [number, number][] => {
    const [beforeBridge, afterBridge, beforeView, afterView] = [before(), after(), windowOf("before"), windowOf("after")];
    if (!beforeBridge || !afterBridge || !beforeView || !afterView || !props.drawn.before || !props.drawn.after) return [];
    const moved = new Set(props.changes.flatMap((change) => (change.kind === "moved" ? [change.block] : [])));
    const theirs = blockIds(props.drawn.after.doc.blocks);
    const points: [number, number][] = [[0, 0]];
    for (const id of blockIds(props.drawn.before.doc.blocks)) {
      if (moved.has(id) || !theirs.has(id)) continue;
      const one = beforeBridge.rectOf(id);
      const two = afterBridge.rectOf(id);
      if (!one || !two || (one.height === 0 && two.height === 0)) continue;
      points.push([one.top + beforeView.scrollY, two.top + afterView.scrollY], [one.top + one.height + beforeView.scrollY, two.top + two.height + afterView.scrollY]);
    }
    points.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const kept: [number, number][] = [];
    for (const point of points) if (kept.length === 0 || point[1] >= kept.at(-1)![1]) kept.push(point);
    return kept;
  };
  const follow = (leader: "before" | "after") => {
    const other = leader === "before" ? "after" : "before";
    const view = windowOf(leader);
    if (!view) return;
    if (props.mode === "slider") return scrollTo(other, view.scrollY);
    const points = shared().map(([one, two]) => (leader === "before" ? ([one, two] as const) : ([two, one] as const)));
    const middle = view.innerHeight / 2;
    scrollTo(other, through(points, view.scrollY + middle) - middle);
  };
  const listen = (side: "before" | "after") => {
    const view = windowOf(side);
    if (!view) return () => {};
    const onScroll = () => {
      const wanted = expected.get(side);
      if (wanted !== undefined) {
        expected.delete(side);
        if (Math.abs(view.scrollY - wanted) <= 1) return;
      }
      follow(side);
    };
    view.addEventListener("scroll", onScroll, { passive: true });
    return () => view.removeEventListener("scroll", onScroll);
  };
  const show = (side: "before" | "after") =>
    createEffect(
      () => [bridgeOf(side), props.drawn[side]] as const,
      ([ready, drawn]) => {
        if (!ready || !drawn) return;
        ready.compare(marksFor(untrack(() => props.changes), side));
        void ready.load({ type: drawn.doc.type, fields: drawn.doc.fields, blocks: drawn.doc.blocks }, drawn.resolved, drawn.fragments);
        return listen(side);
      },
    );
  show("before");
  show("after");
  createEffect(
    () => props.mode,
    (mode) => {
      if (mode === "slider") untrack(() => follow("after"));
    },
  );

  const reveal = (change: Change) => {
    if (change.kind === "field") {
      scrollTo("before", 0);
      scrollTo("after", 0);
      return;
    }
    const place = (side: "before" | "after") => {
      const rect = bridgeOf(side)?.rectOf(change.block);
      const view = windowOf(side);
      if (!rect || !view) return false;
      scrollTo(side, rect.top + view.scrollY - view.innerHeight * 0.2);
      return true;
    };
    const one = props.mode === "side" && place("before");
    const two = place("after") || (props.mode === "slider" && place("before"));
    // A block only one side has: the other follows to the same place in its page.
    if (one !== two || props.mode === "slider") follow(two ? "after" : "before");
  };
  untrack(() => props.register(reveal));

  const drag = (event: PointerEvent) => {
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      const box = afterBox?.getBoundingClientRect();
      if (box && box.width > 0) props.onSplit(Math.round(Math.max(0, Math.min(100, ((moved.clientX - box.left) / box.width) * 100))));
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  return (
    <div class="cms-diff-view" data-mode={props.mode}>
      <div class="cms-diff-captions">
        <span class="cms-diff-caption" style={props.mode === "side" ? boxStyle() : undefined}>
          {props.labels.before}
        </span>
        <span class="cms-diff-caption" style={props.mode === "side" ? boxStyle() : undefined}>
          {props.labels.after}
        </span>
      </div>
      <div class="cms-diff-frames" ref={(element) => (pane = element)}>
        <div class="cms-diff-side" data-side="before" style={boxStyle()}>
          <Show when={props.drawn.before} fallback={<EmptyState size="sm" title="Not published yet" description="There is nothing published to compare with." />}>
            <iframe ref={(element) => (beforeFrame = element)} class="cms-diff-frame" src={env.previewUrl} title={`${props.labels.before}, as the site draws it`} style={frameStyle()} />
          </Show>
        </div>
        <div
          class="cms-diff-side"
          data-side="after"
          ref={(element) => (afterBox = element)}
          style={{ ...boxStyle(), ...(props.mode === "slider" ? { "clip-path": `inset(0 0 0 ${props.split}%)` } : {}) }}
        >
          <Show when={props.drawn.after}>
            <iframe ref={(element) => (afterFrame = element)} class="cms-diff-frame" src={env.previewUrl} title={`${props.labels.after}, as the site draws it`} style={frameStyle()} />
          </Show>
        </div>
        <Show when={props.mode === "slider"}>
          <div class="cms-diff-divider-track" style={boxStyle()} aria-hidden="true">
            <div class="cms-diff-divider" style={{ "inset-inline-start": `${props.split}%` }} onPointerDown={drag} />
          </div>
        </Show>
      </div>
    </div>
  );
}

/**
 * What a draft changes (DIFF-1 to DIFF-7): the changes in words, and for a page or fragment the two versions drawn
 * side by side or under a slider. Loaded only when opened, so the editor is no slower for it.
 */
export function DiffView(props: { id: string; from?: VersionSide; to?: VersionSide; width?: number; scheme?: "light" | "dark"; onClose: () => void; onPublish?: () => void }) {
  const env = useEnv();
  const presets = presetsOf(env.config);
  const [from, setFrom] = createSignal<VersionSide>(untrack(() => props.from ?? "published"));
  const [to, setTo] = createSignal<VersionSide>(untrack(() => props.to ?? "draft"));
  const [data, setData] = createSignal<EntryChanges | null | undefined>(undefined);
  const [failed, setFailed] = createSignal(false);
  const [mode, setMode] = createSignal<Mode>("side");
  const [split, setSplit] = createSignal(50);
  const [width, setWidth] = createSignal(untrack(() => props.width ?? presets[0]?.width ?? 1440));
  const [current, setCurrent] = createSignal<string | null>(null);
  let reveal: ((change: Change) => void) | undefined;

  createEffect(
    () => [from(), to()] as const,
    ([one, two]) => {
      let live = true;
      setFailed(false);
      env.api.entryChanges(untrack(() => props.id), { from: one, to: two, draw: true }).then(
        (found) => live && setData(found),
        () => live && setFailed(true),
      );
      return () => {
        live = false;
      };
    },
  );

  const sides = () => {
    const found = data();
    if (!found) return [];
    return [
      ...(found.published ? [{ value: "published", label: "Published" }] : []),
      ...found.versions.map((version) => ({ value: `v${version.version}`, label: `Version ${version.version} · ${KIND_WORDS[version.kind]} ${new Date(version.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` })),
      { value: "draft", label: "Draft" },
    ];
  };
  const widths = () => {
    const known = presets.map((preset) => ({ value: String(preset.width), label: `${preset.name} · ${preset.width} px` }));
    return known.some((each) => each.value === String(width())) ? known : [{ value: String(width()), label: `${width()} px` }, ...known];
  };
  const pick = (change: Change) => {
    setCurrent(change.kind === "field" ? null : change.block);
    reveal?.(change);
  };
  const same = () => (from() === "published" && to() === "draft" ? "The draft is the same as what is published." : "These two versions are the same.");

  return (
    <Dialog
      open
      onClose={() => props.onClose()}
      title={data() ? `What changed in “${data()!.title || "Untitled"}”` : "What changed"}
      description={`Changes from ${sideWords(from())} to ${sideWords(to())}.`}
      class="cms-diff"
    >
      <div class="cms-diff-tools">
        <label class="cms-diff-control">
          <span class="cms-muted">Before</span>
          <Select size="sm" value={sideValue(from())} options={sides()} onChange={(event) => setFrom(parseSide(event.currentTarget.value))} />
        </label>
        <label class="cms-diff-control">
          <span class="cms-muted">After</span>
          <Select size="sm" value={sideValue(to())} options={sides()} onChange={(event) => setTo(parseSide(event.currentTarget.value))} />
        </label>
        <Show when={data()?.drawn}>
          <SegmentedControl
            size="sm"
            label="Show as"
            value={mode()}
            onChange={setMode}
            options={[
              { value: "side", label: "Side by side" },
              { value: "slider", label: "Slider" },
            ]}
          />
          <Select size="sm" aria-label="Width" value={String(width())} options={widths()} onChange={(event) => setWidth(Number(event.currentTarget.value))} />
          <Show when={mode() === "slider"}>
            <label class="cms-diff-control">
              <span class="cms-muted">Divider</span>
              <Slider value={split()} min={0} max={100} onInput={(event) => setSplit(Number(event.currentTarget.value))} />
            </label>
          </Show>
        </Show>
        <Show when={props.onPublish}>
          <div class="cms-diff-tools-end">
            <Button variant="primary" onClick={() => props.onPublish?.()}>
              Publish
            </Button>
          </div>
        </Show>
      </div>
      <Switch>
        <Match when={failed()}>
          <EmptyState size="sm" title="Couldn't load the changes." description="Close this and try again." />
        </Match>
        <Match when={data() === undefined}>
          <Skeleton lines={6} />
        </Match>
        <Match when={data() === null}>
          <EmptyState size="sm" title="This entry doesn't exist." description="It may have been deleted." />
        </Match>
        <Match when={data()}>
          {(found) => (
            <div class="cms-diff-main" data-drawn={found().drawn ? "" : undefined}>
              <section class="cms-diff-words-pane" aria-label="What changed, in words">
                <Show when={found().changes.length > 0} fallback={<EmptyState size="sm" title="No changes" description={same()} />}>
                  <ChangeList data={found()} drawn={!!found().drawn} current={current()} onPick={pick} />
                </Show>
              </section>
              <Show when={found().drawn}>
                {(drawn) => (
                  <Frames
                    drawn={drawn()}
                    changes={found().changes}
                    labels={{ before: sideLabel(from()), after: sideLabel(to()) }}
                    mode={mode()}
                    width={width()}
                    split={split()}
                    onSplit={setSplit}
                    scheme={props.scheme ?? "light"}
                    register={(next) => (reveal = next)}
                  />
                )}
              </Show>
            </div>
          )}
        </Match>
      </Switch>
    </Dialog>
  );
}
