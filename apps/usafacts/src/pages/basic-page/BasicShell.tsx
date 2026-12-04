import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";
import { part } from "../../measuring/fidelity";
import { pageVideoBanner } from "./videoBanner";

interface Block {
  type: string;
  props?: Record<string, unknown>;
  slots?: Record<string, Block[]>;
}

/** The blocks that draw a page's heading themselves. */
const HEADERS = new Set(["BasicHeader", "PhotoBanner", "AnimatedHeadlineRotation", "LandingHeader", "SwooshyHeader", "VideoBanner"]);

const hasLevelOne = (node: unknown): boolean => {
  if (!node || typeof node !== "object") return false;
  const { type, attrs, content } = node as { type?: string; attrs?: { level?: number }; content?: unknown[] };
  return (type === "heading" && attrs?.level === 1) || (Array.isArray(content) && content.some(hasLevelOne));
};

/** Whether any block, at any depth, draws the page's main heading. */
const hasHeading = (blocks: readonly Block[]): boolean =>
  blocks.some((block) => HEADERS.has(block.type) || (block.type === "RichText" && hasLevelOne(block.props?.body)) || Object.values(block.slots ?? {}).some(hasHeading));

/**
 * A basic page (SHELL-5): its blocks down the page, each as wide as the page, laying itself out on the layout grid. A
 * video page has its video banner above them, from its own fields, as live's route draws it (TOP-1), which is its
 * heading; `banner` draws it. Otherwise a page whose blocks draw no main heading has its title as one, for screen readers.
 */
export default function BasicShell(props: { fields: Record<string, unknown>; blocks?: readonly Block[]; banner: (fields: Record<string, unknown>) => JSX.Element; children: JSX.Element }) {
  const banner = createMemo(() => Boolean(pageVideoBanner(props.fields)));
  return (
    <article class="uf-basic">
      <Show
        when={banner()}
        fallback={
          <Show when={!hasHeading(props.blocks ?? [])}>
            <h1 class="uf-visually-hidden">{typeof props.fields.title === "string" ? props.fields.title : ""}</h1>
          </Show>
        }
      >
        <div class="uf-basic-banner" {...part("video-banner")}>
          {props.banner(props.fields)}
        </div>
      </Show>
      {props.children}
    </article>
  );
}
