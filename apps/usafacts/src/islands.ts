import { lazy } from "solid-js";
// Where a stored link goes as it is drawn, set for rich text wherever the app's components load.
import "./shared/links";
import { startMotion } from "./shared/motion";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  FlourishLive: lazy(() => import("./blocks/charts/flourish-live/FlourishLive")),
  Datawrapper: lazy(() => import("./blocks/charts/datawrapper/Datawrapper")),
  Flourish: lazy(() => import("./blocks/charts/flourish/Flourish")),
  "Flourish Embed": lazy(() => import("./blocks/charts/flourish-embed/FlourishEmbed")),
  JumpToButton: lazy(() => import("./blocks/navigation/jump-to-button/JumpToButton")),
  AnalyticsVideo: lazy(() => import("./blocks/media/video/AnalyticsVideo")),
  ArticleNewsletterAsk: lazy(() => import("./blocks/forms/article-answer-newsletter-ask/ArticleNewsletterAsk")),
  BasicInlineNewsletter: lazy(() => import("./blocks/forms/basic-inline-newsletter/BasicInlineNewsletter")),
  BasicPageNewsletterAsk: lazy(() => import("./blocks/forms/basic-page-newsletter-ask/BasicPageNewsletterAsk")),
  InlineNewsletter: lazy(() => import("./blocks/forms/inline-newsletter/InlineNewsletter")),
  InlineNewsletterCollapsed: lazy(() => import("./blocks/forms/inline-newsletter-collapsed-articles/InlineNewsletterCollapsed")),
  InlineNewsletterHighlight: lazy(() => import("./blocks/forms/inline-newsletter-highlight/InlineNewsletterHighlight")),
  Quiz: lazy(() => import("./blocks/forms/quiz/Quiz")),
  ArrowCarousel: lazy(() => import("./blocks/layout/arrow-carousel/ArrowCarousel")),
  Carousel: lazy(() => import("./blocks/layout/carousel/Carousel")),
  DotCarousel: lazy(() => import("./blocks/layout/dot-carousel/DotCarousel")),
  AutoplayCarousel: lazy(() => import("./blocks/layout/autoplay-carousel/AutoplayCarousel")),
  AnswerCarousel: lazy(() => import("./blocks/cards/answer-carousel/AnswerCarousel")),
  "Answer Card": lazy(() => import("./blocks/cards/answer-card/AnswerCard")),
  AnimatedHeadlineRotation: lazy(() => import("./blocks/headers/homepage-animated-headline-rotation/AnimatedHeadlineRotation")),
  VideoSeries: lazy(() => import("./blocks/media/video-series/VideoSeries")),
  VideoSeriesArticle: lazy(() => import("./blocks/media/video-series-article/VideoSeriesArticle")),
  VideoPlayerModal: lazy(() => import("./blocks/media/video-player-modal/VideoPlayerModal")),
  VideoBanner: lazy(() => import("./blocks/media/video-banner/VideoBanner")),
  ContentModal: lazy(() => import("./blocks/layout/sheet/ContentModal")),
  ScrollyTelling: lazy(() => import("./blocks/charts/scrolly-telling/ScrollyTelling")),
  SwooshyHeader: lazy(() => import("./blocks/headers/swooshy-header/SwooshyHeader")),
  ContactForm: lazy(() => import("./blocks/forms/contact-form/ContactForm")),
  ContactFormArticle: lazy(() => import("./blocks/forms/contact-form-article/ContactFormArticle")),
  Counter: lazy(() => import("./blocks/forms/counter/Counter")),
  Archive: lazy(() => import("./blocks/navigation/archive/Archive")),
  FeaturedVisualization: lazy(() => import("./blocks/charts/featured-visualization/FeaturedVisualization")),
  // A spotlight card's picked chart, the one part of the card that runs (SPOT-1).
  ScaledChart: lazy(() => import("./blocks/charts/ScaledChart")),
  InteractiveChartWrapper: lazy(() => import("./blocks/charts/interactive-chart-wrapper/InteractiveChartWrapper")),
  // The pickers' sheet, drawn by the answer and explainer titles and the location card (ISLAND-3).
  Picker: lazy(() => import("./blocks/navigation/picker/Picker")),
  // A dropdown in otherwise static markup, which closes on Escape and on a press outside (MATCH-8, TYPED-1).
  Dropdown: lazy(() => import("./shared/Dropdown")),
  // The site's header, which slides away as the reader scrolls down (MATCH-8, TYPED-1).
  HeaderScroll: lazy(() => import("./site/HeaderScroll")),
};

// ANIM-3: dialogs close with their motion in every browser, from when the client script loads.
if (typeof window !== "undefined") startMotion();
