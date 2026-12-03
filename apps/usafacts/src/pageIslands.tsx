import { PageIsland } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { createMemo } from "solid-js";
import { PAGE_VIDEO_BANNER, pageVideoBanner } from "./components/basic/videoBanner";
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
