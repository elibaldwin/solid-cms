import { PageIsland, shared } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId } from "solid-js";
import type { PickedChart } from "./blocks/charts/featured";
import { PAGE_VIDEO_BANNER, pageVideoBanner } from "./pages/basic-page/videoBanner";
import type { PickMissing } from "./blocks/navigation/picker/Picker";
import type { PlaceBlock } from "./blocks/navigation/picker/places";
import { islands } from "./islands";

const BANNER_FIELDS = ["title", "videoUrl", "videoThumbnail", "description", "byline", "episodeNumber", "currentPage", "currentPageUrl", "breadcrumbPages", "jumpLinkText", "jumpLinkAnchorId", "pageTrail"];

/**
 * A basic page's video banner from its own fields (TOP-1), as an island: the shell draws it, so it is made one here,
 * where the host's island helper may be used. Its props are read as the fields change, so the preview follows the Page
 * tab as it is typed in (TOP-4).
 */
export function PageVideoBanner(props: { fields: Record<string, unknown> }): JSX.Element {
  const banner = createMemo(() => pageVideoBanner(props.fields));
  const bannerProps = Object.defineProperties({}, Object.fromEntries(BANNER_FIELDS.map((name) => [name, { enumerable: true, get: () => banner()?.[name] }])));
  return <PageIsland id={PAGE_VIDEO_BANNER} type="VideoBanner" impl={islands.VideoBanner as never} props={bannerProps} />;
}

/**
 * The pickers' sheet as an island (ISLAND-3), over its first list as static children (ISLAND-1); the question's places
 * are a value the page holds once, however many pickers draw them (ISLAND-2).
 */
export function PickerIsland(props: { id: string; label: string; hint: string; places?: PlaceBlock; missing: PickMissing; motion?: "seo"; children: JSX.Element }): JSX.Element {
  const values = {
    get id() {
      return props.id;
    },
    get label() {
      return props.label;
    },
    get hint() {
      return props.hint;
    },
    get places() {
      return props.places ? shared("places", props.places) : undefined;
    },
    get missing() {
      return props.missing;
    },
    get motion() {
      return props.motion;
    },
  };
  return (
    <PageIsland id={props.id} type="Picker" impl={islands.Picker as never} props={values}>
      {props.children}
    </PageIsland>
  );
}

/** A picked chart scaled into a card, as an island inside a card that is otherwise static (SPOT-1). */
export function ChartIsland(props: { chart: PickedChart; class?: string }): JSX.Element {
  const values = {
    get chart() {
      return props.chart;
    },
    get class() {
      return props.class;
    },
  };
  return <PageIsland id={`uf-chart-${createUniqueId()}`} type="ScaledChart" impl={islands.ScaledChart as never} props={values} />;
}
