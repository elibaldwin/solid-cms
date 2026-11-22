import { lazy } from "solid-js";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  FlourishLive: lazy(() => import("./components/answer/FlourishLive")),
  AnalyticsVideo: lazy(() => import("./components/video/AnalyticsVideo")),
  ArticleNewsletterAsk: lazy(() => import("./components/newsletter/ArticleNewsletterAsk")),
  BasicInlineNewsletter: lazy(() => import("./components/newsletter/BasicInlineNewsletter")),
  BasicPageNewsletterAsk: lazy(() => import("./components/newsletter/BasicPageNewsletterAsk")),
  InlineNewsletter: lazy(() => import("./components/newsletter/InlineNewsletter")),
  InlineNewsletterCollapsed: lazy(() => import("./components/newsletter/InlineNewsletterCollapsed")),
  InlineNewsletterHighlight: lazy(() => import("./components/newsletter/InlineNewsletterHighlight")),
  Quiz: lazy(() => import("./components/quiz/Quiz")),
  ArrowCarousel: lazy(() => import("./components/layout/ArrowCarousel")),
  Carousel: lazy(() => import("./components/layout/Carousel")),
  DotCarousel: lazy(() => import("./components/layout/DotCarousel")),
  AutoplayCarousel: lazy(() => import("./components/layout/AutoplayCarousel")),
  JumpToButton: lazy(() => import("./components/basic/JumpToButton")),
  AnswerCarousel: lazy(() => import("./components/cards/AnswerCarousel")),
  AnimatedHeadlineRotation: lazy(() => import("./components/basic/AnimatedHeadlineRotation")),
  VideoSeries: lazy(() => import("./components/video/VideoSeries")),
  VideoPlayerModal: lazy(() => import("./components/video/VideoPlayerModal")),
};
