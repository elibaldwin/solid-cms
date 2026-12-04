import type { ComponentProps } from "solid-js";
import VideoSeries from "../video-series/VideoSeries";

/** A video series in an article's column (HOME-1): the same cards and carousel, without the page grid, as live's. */
export default function VideoSeriesArticle(props: Omit<ComponentProps<typeof VideoSeries>, "inline" | "bottomPadding">) {
  return <VideoSeries {...props} inline />;
}
