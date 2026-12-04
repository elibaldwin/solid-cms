import { lazy } from "solid-js";
// Where a stored link goes as it is drawn, set for rich text wherever the app's components load.
import "./shared/links";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  FlourishLive: lazy(() => import("./components/answer/FlourishLive")),
  Datawrapper: lazy(() => import("./components/charts/Datawrapper")),
  Flourish: lazy(() => import("./components/charts/Flourish")),
  "Flourish Embed": lazy(() => import("./components/charts/FlourishEmbed")),
  JumpToButton: lazy(() => import("./components/article/JumpToButton")),
  AnalyticsVideo: lazy(() => import("./components/video/AnalyticsVideo")),
  ArticleNewsletterAsk: lazy(() => import("./components/newsletter/ArticleNewsletterAsk")),
  BasicInlineNewsletter: lazy(() => import("./components/newsletter/BasicInlineNewsletter")),
  BasicPageNewsletterAsk: lazy(() => import("./components/newsletter/BasicPageNewsletterAsk")),
  InlineNewsletter: lazy(() => import("./components/newsletter/InlineNewsletter")),
  InlineNewsletterCollapsed: lazy(() => import("./components/newsletter/InlineNewsletterCollapsed")),
  InlineNewsletterHighlight: lazy(() => import("./components/newsletter/InlineNewsletterHighlight")),
  Quiz: lazy(() => import("./components/quiz/Quiz")),
  ArrowCarousel: lazy(() => import("./blocks/layout/arrow-carousel/ArrowCarousel")),
  Carousel: lazy(() => import("./blocks/layout/carousel/Carousel")),
  DotCarousel: lazy(() => import("./blocks/layout/dot-carousel/DotCarousel")),
  AutoplayCarousel: lazy(() => import("./blocks/layout/autoplay-carousel/AutoplayCarousel")),
  AnswerCarousel: lazy(() => import("./components/cards/AnswerCarousel")),
  "Answer Card": lazy(() => import("./components/cards/AnswerCard")),
  AnimatedHeadlineRotation: lazy(() => import("./blocks/headers/homepage-animated-headline-rotation/AnimatedHeadlineRotation")),
  VideoSeries: lazy(() => import("./components/video/VideoSeries")),
  VideoSeriesArticle: lazy(() => import("./components/video/VideoSeriesArticle")),
  VideoPlayerModal: lazy(() => import("./components/video/VideoPlayerModal")),
  VideoBanner: lazy(() => import("./components/video/VideoBanner")),
  ContentModal: lazy(() => import("./blocks/layout/sheet/ContentModal")),
  ScrollyTelling: lazy(() => import("./components/charts/ScrollyTelling")),
  SwooshyHeader: lazy(() => import("./blocks/headers/swooshy-header/SwooshyHeader")),
  ContactForm: lazy(() => import("./components/forms/ContactForm")),
  ContactFormArticle: lazy(() => import("./components/forms/ContactFormArticle")),
  Counter: lazy(() => import("./components/parts/Counter")),
  Archive: lazy(() => import("./components/parts/Archive")),
  FeaturedVisualization: lazy(() => import("./components/cards/FeaturedVisualization")),
  // A spotlight card's picked chart, the one part of the card that runs (SPOT-1).
  ScaledChart: lazy(() => import("./components/charts/ScaledChart")),
  InteractiveChartWrapper: lazy(() => import("./components/charts/InteractiveChartWrapper")),
  // The pickers' sheet, drawn by the answer and explainer titles and the location card (ISLAND-3).
  Picker: lazy(() => import("./components/answer/Picker")),
};
