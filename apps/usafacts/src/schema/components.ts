import { rawHtmlBlock, starterBlocks } from "@cms/blocks";
import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { rawHtmlHosts } from "../shared/hosts";
import { islands } from "../islands";
import { placeholder } from "../blocks/placeholders/placeholder";
import { withIcon } from "./icons";
import { withOffer } from "./insert";
import { BANNER_PICTURE, CARD_PICTURE } from "./pictures";

const richText = {
  headings: [1, 2, 3, 4, 5, 6],
  colors: "palette",
  highlights: "highlight",
  sizes: "text",
  tables: true,
  indent: true,
} as const;
const starter = starterBlocks({ richText, remoteImages: true });

/** The starter's rich text, with Builder's notes on words in it (annotations). */
// A chart picked from a page, drawn live (IMP-9, SPOT-2). A Flourish chart's data address is read on the server, as an
// answer page's own chart's is.
const pickedChart = (options: { label: string; help: string }) =>
  f.object(
    {
      kind: f.select(["flourish", "flourish-embed", "datawrapper"], { label: "Kind" }),
      title: f.text({ label: "Title" }),
      json: f.json({ label: "Flourish chart (JSON)" }),
      remoteJsonUrl: f.external("flourish", { label: "Flourish chart data address" }),
      id: f.number({ label: "Flourish ID" }),
      flourishId: f.text({ label: "Flourish embed ID" }),
      flourishType: f.select(["story", "visualisation"], { label: "Flourish embed kind" }),
      embedScript: f.text({ label: "Datawrapper embed code" }),
      hideHeaderFooter: f.boolean({ label: "Hide Datawrapper's header and footer" }),
      hideLogo: f.boolean({ label: "Hide Datawrapper's logo" }),
      sourceBlockId: f.text({ label: "Picked from block", help: "The block on the page the chart was picked from." }),
    },
    options,
  );

const richTextBlock = component(deferred(() => import("../blocks/text/rich-text/RichTextBlock")), {
  name: "RichText",
  mode: "static",
  group: "Content",
  props: {
    body: f.richText({ required: true, ...richText }),
    annotations: f.array(
      f.object({
        target: f.text({ label: "Words to explain", help: "The first place these words appear in the text is marked." }),
        content: f.richText({ label: "Note", ...richText }),
      }),
      { label: "Notes on words" },
    ),
  },
});

/** Builder's built-ins that are blocks here, and the raw HTML block for its custom code and embeds. */
// Stored markup runs and loads only from the hosts the site allows (QUIET-2).
export const builtInBlocks = [starter.Box, starter.Columns, starter.Image, richTextBlock, rawHtmlBlock({ allowRawHtml: rawHtmlHosts })];

/** The site's own components, from Builder: placeholders that show their props, until each has a view of its own. */
export const imported = [
  component(deferred(() => import("../blocks/layout/a-b-test-wrapper/ABTestWrapper")), {
    name: "ABTestWrapper",
    label: "A/B Test Wrapper",
    mode: "static",
    group: "Content",
    props: {
      featureFlag: f.text({ required: true }),
      controlKey: f.text({ default: "control" }),
      variantKey: f.text({ default: "variant" }),
      otherVariants: f.array(
        f.object({ key: f.text({ label: "Variant key" }) }),
      ),
    },
    slots: { control: {}, variant: {} },
  }),
  component(deferred(() => import("../blocks/layout/dropdown-list/AccordionList")), {
    name: "Accordion List",
    label: "Dropdown List",
    mode: "static",
    group: "Layout",
    props: {
      items: f.array(
        f.object({
          title: f.text({
            label: "Title",
            help: "The question or heading the row shows, open or closed.",
            required: true,
          }),
          content: f.richText({
            headings: [1, 2, 3, 4, 5, 6],
            colors: "palette",
            highlights: "highlight",
            sizes: "text",
            tables: true,
            indent: true,
            label: "Content",
            help: "What shows when the row is opened.",
            required: true,
          }),
        }),
        { required: true },
      ),
    },
  }),
  component(placeholder("Agency Picker Card", []), {
    name: "AgencyPickerCard",
    label: "Agency Picker Card",
    mode: "static",
    group: "Navigation",
    props: {},
  }),
  component(deferred(() => import("../blocks/navigation/agency-picker-title/AgencyPickerTitle")), {
    name: "AgencyPickerTitle",
    label: "Agency Picker Title",
    mode: "static",
    group: "Navigation",
    props: {
      pageBanner: f.object(
        {
          pageBannerIcon: f.image({ label: "Page Icon" }),
          pageBannerTheme: f.select(
            ["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"],
            { label: "Page Color Theme", default: "INDIGO" },
          ),
        },
        { label: "Page Theme", help: "Page banner settings. When blank, no page banner will be displayed." },
      ),
      options: f.pageQuery("pickerOptions"),
    },
  }),
  component(islands.AnalyticsVideo, {
    name: "AnalyticsVideo",
    label: "Video",
    mode: "interactive",
    group: "Custom components",
    props: {
      url: f.text({ address: true, label: "Video URL", help: "A YouTube or Vimeo address." }),
      title: f.text({ help: "Names the video for screen readers." }),
      thumbnail: f.image({ help: "Shown until the reader presses play." }),
      isLightboxHidden: f.boolean({
        label: "Play on the page",
        help: "Plays the video in place instead of in a lightbox.",
      }),
      shouldAutoplay: f.boolean({
        label: "Autoplay Video",
        help: "Not used here: a video starts only when the reader presses play.",
      }),
      isMuted: f.boolean({
        label: "Start Muted",
        help: "Not used here: the host's player starts with sound.",
      }),
      videoConfig: f.ref("interactive-video-configuration", {
        select: {
          videoId: true,
          desktopVideoId: true,
          videoTitle: true,
          pauseEnabled: true,
          pauseDuration: true,
          splashScreen: true,
          source: true,
          areAnnotationTriggersEnabled: true,
          areDismissedAnnotationsRemembered: true,
          youtubePlayerOptions: true,
          annotations: true,
        },
        label: "Video Configuration",
        help: "Metadata and configuration for the video",
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/jump-to-section-button/AnchorScrollButton")), {
    name: "AnchorScrollButton",
    label: "Jump to Section Button",
    mode: "static",
    group: "Custom components",
    props: {
      label: f.text({ help: "Text shown on the button", required: true, default: "Jump to sign" }),
      anchorId: f.text({ help: "The id of the section to scroll to (e.g. \"sign\")", required: true }),
      floating: f.boolean({
        help: "When enabled, the button floats fixed at the bottom of the screen and hides automatically when the target section is visible",
        default: false,
      }),
      style: f.select(["primary", "secondary"], { default: "primary" }),
    },
  }),
  component(islands.AnimatedHeadlineRotation, {
    name: "AnimatedHeadlineRotation",
    label: "Homepage animated headline rotation",
    mode: "interactive",
    group: "Layout",
    props: {
      groups: f.array(
        f.object({
          headlines: f.array(
            f.object({
              line1Prefix: f.text({ label: "Line 1 — prefix" }),
              line1Highlight: f.text({ label: "Line 1 — highlighted text", required: true }),
              line1Suffix: f.text({ label: "Line 1 — suffix" }),
              line2Prefix: f.text({ label: "Line 2 — prefix" }),
              line2Highlight: f.text({ label: "Line 2 — highlighted text", required: true }),
              line2Suffix: f.text({ label: "Line 2 — suffix" }),
              highlightColor: f.select(["none", "blue", "green", "yellow", "lavender", "olive"], { label: "Highlight color", required: true }),
              ctaUrl: f.text({ address: true, label: "Explore data URL", required: true }),
            }),
            { label: "Headlines" },
          ),
        }),
        {
          label: "Headline Groups",
          help: "Each group contains exactly 3 topic headlines. Groups rotate in random order; the brand slot is inserted automatically after each group.",
        },
      ),
    },
  }),
  component(islands["Answer Card"], {
    name: "Answer Card",
    mode: "interactive",
    group: "Custom components",
    props: {
      // Names the card its picker may draw candidates as; the picker shows its table for now (CHOOSE-3).
      answerPage: f.ref("answer-page", { select: { title: true, path: true, answerCard: true, question: {} }, preview: { component: "Answer Card", prop: "answerPage" } }),
      openInSameWindow: f.boolean({ default: false }),
      backgroundColor: f.select(["white", "grey"], { default: "grey" }),
      size: f.select(["small", "large", "aside"], { label: "Variant", default: "large" }),
    },
  }),
  component(islands.AnswerCarousel, {
    name: "AnswerCarousel",
    mode: "interactive",
    group: "Layout",
    props: {
      heading: f.text({ default: "Fast facts:" }),
      answerPages: f.array(
        f.object({
          answerPage: f.ref("answer-page", { select: { title: true, path: true, answerCard: true } }),
          customTitle: f.text(),
          ctaCopy: f.text({ label: "Call to action", default: "See the data" }),
        }),
      ),
    },
  }),
  component(deferred(() => import("../blocks/navigation/any-picker-title/AnyPickerTitle")), {
    name: "AnyPickerTitle",
    label: "Any Picker Title",
    mode: "static",
    group: "Navigation",
    props: {
      pageBanner: f.object(
        {
          pageBannerIcon: f.image({ label: "Page Icon" }),
          pageBannerTheme: f.select(
            ["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"],
            { label: "Page Color Theme", default: "INDIGO" },
          ),
        },
        { label: "Page Theme", help: "Page banner settings. When blank, no page banner will be displayed." },
      ),
      pickerType: f.text({ label: "What the list is of", help: "As readers see it, such as Visa or Amendments." }),
      options: f.pageQuery("pickerOptions"),
    },
  }),
  component(islands.Archive, {
    name: "Archive",
    mode: "interactive",
    group: "Content",
    props: {
      title: f.text({ required: true }),
      showArrow: f.boolean({
        help: "An arrow beside the title that folds the cards away and opens them. Without it, the cards always show.",
        default: false,
      }),
      showLine: f.boolean({ label: "Line above", default: false }),
      defaultState: f.select(["expanded", "collapsed"], { label: "Starts", help: "collapsed or expanded, when the title has its arrow.", default: "collapsed" }),
      cards: f.array(
        f.object({
          headline: f.text({ required: true }),
          items: f.array(f.object({ title: f.text({ required: true }), url: f.text(), date: f.datetime() }), {
            required: true,
          }),
        }),
      ),
    },
    // The cards are static HTML the island is given, and its data holds none (ISLAND-5).
    statics: { draw: deferred(() => import("../blocks/navigation/archive/ArchiveCards")), props: ["cards"] },
  }),
  component(islands.ArrowCarousel, {
    name: "ArrowCarousel",
    mode: "interactive",
    group: "Layout",
    props: {
      buttonLocation: f.select(["top", "bottom"], { default: "bottom" }),
      arrowColor: f.select(
        ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
        {
          label: "Arrow button color",
          help: "Leave blank to use the default arrow style. Pick a color to use the shared button styles (which carry their own hover states).",
        },
      ),
      arrowSize: f.select(["Small", "Large"], {
        label: "Arrow size",
        default: "Large",
        showIf: { field: "arrowColor", set: true },
      }),
      arrowFill: f.boolean({
        label: "Arrow button fill",
        help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
        default: true,
      }),
      ctaButton1: f.object(
        {
          title: f.text(),
          url: f.text({ address: true }),
          size: f.select(["Small", "Large"], { default: "Small" }),
          fill: f.boolean({
            help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
            default: true,
          }),
          color: f.select(
            ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
            { default: "Default" },
          ),
          iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
          iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
          linkType: f.select(["Standard", "Download"], {
            help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
            default: "Standard",
          }),
          downloadFileName: f.text({
            label: "Download filename",
            help: "Suggested filename for the downloaded file (optional)",
            showIf: { field: "linkType", equals: "Download" },
          }),
          openInNewWindow: f.boolean({ default: false }),
        },
        {
          label: "CTA button 1 (optional)",
          help: "Optional. Leave the title and URL blank to omit this button. CTA buttons appear on the left of the controls row.",
        },
      ),
      ctaButton2: f.object(
        {
          title: f.text(),
          url: f.text({ address: true }),
          size: f.select(["Small", "Large"], { default: "Small" }),
          fill: f.boolean({
            help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
            default: true,
          }),
          color: f.select(
            ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
            { default: "Default" },
          ),
          iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
          iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
          linkType: f.select(["Standard", "Download"], {
            help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
            default: "Standard",
          }),
          downloadFileName: f.text({
            label: "Download filename",
            help: "Suggested filename for the downloaded file (optional)",
            showIf: { field: "linkType", equals: "Download" },
          }),
          openInNewWindow: f.boolean({ default: false }),
        },
        { label: "CTA button 2 (optional)", help: "Optional. Leave the title and URL blank to omit this button." },
      ),
      buttonColor: f.select(["white", "black"], { help: "Choose the button color for the arrow carousel", default: "white" }),
      hoverColor: f.select(["pink", "black"], { help: "Choose the hover color for the arrow buttons", default: "pink" }),
      enableImpressionAnalytics: f.boolean({
        label: "Enable impression analytics",
        help: "Sends an arrow_carousel_impression event once, the first time this carousel scrolls into view. Off by default so only the placements analytics asks for are tracked.",
        default: false,
      }),
      carouselTitle: f.text({
        label: "Carousel name (analytics)",
        help: "Identifies this carousel in the impression event (reported as carousel_title).",
        showIf: { field: "enableImpressionAnalytics", set: true },
      }),
      negativeMargin: f.boolean({
        help: "Use this for layouts in which text overlaps with top of carousel. On Desktop it will have a negative margin of 62px and mobile positive 32px margin",
        default: false,
      }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/navigation/article-listing/ArticleListing")), {
    name: "ArticleListing",
    label: "Article Listing",
    mode: "static",
    group: "Navigation",
    props: {
      title: f.text(),
      subtitle: f.text(),
      date: f.datetime(),
      url: f.text({ address: true }),
      openLinkInNewTab: f.boolean({ default: false }),
    },
  }),
  component(islands.ArticleNewsletterAsk, {
    name: "ArticleNewsletterAsk",
    label: "Article/Answer Newsletter Ask",
    mode: "interactive",
    group: "Newsletter",
    props: {
      emailList: f.object(
        {
          listKey: f.text(),
          reference: f.ref("newsletter-configuration", {
            select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
          }),
        },
        // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
        { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
      ),
      variant: f.select(["Inline", "Aside"], {
        help: "Inline interrupts the body text; Aside sits in the right-hand column.",
        required: true,
        default: "Inline",
      }),
      title: f.text({ help: "Recommended: 40 characters or fewer.", default: "Get weekly insights" }),
      description: f.text({
        help: "Recommended: 50 characters or fewer.",
        default: "Subscribe for data-driven insights. No spin, just the facts.",
      }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter. Leave blank to use the default for the selected variant.",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/asset-list/AssetList")), {
    name: "AssetList",
    label: "Asset List",
    mode: "static",
    group: "Content",
    props: {
      number: f.number({
        label: "Number",
        help: "Zero-padded automatically, e.g. 1 becomes \"01.\"",
        required: true,
        default: 1,
      }),
      title: f.text({ label: "Title", required: true }),
      titleUrl: f.text({ address: true,
        label: "Title link",
        help: "A page's address, a YouTube address, or a YouTube video's id.",
      }),
      titleOpenInNewWindow: f.boolean({
        label: "Open title link in new window",
        default: false,
        showIf: { field: "titleUrl", set: true },
      }),
      downloadAllLabel: f.text({
        label: "Download all button label",
        help: "Leave blank to use the localized default (\"Download all\" in English).",
      }),
      showDivider: f.boolean({ label: "Show divider line", default: true }),
      showTopDivider: f.boolean({
        label: "Show divider above this item",
        help: "Turn on only for the first item in a stacked list - every item already shows a divider below it, so turning this on for later items doubles the line.",
        default: false,
      }),
      thumbnail: f.image({
        label: "Thumbnail",
        help: "Shown beside the item. A video's own thumbnail isn't fetched from YouTube, so upload one.",
      }),
      thumbnailUrl: f.text({
        label: "Thumbnail link",
        help: "Where the thumbnail and its Watch button go: a page's address, a YouTube address, or a YouTube video's id.",
        required: true,
      }),
      showWatchButton: f.boolean({ label: "Show Watch button overlay", default: true }),
      watchButtonLabel: f.text({
        label: "Watch button text",
        help: "Leave blank to use the localized default (\"Watch\" in English).",
      }),
      buttons: f.json({ label: "Buttons" }),
    },
  }),
  component(islands.AutoplayCarousel, {
    name: "AutoplayCarousel",
    label: "Autoplay Carousel",
    mode: "interactive",
    group: "Layout",
    props: {
      autoplayIntervalSeconds: f.number({
        label: "Seconds per slide",
        help: "How long each slide is shown before moving to the next one",
        default: 3,
      }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/cards/basic-card/BasicCard")), {
    name: "BasicCard",
    mode: "static",
    group: "Content",
    props: {
      type: f.select(["Number", "NumberLarge", "Large", "Stripe", "Small", "Highlighted", "Colorful", "Prompt"]),
      title: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      eyebrow: f.text({ showIf: { field: "type", equals: "Colorful" } }),
      detail: f.text({ showIf: { field: "type", equals: "Colorful" } }),
      url: f.text({ address: true }),
      prompt: f.multiline({ showIf: { field: "type", equals: "Prompt" } }),
      copyButtonText: f.text({ default: "Copy prompt", showIf: { field: "type", equals: "Prompt" } }),
      ctaText: f.text({
        label: "Claude button text",
        default: "Add USAFacts to Claude",
        showIf: { field: "type", equals: "Prompt" },
      }),
      ctaUrl: f.text({ address: true,
        label: "Claude button URL",
        help: "Opens in a new tab",
        default: "https://claude.ai/directory/connectors/usafacts-connector",
        showIf: { field: "type", equals: "Prompt" },
      }),
      buttonText: f.text({
        help: "Shown on a button at the bottom of the card when a URL is set",
        initial: "Read more",
        placeholder: "Read more",
        showIf: { field: "type", in: ["Stripe", "NumberLarge"] },
      }),
      showButton: f.boolean({ label: "Show button", showIf: { field: "type", equals: "NumberLarge" } }),
      buttonUrl: f.text({ address: true, label: "Button URL", showIf: { field: "type", equals: "NumberLarge" } }),
      description: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      image: f.image({ showIf: { field: "type", in: ["Large", "Small", "Colorful"] } }),
      color: f.select(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"], {
        showIf: { field: "type", equals: "Colorful" },
      }),
      localized: f.boolean({
        help: "Display local data available flag",
        default: false,
        showIf: { field: "type", equals: "Small" },
      }),
      number: f.text(),
      numberColor: f.select(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700", "Magenta 500"], { help: "Select a color for the number", showIf: { field: "type", equals: "NumberLarge" } }),
      arrowAlignment: f.select(["left", "right"], { default: "right", showIf: { field: "type", in: ["Small", "Large"] } }),
      openInNewWindow: f.boolean({ default: false }),
      // LEGACY-3: the words of the description marked as a highlight, on a highlighted card (live's basic-card.tsx).
      highlightedText: f.text({ label: "Highlighted words", help: "Words of the description to highlight. The first place they appear is marked.", showIf: { field: "type", equals: "Highlighted" } }),
    },
  }),
  component(deferred(() => import("../blocks/headers/basic-header/BasicHeader")), {
    name: "BasicHeader",
    label: "Basic Header",
    mode: "static",
    group: "Layout",
    props: {
      title: f.text({ help: "The title should be less than 30 characters", required: true }),
      description: f.multiline({ help: "The description should be ~150-350 characters", required: true }),
      image: f.image({ help: "Optional icon or image to display in the header" }),
    },
  }),
  component(islands.BasicInlineNewsletter, {
    name: "BasicInlineNewsletter",
    label: "Basic Inline Newsletter",
    mode: "interactive",
    group: "Hidden in Builder",
    props: {
      emailList: f.object(
        {
          listKey: f.text(),
          reference: f.ref("newsletter-configuration", {
            select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
          }),
        },
        // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
        { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
      ),
      title: f.text({
        label: "Title",
        help: "Recommended: 40 characters or fewer.",
        default: "Our government is complex. Our data doesn’t have to be.",
      }),
      description: f.text({
        label: "Description",
        help: "Recommended: 50 characters or fewer.",
        default: "Lorem ipsum dolor sit amet",
      }),
      topHairline: f.boolean({ label: "Top hairline", default: false }),
      bottomHairline: f.boolean({ label: "Bottom hairline", default: false }),
      bottomPadding: f.boolean({
        label: "Bottom padding?",
        help: "Adds space below the newsletter signup.",
        default: true,
      }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
      analyticsTag: f.text({ help: "Analytics tag to use for the newsletter", default: "basic", group: "Advanced" }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(islands.BasicPageNewsletterAsk, {
    name: "BasicPageNewsletterAsk",
    label: "Basic Page Newsletter Ask",
    mode: "interactive",
    group: "Newsletter",
    props: {
      variant: f.select(["Tall", "Short", "Collapsed"], { required: true, default: "Tall" }),
      title: f.text({
        help: "Short variant: 40 characters or fewer.",
        default: "Our government is complex. Our data doesn’t have to be.",
      }),
      description: f.text({
        help: "Short variant: 50 characters or fewer.",
        default: "Subscribe to our weekly newsletter to get data-backed answers to today’s most debated issues.",
      }),
      toggleText: f.text({
        label: "Text",
        help: "Text that opens the subscription modal when clicked",
        default: "Subscribe to get unbiased, data-driven insights sent to your inbox weekly.",
        showIf: { field: "variant", equals: "Collapsed" },
      }),
      modalTitle: f.text({
        help: "Title to display in the subscription modal",
        default: "Get weekly insights",
        showIf: { field: "variant", equals: "Collapsed" },
      }),
      modalDescription: f.text({
        help: "Description to display in the subscription modal",
        default: "Subscribe for data-driven insights. No spin, just the facts.",
        showIf: { field: "variant", equals: "Collapsed" },
      }),
      subscribeDisclaimer: f.text({
        help: "Disclaimer to display in the subscription modal",
        showIf: { field: "variant", equals: "Collapsed" },
      }),
      greyBackground: f.boolean({
        label: "Grey background",
        help: "Toggle on for a grey background with medium padding and a small border radius. Toggle off for a white background.",
        default: false,
        showIf: { field: "variant", equals: "Collapsed" },
      }),
      topSpacing: f.boolean({ default: true, showIf: { field: "variant", equals: "Tall" } }),
      bottomSpacing: f.boolean({ default: true, showIf: { field: "variant", equals: "Tall" } }),
      hideGraphShape: f.boolean({ label: "Hide the swoosh", default: false, showIf: { field: "variant", equals: "Tall" } }),
      topHairline: f.boolean({ label: "Top hairline", default: false, showIf: { field: "variant", equals: "Short" } }),
      bottomHairline: f.boolean({
        label: "Bottom hairline",
        default: false,
        showIf: { field: "variant", equals: "Short" },
      }),
      bottomPadding: f.boolean({
        label: "Bottom padding?",
        help: "Adds space below the newsletter signup.",
        default: true,
        showIf: { field: "variant", equals: "Short" },
      }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter. Leave blank to use the default for the selected variant.",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(deferred(() => import("../blocks/charts/big-number/BigNumber")), {
    name: "BigNumber",
    label: "Big Number",
    mode: "static",
    group: "Charts",
    props: {
      context: f.text(),
      value: f.text({ required: true }),
      unit: f.text(),
      sentence: f.text({ required: true }),
    },
  }),
  component(deferred(() => import("../blocks/charts/big-number-group/BigNumberGroup")), {
    name: "BigNumberGroup",
    label: "Big Number Group",
    mode: "static",
    group: "Charts",
    props: {
      sources: f.array(
        f.object({
          agencyName: f.text({ required: true }),
          sourceName: f.text({ required: true }),
          sourceExplanation: f.text(),
          datasetName: f.text(),
          sourceDisplayUrl: f.text({ address: true, label: "Source URL" }),
          url: f.text({ address: true, label: "Agency URL (deprecated)", help: "Legacy field. Use Source URL for new content" }),
          urlDisplayText: f.text(),
          dateOfRetrieval: f.text(),
        }),
      ),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/navigation/breadcrumb/Breadcrumb")), {
    name: "Breadcrumb",
    mode: "static",
    group: "Navigation",
    props: {
      currentPage: f.text({
        label: "Current page's title",
        help: "The title for the current (last) item in the breadcrumb. This can be different from the page title. If it is hidden it will still be used for SEO purposes.",
        required: true,
      }),
      hideHomePage: f.boolean({ help: "Whether to include the home page in the breadcrumb", default: true }),
      hideCurrentPage: f.boolean({ help: "Whether to include the current page in the breadcrumb.", default: true }),
      separatorType: f.select(["dot", "line"], { initial: "dot", placeholder: "line" }),
      breadcrumbPages: f.array(f.object({ title: f.text({ required: true }), url: f.text({ required: true }) }), {
        label: "Breadcrumb pages",
        help: "List of pages to show in the breadcrumb",
      }),
    },
  }),
  component(placeholder("Builder:Mutation", ["children"]), {
    name: "Builder:Mutation",
    mode: "static",
    group: "Builder",
    props: {
      type: f.select(["replace", "afterEnd"], { default: "replace" }),
      selector: f.text(),
    },
    slots: { children: {} },
  }),
  component(placeholder("Builder:RawText", []), {
    name: "Builder:RawText",
    mode: "static",
    group: "Builder",
    props: {
      text: f.multiline(),
    },
  }),
  component(placeholder("Builder:StateProvider", ["children"]), {
    name: "Builder:StateProvider",
    mode: "static",
    group: "Builder",
    props: {},
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/navigation/button/Button")), {
    name: "Button",
    mode: "static",
    group: "Navigation",
    props: {
      title: f.text({ required: true }),
      url: f.text({ address: true }),
      size: f.select(["Small", "Large"], { default: "Large" }),
      color: f.select(
        ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
        { default: "Default" },
      ),
      fill: f.boolean({
        help: "Off draws an outline. Light grey and Light grey on grey have no outline, so they stay filled.",
        default: true,
      }),
      iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
      iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
      linkType: f.select(["Standard", "Download"], {
        help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
        default: "Standard",
      }),
      downloadFileName: f.text({
        label: "Download filename",
        help: "The name the file is saved under. Optional.",
        showIf: { field: "linkType", equals: "Download" },
      }),
      fullWidth: f.boolean({ default: false }),
      openInNewWindow: f.boolean({ default: false }),
      style: f.select(
        ["Primary", "Secondary on white", "Secondary on grey", "Secondary on dark", "Secondary on color"],
        {
          help: "The older way to set the look. It applies while Fill and Color are at their defaults: use those for new buttons.",
          group: "Advanced",
        },
      ),
    },
  }),
  component(deferred(() => import("../blocks/cards/button-card/ButtonCard")), {
    name: "ButtonCard",
    label: "Button Card",
    mode: "static",
    group: "Content",
    props: {
      title: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      description: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      image: f.image(),
      background: f.select(["Grey", "White"], {
        label: "Background colour",
        help: "White auto-corrects any button color designed for a grey/dark/branded surface back to Default, since it would blend into a white card.",
        default: "Grey",
      }),
      buttonAlignment: f.select(["left", "right"], { label: "Button alignment", default: "left" }),
      button1: f.object(
        {
          title: f.text({ required: true }),
          url: f.text({ address: true, required: true }),
          fill: f.boolean({
            help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
            default: true,
          }),
          color: f.select(
            ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
            {
              help: "Avoid \"Light grey\" colors, or \"White on...\" colors, when the card background is White.",
              default: "Default",
            },
          ),
          iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
          iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
          linkType: f.select(["Standard", "Download"], {
            help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
            default: "Standard",
          }),
          downloadFileName: f.text({
            label: "Download filename",
            help: "Suggested filename for the downloaded file (optional)",
            showIf: { field: "linkType", equals: "Download" },
          }),
          openInNewWindow: f.boolean({ default: false }),
        },
        { label: "Button 1", required: true },
      ),
      button2: f.object(
        {
          title: f.text(),
          url: f.text({ address: true }),
          fill: f.boolean({
            help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
            default: true,
          }),
          color: f.select(
            ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
            {
              help: "Avoid \"Light grey\" colors, or \"White on...\" colors, when the card background is White.",
              default: "Default",
            },
          ),
          iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
          iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
          linkType: f.select(["Standard", "Download"], {
            help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
            default: "Standard",
          }),
          downloadFileName: f.text({
            label: "Download filename",
            help: "Suggested filename for the downloaded file (optional)",
            showIf: { field: "linkType", equals: "Download" },
          }),
          openInNewWindow: f.boolean({ default: false }),
        },
        {
          label: "Button 2 (optional)",
          help: "Leave the title and URL blank to omit a second button -- the card then treats Button 1 as the only button (and becomes fully clickable).",
        },
      ),
    },
  }),
  component(placeholder("CTA Carousel", ["children"]), {
    name: "CTACarousel",
    label: "CTA Carousel",
    mode: "static",
    group: "Layout",
    props: {
      text: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      vertical: f.boolean({ default: false }),
      autoplayIntervalSeconds: f.number({
        label: "Seconds per slide",
        help: "How long each slide is shown before moving to the next one",
        default: 3,
      }),
    },
    slots: { children: {} },
  }),
  component(placeholder("CTA Carousel Tile", []), {
    name: "CTACarouselTile",
    label: "CTA Carousel Tile",
    mode: "static",
    group: "Content",
    props: {
      variant: f.select(["speechBubble", "centeredCta"], { label: "Layout", default: "speechBubble" }),
      backgroundImageMobile: f.image({
        label: "Background image (mobile)",
        help: "Shown below the md breakpoint. Pair with desktop, or leave both blank and use legacy background (advanced) only.",
      }),
      backgroundImageDesktop: f.image({
        label: "Background image (tablet & desktop)",
        help: "Shown from the md breakpoint up. If empty, the mobile image is used at all breakpoints.",
      }),
      backgroundImage: f.image({
        label: "Background image (legacy)",
        help: "Older tiles: one image for all breakpoints when mobile and desktop are not set.",
        group: "Advanced",
      }),
      text: f.text({ help: "Required for the speech bubble layout." }),
      url: f.text({ address: true, help: "Link for “Get the facts” (speech bubble layout)." }),
      headline: f.text({ showIf: { field: "variant", equals: "centeredCta" } }),
      button: f.object({ text: f.text(), url: f.text() }, { showIf: { field: "variant", equals: "centeredCta" } }),
      secondaryLink: f.object({ text: f.text(), url: f.text() }, {
        label: "Secondary link",
        showIf: { field: "variant", equals: "centeredCta" },
      }),
    },
  }),
  component(deferred(() => import("../blocks/cards/callout/Callout")), {
    name: "Callout",
    mode: "static",
    group: "Navigation",
    props: {
      variant: f.select(["default", "aside"], { default: "default" }),
      title: f.text(),
      preheading: f.text(),
      description: f.multiline(),
      // Names the callout its picker may draw candidates as; the picker shows its table for now (CHOOSE-3).
      articlePage: f.ref("article-page", { select: { title: true, path: true }, preview: { component: "Callout", prop: "articlePage" } }),
      url: f.text({ address: true, label: "Path for linked page (manual override)" }),
      openInNewWindow: f.boolean({ default: false }),
      button: f.boolean({ default: true }),
    },
  }),
  component(deferred(() => import("../blocks/layout/card-lockup/CardLockup")), {
    name: "CardLockup",
    mode: "static",
    group: "Layout",
    props: {
      desktopColumns: f.select(["2", "3", "4"], {
        label: "Columns on desktop",
        help: "Tablets show 2 columns, and phones 1.",
        default: "4",
      }),
    },
    slots: { children: {} },
  }),
  component(islands.Carousel, {
    name: "Carousel",
    mode: "interactive",
    group: "Layout",
    props: {
      centerColumns: f.select(["0", "6", "8", "10", "12"], { label: "Desktop centered column width", default: "12" }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/charts/chart-wrapper/ChartWrapper")), {
    name: "Chart wrapper",
    label: "Chart Wrapper",
    mode: "static",
    group: "Charts",
    props: {
      title: f.text(),
      subtitle: f.text(),
      chartText: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      chartExplanationTriggerText: f.text({
        label: "Chart Text Custom Trigger",
        help: "Custom text to use for the link that opens the chart text modal. If empty, the default text “This chart described” will be used.",
        default: "This chart described",
      }),
      // Builder's editor default was true, but a stored chart without the value shows the line live: no default here.
      shouldHideAiDisclaimer: f.boolean({ label: "Hide AI banner" }),
      footnote: f.text(),
      headingLevel: f.select(["h2", "h3"], { default: "h2" }),
      sources: f.array(
        f.object({
          agencyName: f.text({ required: true }),
          sourceName: f.text(),
          sourceExplanation: f.text(),
          datasetName: f.text(),
          sourceDisplayUrl: f.text({ address: true, label: "Source URL" }),
          url: f.text({ address: true, label: "Agency URL (deprecated)", help: "Legacy field. Use Source URL for new content" }),
          urlDisplayText: f.text(),
          dateOfRetrieval: f.text(),
        }),
      ),
      sourcesCSV: f.file({
        accept: "text/csv",
        label: "Sources (CSV)",
        help: "CSV of sources. First row must be a header row with field names (agencyName, sourceName, sourceExplanation, datasetName, agencyDisplayUrl, sourceDisplayUrl, urlDisplayText, dateOfRetrieval). Merged with the Sources list above.",
      }),
      csv: f.file({ accept: "text/csv" }),
      image: f.image(),
      width: f.select(["Normal", "Large", "Extra large", "Full page (8 columns)", "Full page (12 columns)"], {
        default: "Normal",
      }),
      PCMEntry: f.array(
        f.object({
          CTAButtonLabel: f.text(),
          prompt: f.text({
            help: "The full question string sent to PCM on click. It is structured in a templated way to indicate what we will need to query the user for. For example [state] or [county] can be added in brackets",
          }),
        }),
        { help: "Include a PCM entry point on this chart.", group: "Advanced" },
      ),
      // LEGACY-2: what live's page head and its "This chart described" read (head.ts, ChartWrapper.tsx).
      shareImage: f.image({ label: "Share image", help: "Shown where the page is shared, when this is the page's first chart. The chart's own image is used when this is empty.", group: "Sharing" }),
      chartDefinition: f.object({ header: f.text({ label: "Heading" }), text: f.multiline({ label: "Text" }) }, { label: "What the chart is", help: "A heading and a short text shown in “This chart described”.", group: "Description" }),
    },
    slots: { children: {} },
  }),
  component(placeholder("Chart Cards", []), {
    name: "ChartCards",
    label: "Chart Cards",
    mode: "static",
    group: "Charts",
    props: {
      layout: f.select(["carousel", "lockup"], { label: "Layout", default: "carousel" }),
      desktopColumns: f.select(["2", "3", "4"], {
        label: "Desktop columns",
        help: "Card lockup only. Tablet is always 2 columns and mobile 1 column.",
        default: "3",
        showIf: { field: "layout", equals: "lockup" },
      }),
      cards: f.array(
        f.object({
          title: f.text(),
          subtitle: f.text(),
          source: f.text({
            help: "Shown inline underneath the chart when the card is expanded. Include the label, for example \"Source: Census Bureau\".",
          }),
          flourishId: f.text({
            label: "Flourish ID",
            help: "Numeric ID of the Flourish visualisation to show when the card is expanded. The chart no longer needs to be added as a child block.",
          }),
          image: f.image({
            label: "Card image",
            help: "Static chart image shown on the card itself. Use a version without the chart title, since the card already displays it. Enter an image of the chart with a white background -- this component uses multiply blend mode. For best results, crop to roughly the same aspect ratio as the desktop chart (about 2:1).",
          }),
          downloadImage: f.image({
            label: "Download image",
            help: "Image offered by the download menu in the expanded chart. Use a version with the chart title baked in, so the downloaded file stands on its own. Falls back to the card image when empty.",
          }),
        }),
        { label: "Chart cards" },
      ),
    },
  }),
  component(deferred(() => import("../blocks/layout/read-more-section/CollapsibleSection")), {
    name: "CollapsibleSection",
    label: "Read More Section",
    mode: "static",
    group: "Layout",
    props: {
      expandText: f.text({ required: true }),
      collapseText: f.text({ required: true }),
      buttonType: f.select(["Text button", "Button"], { default: "Text button" }),
      size: f.select(["Small", "Large"], { default: "Large", showIf: { field: "buttonType", equals: "Button" } }),
      color: f.select(
        ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
        { default: "Default", showIf: { field: "buttonType", equals: "Button" } },
      ),
      fill: f.boolean({
        help: "Off draws an outline. Light grey and Light grey on grey have no outline, so they stay filled.",
        default: true,
      }),
    },
    slots: { children: {} },
  }),
  component(islands.ContactForm, {
    name: "ContactForm",
    label: "Contact Form",
    mode: "interactive",
    group: "Content",
    props: {
      headline: f.text({ required: true, default: "Contact us" }),
      description: f.multiline({ help: "Optional text shown under the headline" }),
      destinationEmail: f.text({
        label: "Destination email",
        help: "Inbox that receives submissions from this form. Must be a @usafacts.org address. Defaults to info@usafacts.org if not specified or invalid.",
        default: "info@usafacts.org",
      }),
      background: f.select(["white", "grey", "magenta"], { default: "white" }),
      nameFieldLabel: f.text({ label: "Name field label", required: true, default: "Name" }),
      emailFieldLabel: f.text({ label: "Email field label", required: true, default: "Email" }),
      messageFieldLabel: f.text({ label: "Message field label", required: true, default: "Message" }),
      additionalFields: f.array(
        f.object({
          displayName: f.text({ default: "More" }),
          longText: f.boolean({ help: "Render as a taller multi-line text box", default: false }),
        }),
        { help: "Optional extra fields included in the email (up to 20). Display name is required for each." },
      ),
      buttonText: f.text({ default: "Send" }),
      confirmationMessage: f.multiline({
        help: "Shown in place of the form after a successful submission",
        default: "Thanks! Your message has been sent.",
      }),
      formName: f.text({
        help: "Identifies this form in the notification email and analytics (e.g. \"Press inquiries\")",
      }),
    },
  }),
  component(islands.ContactFormArticle, {
    name: "ContactFormArticle",
    label: "Contact Form (Article)",
    mode: "interactive",
    group: "Custom components",
    props: {
      headline: f.text({ default: "Contact us" }),
      description: f.multiline({ help: "Optional text shown under the headline" }),
      destinationEmail: f.text({
        label: "Destination email",
        help: "Inbox that receives submissions from this form. Must be a @usafacts.org address. Defaults to info@usafacts.org if not specified or invalid.",
        default: "info@usafacts.org",
      }),
      background: f.select(["white", "grey", "magenta"], { default: "white" }),
      nameFieldLabel: f.text({ label: "Name field label", default: "Name" }),
      emailFieldLabel: f.text({ label: "Email field label", default: "Email" }),
      messageFieldLabel: f.text({ label: "Message field label", default: "Message" }),
      additionalFields: f.array(
        f.object({
          displayName: f.text({ default: "More" }),
          longText: f.boolean({ help: "Render as a taller multi-line text box", default: false }),
        }),
        { help: "Optional extra fields included in the email (up to 20). Display name is required for each." },
      ),
      buttonText: f.text({ default: "Send" }),
      confirmationMessage: f.multiline({
        help: "Shown in place of the form after a successful submission",
        default: "Thanks! Your message has been sent.",
      }),
      formName: f.text({
        help: "Identifies this form in the notification email and analytics (e.g. \"Press inquiries\")",
      }),
    },
  }),
  component(islands.ContentModal, {
    name: "ContentModal",
    label: "Sheet",
    mode: "interactive",
    group: "Layout",
    props: {
      triggerLabel: f.text({
        label: "Button label",
        help: "Label shown on the built-in trigger button",
        required: true,
      }),
      triggerType: f.select(["inlineButton", "stickyButton", "stickyBanner"], {
        label: "Trigger type",
        help: "Inline: normal button in the layout. Sticky button: floating pill at bottom. Sticky banner: full-width bar at bottom.",
        default: "inlineButton",
      }),
      stickyButtonVariant: f.select(["default", "fullWidth"], {
        label: "Sticky button variant (deprecated)",
        default: "default",
        group: "Hidden in Builder",
      }),
      hideAnchorId: f.text({
        label: "Hide when visible",
        help: "The ID of a section that, when visible, will hide this button. Use \"site-footer\" to hide it before the footer.",
        default: "site-footer",
        showIf: { field: "triggerType", in: ["stickyButton", "stickyBanner"] },
      }),
      triggerStyle: f.select(["primary", "secondary"], {
        label: "Button style",
        help: "Visual style for the built-in trigger button",
      }),
      jumplinks: f.array(
        f.object({
          text: f.text({ help: "Label for this jump link", required: true }),
          targetId: f.text({ help: "Element id to scroll to (must exist in the modal body)", required: true }),
        }),
        {
          label: "Jump links",
          help: "Optional links that scroll to ids inside the modal content (same id as an element in the blocks above)",
        },
      ),
      title: f.text({ help: "Accessible title for screen readers (not shown on screen)" }),
      modalId: f.text({
        help: "Optional id so other components can open this modal (e.g. set the same value on Peakaboo collapse “Content modal id”).",
      }),
      position: f.select(["left", "right"], { help: "Which side the modal slides in from" }),
    },
    slots: { blocks: {} },
  }),
  component(placeholder("Core:Button", []), {
    name: "Core:Button",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Click me!" }),
      link: f.text({ address: true }),
      openLinkInNewTab: f.boolean({ label: "Open link in new tab", default: false }),
    },
  }),
  component(placeholder("Core:Fragment", ["children"]), {
    name: "Core:Fragment",
    mode: "static",
    group: "Builder",
    props: {},
    slots: { children: {} },
  }),
  component(placeholder("Core:Router", []), {
    name: "Core:Router",
    mode: "static",
    group: "Builder",
    props: {
      model: f.text({ default: "page", group: "Advanced" }),
      handleRouting: f.boolean({ default: true, group: "Advanced" }),
      preloadOnHover: f.boolean({ default: true, group: "Advanced" }),
      onRoute: f.text({ group: "Advanced" }),
    },
  }),
  component(deferred(() => import("../blocks/cards/custom-guide-tile/CustomGuideTile")), {
    name: "CustomGuideTile",
    label: "Custom Guide Tile",
    mode: "static",
    group: "Navigation",
    props: {
      size: f.select(["1/3", "2/3", "3/3"], {
        help: "How wide the tile is on a wide screen: 1/3, 2/3 or 3/3 of the row.",
        default: "1/3",
      }),
      variant: f.select(["filled", "outline"], {
        help: "filled for a tile in its color, outline for a grey tile with a border in it.",
        default: "filled",
      }),
      title: f.text(),
      description: f.multiline({ help: "Shown on a tile two thirds wide or wider." }),
      color: f.ref("theme-color", { select: { "500": true, "600": true, name: true }, help: "The tile's color." }),
      primaryCategory: f.ref("category", { select: { name: true } }),
      secondaryCategory: f.ref("category", { select: { name: true } }),
      url: f.text({ address: true, label: "Path for linked page" }),
      image: f.image(),
      articleCount: f.number({ help: "The number of articles linked to this guide.", default: 0 }),
      openInNewWindow: f.boolean({ default: false }),
      buttonText: f.text(),
    },
  }),
  component(deferred(() => import("../blocks/text/custom-styled-text/CustomStyledText")), {
    name: "CustomStyledText",
    mode: "static",
    group: "Content",
    props: {
      text: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      display: f.select(["block", "inline", "inline-block"], { default: "block", group: "Advanced" }),
      boxDecorationBreak: f.select(["slice", "clone"], { default: "slice", group: "Advanced" }),
    },
  }),
  component(placeholder("Data Disclaimer", []), {
    name: "DataDisclaimer",
    label: "Data Disclaimer",
    mode: "static",
    group: "Content",
    props: {
      text: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        help: "Data disclaimer content",
      }),
    },
  }),
  component(deferred(() => import("../blocks/text/data-update-status/DataUpdateStatus")), {
    name: "DataUpdateStatus",
    label: "Data Update Status",
    mode: "static",
    group: "Content",
    props: {
      dataUpdateStatusKey: f.select(
        [
          "UPDATING_WEEKLY",
          "UPDATING_MONTHLY",
          "UPDATING_QUARTERLY",
          "UPDATING_ANNUALLY",
          "UPDATING_INTERMITTENTLY",
          "NOT_UPDATING_GOVERNMENT_NOT_UPDATING",
          "NOT_UPDATING_ONE_SOURCE",
        ],
        { label: "Data update status", default: "UPDATING_MONTHLY" },
      ),
      dateUpdated: f.datetime({ label: "Date updated" }),
    },
  }),
  component(islands.Datawrapper, {
    name: "Datawrapper",
    mode: "interactive",
    group: "Charts",
    props: {
      embedScript: f.text({
        label: "Embed code",
        help: "Paste the chart's embed code from Datawrapper. The page reads the chart's address from it, and never runs it.",
      }),
      hideHeaderFooter: f.boolean({ label: "Hide the chart's title and notes", default: false }),
      hideLogo: f.boolean({ label: "Hide the Datawrapper logo", default: false }),
    },
  }),
  component(placeholder("DatePicker", []), {
    name: "DatePicker",
    mode: "static",
    group: "Custom components",
    props: {
      title: f.text({ default: "Enter in some dates" }),
      startDate: f.text({ default: "October 2026" }),
      endDate: f.text({ default: "October 2026" }),
      dollarAmount: f.text({ default: "$100" }),
      submitButtonText: f.text({ default: "Submit" }),
    },
  }),
  component(deferred(() => import("../blocks/layout/horizontal-divider/Divider")), {
    name: "Divider",
    label: "Horizontal Divider",
    mode: "static",
    group: "Layout",
    props: {
      color: f.select(["Hairline on grey", "Hairline on white", "Hairline on dark"], { help: "Hairline on white, Hairline on grey or Hairline on dark.", default: "Hairline on white" }),
    },
  }),
  component(islands.DotCarousel, {
    name: "DotCarousel",
    mode: "interactive",
    group: "Layout",
    props: {
      columnSpan: f.text({ label: "Column span", default: "3 / 11" }),
    },
    slots: { children: {} },
  }),
  component(placeholder("Explanser Card", []), {
    name: "ExplanserCard",
    label: "Explanser Card",
    mode: "static",
    group: "Navigation",
    props: {
      explanserPage: f.ref("explanser-page", { select: { title: true, path: true, explanserCard: true } }),
      openInSameWindow: f.boolean({ default: false }),
      backgroundColor: f.select(["white", "grey"], { default: "grey" }),
      size: f.select(["small", "large", "aside"], { label: "Variant", default: "large" }),
    },
  }),
  component(deferred(() => import("../blocks/cards/fancy-card/FancyCard")), {
    name: "FancyCard",
    mode: "static",
    group: "Content",
    props: {
      title: f.text({ help: "Aim to use less than 50 characters", required: true }),
      url: f.text({ address: true,
        help: "PCM variant will default to use the title as a question PCM. If providing a custom URL and using the PCM variant, include \"ask\" in the URL (e.g., ask.usafacts.org)",
      }),
      preheader: f.array(f.text()),
      description: f.text({ help: "Aim to use under 125 characters" }),
      buttonText: f.text(),
      icon: f.image({
        help: "An icon to display in the card. ℹ️ Please use a white icon when the Dark Magenta color is selected.",
      }),
      desktopCardImage: f.image({
        help: "A desktop ratio 900 × 600 image to display across the top of the card. Can not be used in combination with the icon",
      }),
      mobileCardImage: f.image({
        help: "A mobile ratio 700 × 480 image to display across the top of the card. Can not be used in combination with the icon",
      }),
      color: f.select(["Indigo", "Purple", "Green", "Lavender", "Blue", "Yellow", "Magenta"], { help: "Use Dark Magenta for Viz Lab only" }),
      variant: f.select(["default", "PCM"], { default: "default" }),
      customAnalyticsEvent: f.text({
        help: "An optional custom analytics event to track interactions with this card.",
      }),
    },
  }),
  component(deferred(() => import("../blocks/media/featured-video/FeaturedVideo")), {
    name: "FeaturedVideo",
    label: "Featured Video",
    mode: "static",
    group: "Content",
    props: {
      heading: f.text({
        label: "Section label",
        help: "Small label above the component. Defaults to “Featured”.",
        default: "Featured",
      }),
      youtubeUrlOrId: f.text({
        label: "YouTube URL or video ID",
        help: "Optional. Can be used to populate the thumbnail and duration. If usafacts url is undefined the component will link directly to the video",
      }),
      usafactsUrl: f.text({ address: true, label: "USAFacts page URL", help: "Featured USAFacts page that this component links to." }),
      thumbnail: f.image({
        label: "Thumbnail",
        help: "Overrides thumbnail from Youtube. Required when there is no YouTube URL.",
      }),
      duration: f.text({
        label: "Duration",
        help: "Optional badge, overrides value pulled from YouTube when a video is provided.",
      }),
      title: f.text({ required: true }),
      description: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        help: "Supports bold, italics, bullets, and the pink highlight treatment.",
      }),
      showButton: f.boolean({ label: "Show button", default: true }),
      buttonText: f.text({ label: "Button text", default: "Open episode" }),
      buttonUrl: f.text({ address: true,
        label: "Button destination",
        help: "Defaults to the component’s destination when left empty.",
      }),
      bottomPadding: f.boolean({
        label: "Bottom padding?",
        help: "Adds space below the featured video.",
        default: true,
      }),
    },
  }),
  component(islands.FeaturedVisualization, {
    name: "FeaturedVisualization",
    label: "Featured Visualization",
    mode: "interactive",
    group: "Charts",
    props: {
      image: f.image({ label: "Visualization image", help: "Use transparent or white backgrounds" }),
      // IMP-9: not required, as live leads to the page picked below when there is no destination.
      url: f.text({ address: true, label: "Explore destination", help: "Where the component links when clicked. Leave it empty to link to the page picked below." }),
      buttonText: f.text({ label: "Button text", help: "Defaults to “Explore”.", default: "Explore" }),
      // IMP-9: not in live's registry, but its featured-visualization.tsx draws both above the visual.
      title: f.text({ label: "Title" }),
      description: f.multiline({ label: "Description" }),
      accessibleLabel: f.text({
        label: "Accessible description",
        help: "Required. Describes the visualization for screen readers — usually the same wording as the title above this component, e.g. “How hard is it to vote in your state?”. It names the link (“Explore: How hard is it to vote in your state?”) so it is never announced as just “Explore”.",
        required: true,
      }),
      analyticsTitle: f.text({
        label: "Analytics title",
        help: "Optional. Title reported with the visualization impression event in analytics. Defaults to the accessible description.",
      }),
      // LEGACY-3: what live's featured-visualization.tsx reads: the page it leads to when no address is set, and a chart drawn in place of the image.
      page: f.ref("article-page", { select: { path: true, title: true }, label: "Page", help: "Where it leads when no destination is set." }),
      // IMP-9: the chart is drawn live, and a Flourish chart's data address is read on the server as an answer page's is.
      chart: pickedChart({ label: "Chart", help: "A chart picked from the page, drawn live in place of the image." }),
    },
  }),
  component(deferred(() => import("../blocks/cards/featurette-deprecated/Featurette")), {
    name: "Featurette",
    label: "Featurette (Deprecated)",
    mode: "static",
    group: "Content",
    props: {
      title: f.text({ label: "Title", required: true }),
      subtitle: f.text({ label: "Subtitle", required: true }),
      image: f.image({ label: "Icon", required: true }),
      color: f.ref("theme-color", {
        select: { "500": true, "600": true },
        label: "Background color",
        help: "Select a color theme.",
        required: true,
      }),
      openInNewWindow: f.boolean({ default: false }),
      url: f.text({ address: true, label: "Path for linked page", required: true }),
      buttonText: f.text(),
    },
  }),
  component(deferred(() => import("../blocks/cards/featurette-new/FeaturetteV2")), {
    name: "FeaturetteV2",
    label: "Featurette (New)",
    mode: "static",
    group: "Content",
    props: {
      title: f.text({ label: "Title", required: true }),
      subtitle: f.text({ label: "Subtitle", required: true }),
      image: f.image({ label: "Icon", required: true }),
      openInNewWindow: f.boolean({ default: false }),
      url: f.text({ address: true, label: "Path for linked page", required: true }),
      buttonText: f.text(),
    },
  }),
  component(islands.Flourish, {
    name: "Flourish",
    mode: "interactive",
    group: "Charts",
    props: {
      idInput: f.number({ label: "Flourish ID", help: "The number in the chart's address on Flourish.", required: true }),
      skeletonHeight: f.object(
        {
          mobile: f.text({
            help: "Height for mobile breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
            default: "400px",
          }),
          tablet: f.text({
            help: "Height for tablet breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
            default: "400px",
          }),
          desktop: f.text({
            help: "Height for desktop breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
            default: "575px",
          }),
        },
        {
          help: "The height of the skeleton loader on each breakpoint. When setting 'auto' sizing on flourish, the skeleton loader will most likely be 400px on mobile, 400px on tablet, and 575px on desktop.",
        },
      ),
      lazyLoad: f.boolean({
        label: "Wait until it scrolls into view",
        help: "Not used here: every chart starts with the page, as on the live site.",
        default: false,
      }),
    },
  }),
  component(islands["Flourish Embed"], {
    name: "Flourish Embed",
    mode: "interactive",
    group: "Charts",
    props: {
      flourishId: f.text({ label: "Flourish ID", help: "The number in the visualisation's or story's address on Flourish." }),
      flourishType: f.select(["story", "visualisation"], { label: "Kind", default: "visualisation" }),
    },
  }),
  component(islands.FlourishLive, {
    name: "FlourishLive",
    label: "Flourish Live",
    mode: "interactive",
    group: "Charts",
    props: {
      json: f.json({ label: "Chart (JSON)", help: "The chart's template, data and settings, as Flourish's Live API takes them." }),
      remoteJsonUrl: f.external("flourish", {
        label: "Chart data address",
        help: "The address of the chart's JSON on the USAFacts static host, for a chart whose JSON isn't above. The page reads it when it is shown.",
      }),
      skeletonHeight: f.object(
        {
          mobile: f.text({ label: "Phone", default: "400px" }),
          tablet: f.text({ label: "Tablet", default: "400px" }),
          desktop: f.text({ label: "Desktop", default: "575px" }),
        },
        { label: "Height while loading", help: "The space kept for the chart until it has drawn, at each screen size: 400px, 32rem, or a number of pixels." },
      ),
      lazyLoad: f.boolean({
        label: "Wait until it scrolls into view",
        help: "Not used here: every chart starts with the page, as on the live site.",
        default: false,
      }),
    },
  }),
  component(placeholder("Form:Form", ["successMessage", "errorMessage", "sendingMessage", "children"]), {
    name: "Form:Form",
    mode: "static",
    group: "Builder",
    props: {
      sendSubmissionsTo: f.select(["email", "custom"], { default: "email" }),
      sendSubmissionsToEmail: f.text({
        default: "your@email.com",
        showIf: { field: "sendSubmissionsTo", equals: "email" },
      }),
      sendWithJs: f.boolean({
        help: "Set to false to use basic html form action",
        default: true,
        showIf: { field: "sendSubmissionsTo", equals: "custom" },
      }),
      name: f.text({ default: "My form" }),
      action: f.text({
        help: "URL to send the form data to",
        showIf: { field: "sendSubmissionsTo", equals: "custom" },
      }),
      contentType: f.select(["application/json", "multipart/form-data", "application/x-www-form-urlencoded"], { default: "application/json", group: "Advanced" }),
      method: f.text({ default: "POST", group: "Advanced", showIf: { field: "sendSubmissionsTo", equals: "custom" } }),
      previewState: f.select(["unsubmitted", "sending", "success", "error"], {
        help: "Choose a state to edit, e.g. choose \"success\" to show what users see on success and edit the message",
        default: "unsubmitted",
      }),
      successUrl: f.text({ address: true, help: "Optional URL to redirect the user to on form submission success" }),
      resetFormOnSubmit: f.boolean({ group: "Advanced" }),
      validate: f.boolean({ default: true, group: "Advanced" }),
      errorMessagePath: f.text({
        help: "Path to where to get the error message from in a JSON response to display to the user, e.g. \"error.message\" for a response like { \"error\": { \"message\": \"this username is taken\" }}",
        group: "Advanced",
      }),
      customHeaders: f.json({ group: "Advanced" }),
    },
    slots: { successMessage: {}, errorMessage: {}, sendingMessage: {}, children: {} },
  }),
  component(placeholder("Form:Input", []), {
    name: "Form:Input",
    mode: "static",
    group: "Builder",
    props: {
      type: f.select(["text", "number", "email", "url", "checkbox", "radio", "range", "date", "datetime-local", "search", "tel", "time", "file", "month", "week", "password", "color", "hidden"], { default: "text" }),
      name: f.text({ help: "Every input in a form needs a unique name describing what it takes, e.g. \"email\"" }),
      placeholder: f.text({ help: "Text to display when there is no value", default: "Hello there" }),
      defaultValue: f.text(),
      value: f.text({ group: "Advanced" }),
      required: f.boolean({ help: "Is this input required to be filled out to submit a form", default: false }),
    },
  }),
  component(placeholder("Form:Label", ["children"]), {
    name: "Form:Label",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Label" }),
      for: f.text({ help: "The name of the input this label is for", group: "Advanced" }),
    },
    slots: { children: {} },
  }),
  component(placeholder("Form:Select", []), {
    name: "Form:Select",
    mode: "static",
    group: "Builder",
    props: {
      options: f.array(f.object({ value: f.text(), name: f.text() })),
      name: f.text({ help: "Every select in a form needs a unique name describing what it gets, e.g. \"email\"" }),
      defaultValue: f.text(),
      value: f.text({ group: "Advanced" }),
      required: f.boolean({ default: false }),
    },
  }),
  component(placeholder("Form:SubmitButton", []), {
    name: "Form:SubmitButton",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Click me" }),
    },
  }),
  component(placeholder("Form:TextArea", []), {
    name: "Form:TextArea",
    mode: "static",
    group: "Builder",
    props: {
      value: f.text({ group: "Advanced" }),
      name: f.text({ help: "Every input in a form needs a unique name describing what it gets, e.g. \"email\"" }),
      defaultValue: f.text(),
      placeholder: f.text({ default: "Hello there" }),
      required: f.boolean({ default: false }),
    },
  }),
  component(placeholder("Generic Tile Grid", ["children"]), {
    name: "GenericTileGrid",
    label: "Generic Tile Grid",
    mode: "static",
    group: "Layout",
    props: {
      useHorizontalMobileLayout: f.boolean({ default: false }),
    },
    slots: { children: {} },
  }),
  component(placeholder("Geo Based Related Pages", []), {
    name: "GeoBasedRelatedPages",
    label: "Geo Based Related Pages",
    mode: "static",
    group: "Custom components",
    props: {
      titleHtml: f.multiline({
        label: "Title",
        help: "Wrap each selector in a span: <span id='category-selector'>Category name</span> for the category and <span id='geo-selector'>WA</span> for the geo. Whatever you type inside a span is the default selection, and the selector shows the category name — keep words like “data” outside the span. Plain HTML only; other tags are flattened to text.",
        default: "Explore <span id='category-selector'>Crime</span> data in <span id='geo-selector'>WA</span>",
      }),
      background: f.select(["white", "green"], {
        label: "Background color",
        help: "Green is only available with the Article card tile type.",
        default: "white",
      }),
      locationsCsvFile: f.file({
        accept: "text/csv",
        label: "Locations (CSV file)",
        help: "Upload a CSV with columns: name, displayName, displayNameAbbreviated, slug (header row optional). Required for the geo selector; United States is added automatically as the first option.",
      }),
      category: f.ref("category", { select: { name: true }, label: "Category" }),
      otherCategories: f.array(
        f.object({ categoryData: f.ref("category", { select: { name: true }, label: "Category" }) }),
        {
          label: "Other categories",
          help: "Each entry becomes an option in the title’s category selector, alongside the category above.",
        },
      ),
      numberOfItems: f.number({ label: "Number of Items", help: "Maximum number of items to fetch", default: 6 }),
      pageTypes: f.multiSelect(["answer-page", "article-page", "basic-page", "explanser-page"], {
        default: ["answer-page", "article-page", "explanser-page", "basic-page"],
      }),
      contentFormats: f.multiSelect(
        [
          "basic-page",
          "video-landing-page",
          "video-detail-page",
          "newsletter-page",
          "hub-page",
          "landing-page",
          "visualization-page",
          "article-page",
          "article-visualization-page",
          "glossary-page",
          "viz-lab-page",
          "analyst-notes-page",
          "brand-content-page",
        ],
        {
          label: "Basic Page Content Formats",
          help: "If no content formats are selected, all basic page content formats will be pulled",
          default: [
            "newsletter-page",
            "video-landing-page",
            "hub-page",
            "landing-page",
            "article-page",
            "viz-lab-page",
            "analyst-notes-page",
          ],
        },
      ),
      tileType: f.select(["ArticleCard", "Standard"], { label: "Tile type", default: "ArticleCard" }),
      isMobileCarousel: f.boolean({
        label: "Use mobile carousel",
        help: "Below the tablet breakpoint, show the results as a horizontal swipeable carousel.",
        default: false,
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/location-picker-card/GeoPickerCard")), {
    name: "GeoPickerCard",
    label: "Location Picker Card",
    mode: "static",
    group: "Navigation",
    props: {
      siblings: f.pageQuery("siblings"),
      top: f.pageQuery("top"),
    },
  }),
  component(deferred(() => import("../blocks/navigation/location-picker-title/GeoPickerTitle")), {
    name: "GeoPickerTitle",
    label: "Location Picker Title",
    mode: "static",
    group: "Navigation",
    props: {
      pageBanner: f.object(
        {
          pageBannerIcon: f.image({ label: "Page Icon" }),
          pageBannerTheme: f.select(
            ["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"],
            { label: "Page Color Theme", default: "INDIGO" },
          ),
        },
        { label: "Page Theme", help: "Page banner settings. When blank, no page banner will be displayed." },
      ),
      siblings: f.pageQuery("siblings"),
      top: f.pageQuery("top"),
    },
  }),
  component(deferred(() => import("../blocks/navigation/geo-relevant-related-content/GeoRelevantRelatedContent")), {
    name: "GeoRelevantRelatedContent",
    label: "Geo Relevant Related Content",
    mode: "static",
    group: "Navigation",
    props: {
      prePickerTitle: f.text({
        label: "Title before location",
        help: "Text before the location control. Use Intl MessageFormat with {location} when you need conditional copy.",
        default: "What the data helps answer in ",
      }),
      postPickerTitle: f.text({
        label: "Title after location",
        help: "Optional text after the location control. Use Intl MessageFormat with {location}.",
      }),
      locationsCsvFile: f.file({
        accept: "text/csv",
        label: "Locations (CSV file)",
        help: "Upload a CSV with columns: name, displayName, displayNameAbbreviated, slug (header row optional). Slug is used as /state/{slug} for answer cards and geolocation matching.",
      }),
      tabs: f.array(
        f.object({
          tabLabel: f.text({ label: "Tab label", required: true }),
          featuredImageUrl: f.image({ label: "Featured image" }),
          cards: f.array(
            f.object({
              url: f.text({ address: true,
                label: "Page address",
                help: "The path of the page to show, for example /articles/some-page. For an answer, use the address of its national page.",
                required: true,
              }),
              updatedCadenceOverride: f.richText({
                headings: [1, 2, 3, 4, 5, 6],
                colors: "palette",
                highlights: "highlight",
                sizes: "text",
                tables: true,
                indent: true,
                label: "Updated line",
                help: "Shown under the card's title, for example \"Updates monthly\".",
              }),
            }),
            { label: "Cards" },
          ),
        }),
        {
          label: "Topics",
          help: "Each topic has its own image and its pages: answers, articles, explainers or basic pages.",
        },
      ),
      // REL-2: the pages the topics' cards name, read with the page.
      pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        select: { title: true, path: true },
        selectByType: { "answer-page": { updateStatus: true }, "explanser-page": { updateStatus: true } },
        where: { path: { in: { prop: "tabs", key: "cards.url" } } },
        limit: 60,
      }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/layout/grid-item/GridItem")), {
    name: "GridItem",
    label: "Grid Item",
    mode: "static",
    group: "Layout",
    props: {
      mobile: f.object(
        {
          row: f.text({
            label: "Row span",
            help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
            group: "Advanced",
          }),
          col: f.text({ label: "Column span", default: "1 / -1" }),
        },
        {
          label: "Mobile Position",
          help: "Click start and end columns to set the grid item position, defaults to full width",
        },
      ),
      tablet: f.object(
        {
          row: f.text({
            label: "Row span",
            help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
            group: "Advanced",
          }),
          col: f.text({ label: "Column span", default: "1 / -1" }),
        },
        {
          label: "Tablet Position",
          help: "Click start and end columns to set the grid item position, defaults to full width",
        },
      ),
      desktop: f.object(
        {
          row: f.text({
            label: "Row span",
            help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
            group: "Advanced",
          }),
          col: f.text({ label: "Column span", default: "1 / -1" }),
        },
        {
          label: "Desktop Position",
          help: "Click start and end columns to set the grid item position, defaults to full width",
        },
      ),
      as: f.select(["div", "section", "article", "aside", "hr"], { label: "Element Type", default: "div", group: "Advanced" }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/layout/group/Group")), {
    name: "Group",
    mode: "static",
    group: "Layout",
    props: {
      analyticsTag: f.text({
        label: "Analytics Tag",
        help: "Optional. Added as component_group to every link click inside this group (e.g. home_featured_lockup). Use snake_case.",
      }),
    },
    slots: { children: {} },
  }),
  component(placeholder("Guide Page Answer Sentence", []), {
    name: "GuidePageAnswerSentence",
    label: "Guide Page Answer Sentence",
    mode: "static",
    group: "Layout",
    props: {
      answerPage: f.ref("answer-page", { select: { title: true, path: true } }),
    },
  }),
  component(deferred(() => import("../blocks/layout/guide-section/GuideSectionWrapper")), {
    name: "GuideSectionWrapper",
    label: "Guide Section",
    mode: "static",
    group: "Layout",
    props: {
      title: f.text({ label: "Title", help: "The section's heading. The guide's Jump to list shows it." }),
      description: f.text({ label: "Description", help: "A line under the heading on what the section covers." }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/layout/guide-tile-grid/GuideTileGrid")), {
    name: "GuideTileGrid",
    label: "Guide Tile Grid",
    mode: "static",
    group: "Layout",
    props: {
      useHorizontalMobileLayout: f.boolean({ label: "Scroll sideways on a phone", help: "On a phone, the tiles sit in one row that scrolls, instead of one under another.", default: false }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/text/highlight-quote/HighlightQuote")), {
    name: "HighlightQuote",
    label: "Highlight Quote",
    mode: "static",
    group: "Content",
    props: {
      quote: f.multiline({ help: "The quote text to display", required: true }),
      color: f.ref("theme-color", {
        select: { "500": true, "600": true, name: true },
        label: "Theme Color",
        help: "The panel's color. Leave it empty to use the article banner's theme.",
      }),
    },
  }),
  component(deferred(() => import("../blocks/cards/how-we-can-help/HowWeCanHelp")), {
    name: "HowWeCanHelp",
    label: "How We Can Help",
    mode: "static",
    group: "Layout",
    props: {
      label: f.text({ label: "Title", required: true, default: "How we can help" }),
      groups: f.array(
        f.object({
          label: f.text({
            label: "Option label",
            help: "Label shown on the selectable option for this group",
            required: true,
            default: "Group",
          }),
          color: f.select(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"], {
            label: "Options box color",
            help: "Brand color used for the options box while this group is selected",
            default: "Indigo",
          }),
          cards: f.array(
            f.object({
              kind: f.select(["Basic", "Search"], {
                label: "Card type",
                help: "Basic card, or Search card (highlights site search with rotating example queries)",
                default: "Basic",
              }),
              heading: f.text({
                label: "Heading",
                help: "Heading shown above the search bar",
                default: "Find the data you need for your work",
                showIf: { field: "kind", equals: "Search" },
              }),
              searchDescription: f.text({
                label: "Description",
                help: "Optional supporting line under the heading",
                showIf: { field: "kind", equals: "Search" },
              }),
              example1: f.text({
                label: "Search example 1",
                help: "First example query cycled through the search bar",
                default: "How much does the federal government spend?",
                showIf: { field: "kind", equals: "Search" },
              }),
              example2: f.text({
                label: "Search example 2",
                help: "Second example query cycled through the search bar",
                default: "New Jersey minimum wage",
                showIf: { field: "kind", equals: "Search" },
              }),
              example3: f.text({
                label: "Search example 3",
                help: "Third example query cycled through the search bar",
                default: "US population by state",
                showIf: { field: "kind", equals: "Search" },
              }),
              type: f.select(["Number", "NumberLarge", "Large", "Stripe", "Small", "Highlighted", "Colorful", "Prompt"], {
                label: "Type",
                help: "Visual style of the basic card",
                default: "Large",
                showIf: { field: "kind", equals: "Basic" },
              }),
              title: f.richText({
                headings: [1, 2, 3, 4, 5, 6],
                colors: "palette",
                highlights: "highlight",
                sizes: "text",
                tables: true,
                indent: true,
                label: "Title",
                required: true,
                showIf: { field: "kind", equals: "Basic" },
              }),
              description: f.richText({
                headings: [1, 2, 3, 4, 5, 6],
                colors: "palette",
                highlights: "highlight",
                sizes: "text",
                tables: true,
                indent: true,
                label: "Description",
              }),
              url: f.text({ address: true, label: "Link URL", showIf: { field: "kind", equals: "Basic" } }),
              image: f.image({ label: "Image" }),
              localized: f.boolean({ label: "Localized", help: "Display local data available flag", default: false }),
              number: f.text({ label: "Number" }),
              numberColor: f.select(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700"], { label: "Number color", help: "Select a color for the number" }),
              arrowAlignment: f.select(["left", "right"], { label: "Arrow alignment", default: "right" }),
              openInNewWindow: f.boolean({
                label: "Open link in new window",
                default: false,
                showIf: { field: "kind", equals: "Basic" },
              }),
            }),
            { label: "Cards", help: "Cards shown when this group is selected (up to 3); drag items to reorder" },
          ),
        }),
        {
          label: "Groups",
          help: "Up to 3 selectable groups of cards. The first group is selected on page load; drag items to reorder.",
        },
      ),
    },
  }),
  component(placeholder("How We Can Help (Article)", []), {
    name: "HowWeCanHelpArticle",
    label: "How We Can Help (Article)",
    mode: "static",
    group: "Custom components",
    props: {
      label: f.text({ label: "Title", default: "How we can help" }),
      groups: f.array(
        f.object({
          label: f.text({
            label: "Option label",
            help: "Label shown on the selectable option for this group",
            default: "Group",
          }),
          color: f.select(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"], {
            label: "Options box color",
            help: "Brand color used for the options box while this group is selected",
            default: "Indigo",
          }),
          cards: f.array(
            f.object({
              kind: f.select(["Basic", "Search"], {
                label: "Card type",
                help: "Basic card, or Search card (highlights site search with rotating example queries)",
                default: "Basic",
              }),
              heading: f.text({
                label: "Heading",
                help: "Heading shown above the search bar",
                default: "Find the data you need for your work",
                showIf: { field: "kind", equals: "Search" },
              }),
              searchDescription: f.text({
                label: "Description",
                help: "Optional supporting line under the heading",
                showIf: { field: "kind", equals: "Search" },
              }),
              example1: f.text({
                label: "Search example 1",
                help: "First example query cycled through the search bar",
                default: "How much does the federal government spend?",
                showIf: { field: "kind", equals: "Search" },
              }),
              example2: f.text({
                label: "Search example 2",
                help: "Second example query cycled through the search bar",
                default: "New Jersey minimum wage",
                showIf: { field: "kind", equals: "Search" },
              }),
              example3: f.text({
                label: "Search example 3",
                help: "Third example query cycled through the search bar",
                default: "US population by state",
                showIf: { field: "kind", equals: "Search" },
              }),
              type: f.select(["Number", "NumberLarge", "Large", "Stripe", "Small", "Highlighted", "Colorful", "Prompt"], {
                label: "Type",
                help: "Visual style of the basic card",
                default: "Large",
                showIf: { field: "kind", equals: "Basic" },
              }),
              title: f.richText({
                headings: [1, 2, 3, 4, 5, 6],
                colors: "palette",
                highlights: "highlight",
                sizes: "text",
                tables: true,
                indent: true,
                label: "Title",
                showIf: { field: "kind", equals: "Basic" },
              }),
              description: f.richText({
                headings: [1, 2, 3, 4, 5, 6],
                colors: "palette",
                highlights: "highlight",
                sizes: "text",
                tables: true,
                indent: true,
                label: "Description",
              }),
              url: f.text({ address: true, label: "Link URL", showIf: { field: "kind", equals: "Basic" } }),
              image: f.image({ label: "Image" }),
              localized: f.boolean({ label: "Localized", help: "Display local data available flag", default: false }),
              number: f.text({ label: "Number" }),
              numberColor: f.select(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700"], { label: "Number color", help: "Select a color for the number" }),
              arrowAlignment: f.select(["left", "right"], { label: "Arrow alignment", default: "right" }),
              openInNewWindow: f.boolean({
                label: "Open link in new window",
                default: false,
                showIf: { field: "kind", equals: "Basic" },
              }),
            }),
            { label: "Cards", help: "Cards shown when this group is selected (up to 3); drag items to reorder" },
          ),
        }),
        {
          label: "Groups",
          help: "Up to 3 selectable groups of cards. The first group is selected on page load; drag items to reorder.",
        },
      ),
    },
  }),
  component(deferred(() => import("../blocks/text/icon-title/IconTitle")), {
    name: "IconTitle",
    label: "Icon Title",
    mode: "static",
    group: "Content",
    props: {
      text: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      icon: f.select(["none", "library", "upload"], { default: "none" }),
      iconName: f.select(["arrow-down-64", "arrow-left-64", "arrow-right-64", "arrow-up-64", "book-64", "checkmark-64", "clock-64", "close-64", "data-64", "definition-64", "download-64", "external-64", "filter-64", "globe-64", "hand-tap-64", "info-64", "map-64", "minus-64", "plus-64", "question-circle-64", "search-64", "thumbs-down-64", "thumbs-down-filled-64", "thumbs-up-64", "thumbs-up-filled-64", "trending-64"], {
        input: "icon",
        showIf: { field: "icon", equals: "library" },
      }),
      iconImage: f.image({ showIf: { field: "icon", equals: "upload" } }),
      badge: f.select(["none", "text", "upload"], { default: "none" }),
      badgeText: f.text({ showIf: { field: "badge", equals: "text" } }),
      badgeColor: f.select(["grey", "orange", "red", "magenta", "purple", "indigo", "blue", "green", "lavender", "olive", "yellow"], {
        label: "Badge Color (300 shade)",
        help: "Select a color family; the 300 shade will be used",
        default: "yellow",
        showIf: { field: "badge", equals: "text" },
      }),
      badgeImage: f.image({ showIf: { field: "badge", equals: "upload" } }),
    },
  }),
  component(islands.InlineNewsletter, {
    name: "InlineNewsletter",
    label: "Inline Newsletter",
    mode: "interactive",
    group: "Hidden in Builder",
    props: {
      emailList: f.object(
        {
          listKey: f.text(),
          reference: f.ref("newsletter-configuration", {
            select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
          }),
        },
        // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
        { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
      ),
      title: f.text({ help: "Title to display in the newsletter. Recommended: 40 characters or fewer." }),
      description: f.text({ help: "Description to display in the newsletter. Recommended: 50 characters or fewer." }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter",
        default: "inline_input",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(islands.InlineNewsletterCollapsed, {
    name: "InlineNewsletterCollapsed",
    label: "Inline Newsletter Collapsed (articles)",
    mode: "interactive",
    group: "Hidden in Builder",
    props: {
      emailList: f.object(
        {
          listKey: f.text(),
          reference: f.ref("newsletter-configuration", {
            select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
          }),
        },
        // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
        { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
      ),
      variant: f.select(["Clear", "Fill", "Aside"], {
        help: "Variant to use for the newsletter",
        required: true,
        default: "Clear",
      }),
      title: f.text(),
      description: f.text(),
      toggleText: f.text({
        help: "Text to display when the newsletter is collapsed",
        default: "Subscribe for weekly, data-driven insights. No spin, just the facts.",
      }),
      greyBackground: f.boolean({
        label: "Grey background",
        help: "Toggle on for a grey background with medium padding and a small border radius. Toggle off for a white background.",
        default: false,
        showIf: { field: "variant", equals: "Fill" },
      }),
      modalTitle: f.text({
        help: "Title to display in the subscription modal (or on-page for Aside variant)",
        default: "Get weekly insights",
      }),
      modalDescription: f.text({
        help: "Description to display in the subscription modal (or on-page for Aside variant)",
        initial: "Subscribe for data-driven insights. No spin, just the facts.",
      }),
      subscribeDisclaimer: f.text({ help: "Disclaimer to display in the subscription modal" }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter",
        default: "aside_input",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(islands.InlineNewsletterHighlight, {
    name: "InlineNewsletterHighlight",
    label: "Inline Newsletter Highlight",
    mode: "interactive",
    group: "Hidden in Builder",
    props: {
      emailList: f.object(
        {
          listKey: f.text(),
          reference: f.ref("newsletter-configuration", {
            select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
          }),
        },
        // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
        { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
      ),
      title: f.text({ initial: "Sign up for our public policy newsletter", placeholder: "Our government is complex. Our data doesn’t have to be." }),
      subscribeText: f.text({
        label: "Description",
        help: "Description to display below the title",
        default: "Subscribe for weekly, data-driven insights. No spin, just the facts.",
      }),
      topSpacing: f.boolean({ default: true }),
      bottomSpacing: f.boolean({ default: true }),
      hideGraphShape: f.boolean({ label: "Hide the swoosh", default: false }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter",
        default: "highlight",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(deferred(() => import("../blocks/forms/interactive-inflation-calculator/InflationCalculator")), {
    name: "Interactive Inflation Calculator",
    mode: "static",
    group: "Custom components",
    props: {
      title: f.text({ initial: "Inflation Calculator" }),
      submitButtonText: f.text({ label: "Button text", default: "Submit" }),
      // QUIET-4: the consumer price index by month, and the form's fields from the address, read with the page.
      series: f.query("gold-cpi-table", {
        select: { year: true, month: true, cpiValue: true },
        orderBy: { year: "asc", month: "asc" },
        limit: 3000,
        params: ["amount", "fromYear", "fromMonth", "toYear", "toMonth", "item"],
      }),
      // The items' prices in the month the calculation ends at, or in the latest months when the address doesn't say.
      endItems: f.query("item-cpi-table", {
        select: { name: true, year: true, month: true, cpi: true },
        where: { year: { url: "toYear" }, month: { url: "toMonth" } },
        orderBy: { year: "desc", month: "desc" },
        limit: 40,
      }),
      // The chosen item's price in the month it starts at; a tier matches nothing when no item is chosen.
      startItems: f.query("item-cpi-table", {
        select: { name: true, year: true, month: true, cpi: true },
        where: { year: { url: "fromYear" }, month: { url: "fromMonth" } },
        tiers: [{ name: { url: "item" } }],
        limit: 5,
      }),
    },
  }),
  component(islands.InteractiveChartWrapper, {
    name: "InteractiveChartWrapper",
    label: "Interactive Chart Wrapper",
    mode: "interactive",
    group: "Charts",
    props: {
      flourishIds: f.array(f.object({ id: f.text({ required: true }) }), {
        help: "Array of Flourish chart IDs to display in the story. When using the standard experience type, only the first Flourish chart is displayed.",
      }),
      experienceType: f.select(["standard", "picker", "paginated"], {
        help: "Choose the type of interactive chart experience you want to create.",
        default: "standard",
      }),
      title: f.text(),
      defaultPickerValue: f.text(),
      prePickerTitle: f.text({
        help: "Enter text you would like to show before the inline picker. Use Intl MessageFormat with {location} to add text logic for specific locations",
        showIf: { field: "experienceType", equals: "picker" },
      }),
      postPickerTitle: f.text({
        help: "Enter text you would like to show after the inline picker. Use Intl MessageFormat with {location} to add text logic for specific locations",
        showIf: { field: "experienceType", equals: "picker" },
      }),
      tooltipText: f.text({
        help: "Text to show on tooltip under the chart picker. It will not be shown again once dismissed",
        showIf: { field: "experienceType", equals: "picker" },
      }),
      subtitle: f.text(),
      paginatorItems: f.array(
        f.object({
          description: f.text({
            label: "Description",
            help: "The description of the paginator item. Will be displayed between the pagination buttons. If not provided, the item will have a blank description. Text will be capped at 3 lines ~180 characters",
          }),
        }),
        { label: "Paginator items descriptions", showIf: { field: "experienceType", equals: "paginated" } },
      ),
      chartText: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
      }),
      headingLevel: f.select(["h2", "h3"], { default: "h2" }),
      sources: f.array(
        f.object({
          agencyName: f.text({ required: true }),
          sourceName: f.text(),
          sourceExplanation: f.text(),
          datasetName: f.text(),
          sourceDisplayUrl: f.text({ address: true, label: "Source URL" }),
          url: f.text({ address: true, label: "Agency URL (deprecated)", help: "Legacy field. Use Source URL for new content" }),
          urlDisplayText: f.text(),
          dateOfRetrieval: f.text(),
        }),
      ),
      image: f.image(),
      width: f.select(["Normal", "Large", "Extra large", "Full page (8 columns)", "Full page (12 columns)"], {
        default: "Normal",
      }),
    },
    slots: { children: {} },
  }),
  component(islands.JumpToButton, {
    name: "JumpToButton",
    mode: "interactive",
    group: "Navigation",
    props: {
      includeH2: f.boolean({ label: "Include all H2 headings", default: true }),
      includeH3: f.boolean({ label: "Include all H3 headings", default: false }),
    },
  }),
  component(deferred(() => import("../blocks/headers/landing-header/LandingHeader")), {
    name: "LandingHeader",
    label: "Landing Header",
    mode: "static",
    group: "Layout",
    props: {
      title: f.text({ required: true }),
      description: f.text({ required: true }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/layout/layout-grid/LayoutGrid")), {
    name: "LayoutGrid",
    label: "Layout Grid",
    mode: "static",
    group: "Layout",
    props: {
      showGridOverlay: f.boolean({ label: "Show Grid Overlay", default: false }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/cards/linked-guide-tile/LinkedGuideTile")), {
    name: "LinkedGuideTile",
    label: "Linked Guide Tile",
    mode: "static",
    group: "Navigation",
    props: {
      size: f.select(["1/3", "2/3", "3/3"], {
        help: "Select a size corresponding to the desired width of the component on desktop.",
        default: "1/3",
      }),
      variant: f.select(["filled", "outline"], {
        help: "Select whether the tile should have a filled background or just an outline.",
        default: "filled",
      }),
      // REL-3 and MAP-7: the guide is a reference. A path stored here becomes one when the import is loaded again.
      guideUrl: f.ref("guide-page", {
        select: {
          title: true,
          description: true,
          path: true,
          seoNoindex: true,
          cardImage: true,
          thumbnail: true,
          highlightColor: { "500": true },
          answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
        },
        label: "Guide page",
        help: "The guide the tile links to.",
      }),
      guide: f.ref("guide-page", {
        select: {
          title: true,
          description: true,
          path: true,
          seoNoindex: true,
          cardImage: true,
          thumbnail: true,
          highlightColor: true,
          answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
        },
        label: "Guide Page (Deprecated — use Guide Page URL)",
        help: "Deprecated: use the \"Guide Page URL\" field instead. Retained so existing tiles keep working.",
        group: "Advanced",
      }),
      color: f.ref("theme-color", { select: { "500": true, "600": true, name: true }, help: "Select a color theme." }),
      primaryCategory: f.ref("category", { select: { name: true } }),
      secondaryCategory: f.ref("category", { select: { name: true } }),
    },
  }),
  component(deferred(() => import("../blocks/cards/linked-tile/LinkedTile")), {
    name: "LinkedTile",
    label: "Linked Tile",
    mode: "static",
    group: "Navigation",
    props: {
      title: f.text({ label: "Title", default: "Title" }),
      description: f.text({ label: "Description", default: "Description" }),
      url: f.text({ address: true, label: "URL", default: "/" }),
    },
    slots: { children: {} },
  }),
  component(placeholder("List", []), {
    name: "List",
    mode: "static",
    group: "Layout",
    props: {
      isNumbered: f.boolean({ label: "Numbered list", default: false }),
      items: f.array(f.object({ text: f.text(), url: f.text({ label: "URL" }) })),
    },
  }),
  component(deferred(() => import("../blocks/layout/logo-container/LogoContainer")), {
    name: "LogoContainer",
    label: "Logo Container",
    mode: "static",
    group: "Layout",
    props: {},
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/navigation/manual-related-cards/ManualRelatedCards")), {
    name: "ManualRelatedCards",
    label: "Manual Related Cards",
    mode: "static",
    group: "Custom components",
    props: {
      title: f.text({
        label: "Title",
        help: "Optional. Leave blank to hide the section title.",
        default: "Related articles",
      }),
      description: f.text({ label: "Subtitle", help: "Optional. Shown below the title when set." }),
      locationType: f.select(
        [
          "country",
          "state",
          "metro-area",
          "county",
          "city",
          "census-region",
          "congressional-district",
          "metropolitan-statistical-area",
          "school-district",
        ],
        {
          label: "Answer location type",
          help: "Optional. Geo segment in the answer URL (e.g. state). Use together with “Answer location slug” for a direct lookup.",
        },
      ),
      location: f.text({
        label: "Answer location slug",
        help: "Optional. For answer URLs: URL segment for the place (e.g. california) when “Answer location type” is set, so paths become …/state/california. If type is empty, this is matched against geo data instead (legacy).",
      }),
      cards: f.array(
        f.object({
          url: f.text({ address: true,
            label: "Page address",
            help: "The path of the page to show, for example /articles/some-page.",
          }),
        }),
        { label: "Cards" },
      ),
      // REL-2: the pages the cards' addresses name, read with the page.
      pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        select: { title: true, path: true, ...CARD_PICTURE },
        selectByType: {
          "article-page": { publishedTimestamp: true, ...BANNER_PICTURE },
          "answer-page": { updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
          "explanser-page": { updateStatus: true, ...BANNER_PICTURE },
        },
        where: { path: { in: { prop: "cards", key: "url" } } },
        limit: 24,
      }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/cards/media-mention-card/MediaMentionCard")), {
    name: "MediaMentionCard",
    mode: "static",
    group: "Content",
    props: {
      newsOutletName: f.text({ help: "Name of the news outlet", required: true }),
      newsOutletIcon: f.image({ help: "Icon of the news outlet" }),
      headline: f.text({ help: "Headline or title of the media mention", required: true }),
      quote: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        help: "Optional quote or excerpt from the article. Wrap any portion of the quote in double curly braces ({{text}}) to style it as highlighted text.",
      }),
      newsArticleUrl: f.text({ address: true, help: "Link to the full news article", required: true }),
      usafactsArticleUrl: f.text({ address: true,
        help: "Link to the USAFacts article. It can be a relative or absolute URL. Example: /articles/usafacts-article",
        required: true,
      }),
      ctaButtonText: f.text({ help: "Text for the CTA button", required: true, default: "See our data" }),
    },
  }),
  component(placeholder("Modal Trigger Button", []), {
    name: "ModalTriggerButton",
    label: "Modal Trigger Button",
    mode: "static",
    group: "Custom components",
    props: {
      title: f.text(),
      url: f.text({ address: true, help: "Not used for navigation — the button opens the modal", default: "#" }),
      size: f.select(["Small", "Large"], { default: "Large" }),
      style: f.select(
        ["Primary", "Secondary on white", "Secondary on grey", "Secondary on dark", "Secondary on color"],
        { default: "Primary" },
      ),
      fullWidth: f.boolean({ default: false }),
    },
  }),
  component(placeholder("Nominations Live Table", []), {
    name: "NominationsLiveTable",
    label: "Nominations Live Table",
    mode: "static",
    group: "Content",
    props: {
      title: f.text({
        label: "Title",
        help: "Overrides the default table title. Leave empty to use the localized default.",
      }),
      description: f.multiline({
        label: "Description",
        help: "Overrides the default table description. Leave empty to use the localized default.",
      }),
      maxRows: f.number({ label: "Maximum number of rows displayed", default: 10 }),
    },
  }),
  component(deferred(() => import("../blocks/text/pcm-entry/PCMEntry")), {
    name: "PCMEntry",
    mode: "static",
    group: "Custom components",
    props: {
      variant: f.select(["default", "aside"], {
        help: "default for the full card, or aside for the narrow one in an article's sidebar.",
        default: "default",
      }),
      title: f.text({ default: "Ask the data" }),
      description: f.text(),
      image: f.image(),
      question: f.text({
        help: "The question the box starts with.",
        default: "Where do my tax dollars go?",
      }),
      analyticsEvent: f.text({
        help: "Add title for a custom analytics event that fires when user clicks on the card or submits a value",
      }),
    },
  }),
  component(deferred(() => import("../blocks/layout/peakaboo-collapse/PeakabooCollapse")), {
    name: "PeakabooCollapse",
    label: "Peakaboo collapse",
    mode: "static",
    group: "Layout",
    props: {
      text: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      contentModalId: f.text({
        label: "Content modal id",
        help: "The modal id of the Sheet that Show more opens on a phone.",
      }),
    },
  }),
  component(placeholder("Dynamic Container", ["children"]), {
    name: "PersonalizationContainer",
    label: "Dynamic Container",
    mode: "static",
    group: "Builder",
    props: {
      variants: f.array(
        f.object({
          name: f.text(),
          query: f.json({ label: "Targeting rules" }),
          startDate: f.datetime(),
          endDate: f.datetime(),
        }),
      ),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/headers/photo-banner/PhotoBanner")), {
    name: "PhotoBanner",
    mode: "static",
    group: "Layout",
    props: {
      title: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      description: f.multiline(),
      code: f.text({
        help: "HTML or embed snippet (e.g. embedded form). Shown below the description. Scripts are executed on the client.",
      }),
      priorityLoading: f.boolean({
        help: "Whether to load the image with priority. Set this to true if this banner is the first one on the page.",
        default: false,
      }),
      image: f.image({ help: "Background image for the banner" }),
      variant: f.select(["center", "stripe"], { required: true, default: "center" }),
      links: f.array(
        f.object({
          linkText: f.text({ help: "Text for the link button", required: true }),
          linkUrl: f.text({ address: true, required: true }),
          openInNewWindow: f.boolean({ default: false }),
        }),
      ),
      // LEGACY-2: a button under the banner that moves to a part of the page.
      showJumpLink: f.boolean({ label: "Show jump button", group: "Jump button" }),
      jumpLinkText: f.text({ label: "Button text", group: "Jump button", showIf: { field: "showJumpLink", equals: true } }),
      jumpLinkAnchorId: f.text({ label: "Anchor", help: "The id of the part of the page the button moves to, without the #.", group: "Jump button", showIf: { field: "showJumpLink", equals: true } }),
    },
  }),
  component(islands.Quiz, {
    name: "Quiz",
    mode: "interactive",
    group: "Content",
    props: {
      question: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        required: true,
      }),
      options: f.array(f.text(), { required: true }),
      answer: f.text({ required: true }),
      successText: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Right answer message",
        help: "Shown after a right answer. Leave empty for \"Nice work, that's right!\"",
      }),
      errorText: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Wrong answer message",
        help: "Shown after a wrong answer, followed by \"The correct value is\" and the answer. Leave empty for \"Oops, better dig into the data.\"",
      }),
      tiktokVideoId: f.text(),
    },
  }),
  component(placeholder("Raw:Img", []), {
    name: "Raw:Img",
    mode: "static",
    group: "Builder",
    props: {
      image: f.image(),
    },
  }),
  component(deferred(() => import("../blocks/navigation/recent-articles/RecentArticles")), {
    name: "RecentArticles",
    label: "Recent Articles",
    mode: "static",
    group: "Navigation",
    props: {
      numberOfArticles: f.number({
        label: "Number of Articles",
        help: "Maximum number of articles to fetch. If not defined, it will fallback to 4 articles.",
        default: 4,
      }),
      categories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true, url: true } }) }), {
        label: "Categories",
        help: "With one category, the button goes to its articles; otherwise to all articles.",
      }),
      buttonText: f.text({ label: "Button text", default: "See all articles" }),
      // REL-2: the newest articles in the categories, by when they were last updated.
      articles: f.query("article-page", {
        select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true },
        where: { category: { in: { prop: "categories", key: "categoryData" } } },
        orderBy: { updatedTimestamp: "desc" },
        limit: { prop: "numberOfArticles", default: 4, max: 12 },
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/recently-asked-questions/RecentlyAskedQuestions")), {
    name: "RecentlyAskedQuestions",
    label: "Recently Asked Questions",
    mode: "static",
    group: "Navigation",
    props: {
      numberOfArticles: f.number({
        label: "Number of Articles",
        help: "Maximum number of articles to fetch at once",
        default: 4,
      }),
      categories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true } }) }), {
        label: "Categories",
      }),
      // REL-2: questions in the categories, newest first, each by its default answer page.
      questions: f.query("question", {
        select: { defaultAnswerPage: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE } },
        where: {
          defaultAnswerPage: { ne: null },
          $or: [{ category: { in: { prop: "categories", key: "categoryData" } } }, { secondaryCategory: { in: { prop: "categories", key: "categoryData" } } }],
        },
        orderBy: { $publishedAt: "desc" },
        limit: { prop: "numberOfArticles", default: 4, max: 12 },
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/related-pages/RelatedPages")), {
    name: "RelatedPages",
    label: "Related Pages",
    mode: "static",
    group: "Navigation",
    props: {
      titleText: f.text({ label: "Title", default: "Keep exploring" }),
      count: f.number({ label: "Number of pages", default: 4, min: 1, max: 12 }),
      pageTypes: f.multiSelect(["answer-page", "article-page", "basic-page", "explanser-page"], {
        label: "Page types",
        help: "Which kinds of pages to list.",
        default: ["answer-page", "article-page", "explanser-page", "basic-page"],
      }),
      contentFormats: f.multiSelect(
        [
          "basic-page",
          "video-landing-page",
          "video-detail-page",
          "newsletter-page",
          "hub-page",
          "landing-page",
          "visualization-page",
          "article-page",
          "article-visualization-page",
          "viz-lab-page",
          "analyst-notes-page",
          "brand-content-page",
        ],
        {
          label: "Basic page formats",
          help: "Which basic pages to list. Leave it empty to list them all.",
          initial: [
            "newsletter-page",
            "video-landing-page",
            "hub-page",
            "landing-page",
            "article-page",
            "viz-lab-page",
            "analyst-notes-page",
          ],
        },
      ),
      showSearchBar: f.boolean({
        label: "Show search bar",
        help: "Not shown here: the bar searched with the live site's search service.",
        default: false,
      }),
      // REL-1: pages in this page's category, then its secondary one, newest first. The live site ranks them by meaning.
      pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        select: { title: true, path: true, ...CARD_PICTURE },
        selectByType: {
          "article-page": { publishedTimestamp: true, ...BANNER_PICTURE },
          "answer-page": { updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
          "explanser-page": { updateStatus: true, ...BANNER_PICTURE },
        },
        where: { id: { ne: { page: "id" } }, $or: [{ isHiddenFromKeepExploring: null }, { isHiddenFromKeepExploring: false }] },
        byType: {
          // An answer page for another place isn't related: only this page's place, the country's, or none.
          "answer-page": { $or: [{ geoLocation: { page: "geoLocation" } }, { geoLocation: null }, { "geoLocation.slug": "united-states" }] },
          "article-page": { $or: [{ contentFormat: null }, { contentFormat: { ne: "glossary-page" } }] },
          "basic-page": { contentFormat: { in: { prop: "contentFormats" } }, $or: [{ contentFormat: null }, { contentFormat: { ne: "hub-page" } }] },
        },
        types: { prop: "pageTypes" },
        tiers: [
          { $or: [{ category: { page: "category" } }, { secondaryCategory: { page: "category" } }] },
          { $or: [{ category: { page: "secondaryCategory" } }, { secondaryCategory: { page: "secondaryCategory" } }] },
        ],
        orderBy: { $publishedAt: "desc" },
        limit: { prop: "count", default: 4, max: 12 },
        // FRESH-2, on the owner's word: an hour stale at most, so no page that joins, leaves or changes in it purges others.
        tolerance: "1h",
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/related-pages-brand-articles/RelatedPagesBrandArticles")), {
    name: "RelatedPagesBrandArticles",
    label: "Related Pages Brand Articles",
    mode: "static",
    group: "Navigation",
    props: {
      headline: f.text({ label: "Headline", help: "Optional. Shown above the featured cards." }),
      sheetTitle: f.text({
        label: "Sheet title",
        help: "Optional. Title shown at the top of the \"See all\" sheet. Defaults to the headline.",
      }),
      sheetDescription: f.multiline({
        label: "Sheet description",
        help: "Optional. Description shown below the sheet title.",
      }),
      categories: f.array(f.text(), {
        label: "Categories",
        help: "Optional. Filters the featured cards, and each category becomes a collapsible section in the \"See all\" sheet (filtered to that category and the selected audiences).",
      }),
      audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"], {
        label: "Audience",
        help: "Optional. Filters all content pulled by this component: the featured cards and every section in the \"See all\" sheet.",
        default: [],
      }),
      featuredUrl: f.text({ address: true,
        label: "Featured page",
        help: "Optional. The path of a brand content page to show first, for example /articles/some-page. The newest brand content fills the rest.",
      }),
      numberOfCards: f.number({
        label: "Number of cards",
        help: "How many cards to show in the featured row (1–3).",
        default: 3,
      }),
      seeAllButton: f.object(
        { isButtonHidden: f.boolean({ label: "Hide button", default: false }), text: f.text({ label: "Text" }) },
        { label: "See all button" },
      ),
      // LEGACY-2: the featured cards' and the "See all" button's background.
      background: f.select(["Grey", "White"], { label: "Background", default: "Grey" }),
      // REL-2: brand content for the audiences and categories, newest first, and the page picked to go first.
      articles: f.query("article-page", {
        select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true },
        where: {
          contentFormat: "brand-content-page",
          audience: { hasAny: { prop: "audience" } },
          $or: [{ category: { in: { prop: "categories" } } }, { secondaryCategory: { in: { prop: "categories" } } }],
        },
        orderBy: { publishedTimestamp: "desc" },
        limit: 24,
      }),
      featured: f.query("article-page", { select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true }, where: { path: { in: { prop: "featuredUrl" } } }, limit: 1 }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/related-pages-by-category/RelatedPagesByCategory")), {
    name: "RelatedPagesByCategory",
    label: "Related Pages by Category",
    mode: "static",
    group: "Navigation",
    props: {
      isHeaderHidden: f.boolean({ label: "Hide header", help: "If true, the header will be hidden", default: false }),
      isFilterButtonsHidden: f.boolean({ label: "Hide filter buttons" }),
      isAlphaSort: f.boolean({ label: "Sort alphabetically" }),
      tileType: f.select(["Standard", "ArticleCard", "ArrowCard"]),
      headline: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Headline",
        help: "The list's heading. Pages are listed by category and tags, newest first.",
      }),
      subheading: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Subheading",
      }),
      headerSpacing: f.select(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"], { help: "Spacing between the header and the subheading", default: "XXS" }),
      category: f.ref("category", {
        select: { name: true, url: true, indexPageFilters: true, indexPageFilterSlugs: true },
        label: "Category",
        required: true,
      }),
      audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"], {
        label: "Audience",
        help: "Optional. When set, only article pages tagged with the selected audiences are pulled. Leave empty to include every audience.",
        default: [],
      }),
      tags: f.array(f.text()),
      numberOfItems: f.number({ label: "Number of Items", help: "Maximum number of items to fetch", default: 6 }),
      isMobileCarousel: f.boolean({ label: "Use mobile carousel", default: false }),
      pageTypes: f.multiSelect(["answer-page", "article-page", "basic-page", "explanser-page"], {
        default: ["answer-page", "article-page", "explanser-page", "basic-page"],
      }),
      contentFormats: f.multiSelect(
        [
          "basic-page",
          "video-landing-page",
          "video-detail-page",
          "newsletter-page",
          "hub-page",
          "landing-page",
          "visualization-page",
          "article-page",
          "article-visualization-page",
          "viz-lab-page",
          "analyst-notes-page",
          "brand-content-page",
        ],
        {
          label: "Basic Page Content Formats",
          help: "If no content formats are selected, all basic page content formats will be pulled",
          default: [
            "newsletter-page",
            "video-landing-page",
            "hub-page",
            "landing-page",
            "article-page",
            "viz-lab-page",
            "analyst-notes-page",
            "brand-content-page",
          ],
        },
      ),
      otherCategories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true, url: true, indexPageFilters: true, indexPageFilterSlugs: true }, label: "Category" }) }), {
        label: "Other Categories",
        help: "When filled, the related pages will be filtered by these categories in addition to the category selected above.",
      }),
      seeAllButton: f.object(
        {
          isButtonHidden: f.boolean({ label: "Hide button", default: false }),
          text: f.text({ label: "Text" }),
          url: f.text({ address: true, label: "URL", help: "It defaults to the category index page but can be overridden." }),
        },
        { label: "See All Button" },
      ),
      // REL-2: pages of the chosen types in the category, newest first. A content format filters only the type it
      // belongs to, and a type none of the chosen formats belong to isn't filtered by them, as on the live site.
      pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        // Each page's categories, by id, for the buttons that narrow the list to one of the block's categories.
        select: { title: true, path: true, ...CARD_PICTURE, category: { name: true }, secondaryCategory: { name: true } },
        selectByType: {
          "answer-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
          "explanser-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE },
          "article-page": { tags: true, contentFormat: true, publishedTimestamp: true, description: true, ...BANNER_PICTURE },
          "basic-page": { categoryTags: true, contentFormat: true, description: true },
        },
        // In the category or any of the other categories, as its category or its secondary one, as live's.
        where: {
          $or: [
            { category: { prop: "category" } },
            { secondaryCategory: { prop: "category" } },
            { category: { in: { prop: "otherCategories", key: "categoryData" } } },
            { secondaryCategory: { in: { prop: "otherCategories", key: "categoryData" } } },
          ],
        },
        byType: {
          // An answer page for one place isn't listed: the country's, or one with no place, as on the live site.
          "answer-page": { categoryTags: { hasAll: { prop: "tags" } }, $or: [{ geoLocation: null }, { "geoLocation.slug": "united-states" }] },
          "explanser-page": { categoryTags: { hasAll: { prop: "tags" } } },
          "article-page": {
            contentFormat: { in: { prop: "contentFormats", only: ["article-page", "glossary-page", "article-visualization-page", "viz-lab-page", "analyst-notes-page", "brand-content-page"] } },
            tags: { hasAll: { prop: "tags" } },
            audience: { hasAny: { prop: "audience" } },
          },
          "basic-page": {
            contentFormat: { in: { prop: "contentFormats", only: ["basic-page", "video-landing-page", "newsletter-page", "hub-page", "visualization-page", "landing-page", "video-detail-page"] } },
            categoryTags: { hasAll: { prop: "tags" } },
          },
        },
        types: { prop: "pageTypes" },
        orderBy: { $publishedAt: "desc" },
        limit: { prop: "numberOfItems", default: 6, max: 24 },
      }),
    },
  }),
  component(islands.ScrollyTelling, {
    name: "ScrollyTelling",
    label: "Scrolly Telling",
    mode: "interactive",
    group: "Charts",
    props: {
      steps: f.array(
        f.object({
          title: f.text(),
          body: f.richText({
            headings: [1, 2, 3, 4, 5, 6],
            colors: "palette",
            highlights: "highlight",
            sizes: "text",
            tables: true,
            indent: true,
            required: true,
          }),
          flourishId: f.text({ label: "Flourish ID", help: "The Flourish visualisation this step shows. Leave it empty to keep the previous step's chart." }),
        }),
      ),
    },
  }),
  component(deferred(() => import("../blocks/navigation/search-card/SearchCard")), {
    name: "SearchCard",
    label: "Search Card",
    mode: "static",
    group: "Content",
    props: {
      heading: f.text({
        label: "Heading",
        help: "Heading shown above the search bar",
        default: "Find the data you need for your work",
      }),
      description: f.text({ label: "Description", help: "Optional supporting line under the heading" }),
      example1: f.text({
        label: "Search example 1",
        help: "First example query cycled through the search bar",
        default: "How much does the federal government spend?",
      }),
      example2: f.text({
        label: "Search example 2",
        help: "Second example query cycled through the search bar",
        default: "New Jersey minimum wage",
      }),
      example3: f.text({
        label: "Search example 3",
        help: "Third example query cycled through the search bar",
        default: "US population by state",
      }),
    },
  }),
  component(deferred(() => import("../blocks/headers/section-intro/SectionIntro")), {
    name: "SectionIntro",
    label: "Section Intro",
    mode: "static",
    group: "Layout",
    props: {
      preHeading: f.text({ label: "Pre Heading", required: true }),
      title: f.text({ label: "Title", required: true }),
      description: f.text({ label: "Description", required: true }),
      image: f.image({ required: true }),
      backgroundBannerConfig: f.select(["Automatic", "Background 1", "Background 2", "Background 3"], {
        required: true,
        default: "Automatic",
      }),
    },
  }),
  component(placeholder("Slot", []), {
    name: "Slot",
    mode: "static",
    group: "Builder",
    props: {
      name: f.text({ default: "children" }),
    },
  }),
  component(deferred(() => import("../blocks/text/sources-on-footer/SourcesOnFooter")), {
    name: "SourcesOnFooter",
    mode: "static",
    group: "Layout",
    props: {
      agencies: f.array(
        f.object({
          logo: f.image(),
          name: f.text({ required: true }),
          builderSourceNames: f.array(f.object({ sourceName: f.text() }), { label: "Source names" }),
        }),
      ),
      description: f.text({
        help: "Description of the sources and methodology used to create the page",
        default: "All of the data on the page was sourced directly from government agencies. The analysis and final review was performed by USAFacts. Findings were summarized with the help of AI.",
      }),
    },
  }),
  component(deferred(() => import("../blocks/layout/spacer/Spacer")), {
    name: "Spacer",
    mode: "static",
    group: "Layout",
    props: {
      size: f.select(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"], {
        help: "Select a theme value for the spacer. The spacer height will be different on mobile and desktop matching our theme guidelines.",
        default: "XL",
      }),
    },
  }),
  component(deferred(() => import("../blocks/cards/spotlight-article/SpotlightArticle")), {
    name: "SpotlightArticle",
    label: "Spotlight Article",
    mode: "static",
    group: "Content",
    props: {
      // SPOT-3: an article, or an answer, as live's cards spotlight either. An answer has no description of its own: the
      // import fills the card's from the copy Builder kept with the reference.
      page: f.refAny(["article-page", "answer-page"], { select: { "article-page": { title: true, path: true, description: true }, "answer-page": { title: true, path: true } } }),
      chart: pickedChart({ label: "Chart from page", help: "A chart picked from the selected page, drawn in the card. It can't be clicked." }),
      title: f.text({ label: "Title override", help: "Optional. Defaults to the selected page’s title." }),
      description: f.multiline({
        label: "Description",
        help: "Auto-fills from the page — the article excerpt, or an answer page’s first paragraph. Enter text here to override it.",
      }),
      chartTitle: f.multiline({
        label: "Chart caption",
        help: "Caption shown above the chart. For answer pages, use the scaled value sentence.",
      }),
      chartImage: f.image({
        label: "Chart image (fallback)",
        help: "Optional static chart image with a transparent background. Used when no chart is picked from the page.",
      }),
    },
  }),
  component(deferred(() => import("../blocks/navigation/sticky-button/StickyButton")), {
    name: "StickyButton",
    label: "Sticky Button",
    mode: "static",
    group: "Navigation",
    props: {
      title: f.text({ required: true, default: "Sign the petition" }),
      url: f.text({ address: true, help: "External or internal URL to navigate to" }),
      anchorId: f.text({ help: "The ID of a section to scroll to (e.g. \"sign\")" }),
      hideAnchorId: f.text({
        help: "The ID of a section that, when visible, will hide this button. Use \"site-footer\" to hide it before the footer.",
        default: "site-footer",
      }),
      size: f.select(["Small", "Large"], { default: "Large" }),
      style: f.select(
        ["Primary", "Secondary on white", "Secondary on grey", "Secondary on dark", "Secondary on color"],
        { default: "Primary" },
      ),
      fullWidth: f.boolean({ help: "Stretches the button text to fill the container width", default: true }),
      variant: f.select(["default", "fullWidth"], { default: "default" }),
    },
  }),
  component(placeholder("Sticky Tab Navigation", []), {
    name: "StickyTabNav",
    label: "Sticky Tab Navigation",
    mode: "static",
    group: "Navigation",
    props: {
      tabs: f.array(
        f.object({
          label: f.text({ help: "Tab label visible to the user" }),
          anchorId: f.text({ help: "The id attribute of the target section element" }),
        }),
      ),
    },
  }),
  component(islands.SwooshyHeader, {
    name: "SwooshyHeader",
    mode: "interactive",
    group: "Custom components",
    props: {
      title: f.text({ required: true }),
      subheading: f.text(),
      icon: f.image(),
      showSubscribeForm: f.boolean({ help: "Show the newsletter subscribe form below the header.", default: true }),
      NewsLetterCards: f.array(f.object({ title: f.text(), description: f.text(), listId: f.text() }), {
        help: "Cards to display in the header",
      }),
      listId: f.text({
        help: "Klaviyo ListID required, defaults to flagship ID SDsay4",
        default: "SDsay4",
        showIf: { field: "showSubscribeForm", set: true },
      }),
      successMessage: f.text({
        help: "Success message to display after subscribing",
        default: "Thanks! You're signed up for our weekly newsletter.",
      }),
      analyticsTag: f.text({
        help: "Analytics tag to use for the newsletter",
        default: "swooshy_header",
        group: "Advanced",
      }),
      klaviyoBrandCampaign: f.text({
        help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
        group: "Advanced",
      }),
      enableUrbanLegend: f.boolean({
        label: "Enable Urban Legend",
        help: "Enable Urban Legend conversion tracking",
        default: false,
        group: "Advanced",
      }),
    },
  }),
  component(deferred(() => import("../blocks/layout/symbol-skeleton/SymbolSkeleton")), {
    name: "SymbolSkeleton",
    label: "Symbol Skeleton",
    mode: "static",
    group: "Layout",
    props: {
      height: f.object(
        {
          mobile: f.text({ label: "Mobile" }),
          tablet: f.text({ label: "Tablet" }),
          desktop: f.text({ label: "Desktop" }),
        },
        {
          label: "Height",
          help: "Heights for different breakpoints (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
        },
      ),
      width: f.object(
        {
          mobile: f.text({ label: "Mobile" }),
          tablet: f.text({ label: "Tablet" }),
          desktop: f.text({ label: "Desktop" }),
        },
        {
          label: "Width",
          help: "Widths for different breakpoints (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed width.",
        },
      ),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/charts/table/Table")), {
    name: "Table",
    mode: "static",
    group: "Charts",
    props: {
      tableContent: f.json({ required: true }),
      maxRows: f.number({ label: "Rows shown before See all", default: 10 }),
      siblings: f.pageQuery("siblings"),
    },
  }),
  component(deferred(() => import("../blocks/text/trust-module/TrustModule")), {
    name: "TrustModule",
    label: "Trust Module",
    mode: "static",
    group: "Layout",
    props: {
      heading: f.text({ label: "Heading", required: true, default: "Why you can trust USAFacts" }),
      description: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Description",
        help: "Optional text shown under the heading",
      }),
      mode: f.select(["Expandable (accordion)", "Link cards"], {
        label: "Card behavior",
        help: "Expandable cards open to reveal their body; link cards navigate to a URL",
        required: true,
        default: "Expandable (accordion)",
      }),
      showStripe: f.boolean({
        label: "Show pink stripe",
        help: "Display a magenta bar on the left edge of every card",
        default: false,
      }),
      allowMultipleOpen: f.boolean({
        label: "Allow multiple open",
        help: "Let more than one card be expanded at the same time",
        default: false,
        showIf: { field: "mode", equals: "Expandable (accordion)" },
      }),
      firstCardOpen: f.boolean({
        label: "First card starts open",
        default: false,
        showIf: { field: "mode", equals: "Expandable (accordion)" },
      }),
      cards: f.array(
        f.object({
          title: f.text({ label: "Header text", required: true }),
          body: f.richText({
            headings: [1, 2, 3, 4, 5, 6],
            colors: "palette",
            highlights: "highlight",
            sizes: "text",
            tables: true,
            indent: true,
            label: "Body text",
            help: "Expandable mode only: content revealed when the card is opened",
          }),
          showCta: f.boolean({
            label: "Show CTA button",
            help: "Expandable mode only: show a button inside the expanded card",
            default: false,
          }),
          ctaText: f.text({ label: "CTA button text", help: "Expandable mode only" }),
          ctaUrl: f.text({ address: true, label: "CTA button URL", help: "Expandable mode only" }),
          ctaOpenInNewWindow: f.boolean({
            label: "Open CTA in new window",
            help: "Expandable mode only",
            default: false,
          }),
          linkUrl: f.text({ address: true, label: "Card link URL", help: "Link mode only: destination when the card is clicked" }),
          linkOpenInNewWindow: f.boolean({
            label: "Open card link in new window",
            help: "Link mode only",
            default: false,
          }),
        }),
        { label: "Cards", help: "Between 1 and 3 cards", required: true },
      ),
      learnMoreText: f.text({ label: "Learn more button text", help: "Leave empty to hide the button" }),
      learnMoreUrl: f.text({ address: true, label: "Learn more button URL", showIf: { field: "learnMoreText", set: true } }),
      learnMoreStyle: f.select(["Outline", "Fill"], {
        label: "Learn more button style",
        default: "Outline",
        showIf: { field: "learnMoreText", set: true },
      }),
      learnMorePlacement: f.select(["Under cards", "Under text"], {
        label: "Learn more button placement",
        default: "Under cards",
        showIf: { field: "learnMoreText", set: true },
      }),
      learnMoreOpenInNewWindow: f.boolean({
        label: "Open learn more in new window",
        default: false,
        showIf: { field: "learnMoreText", set: true },
      }),
    },
  }),
  component(placeholder("Trust Module (Article)", []), {
    name: "TrustModuleArticle",
    label: "Trust Module (Article)",
    mode: "static",
    group: "Custom components",
    props: {
      heading: f.text({ label: "Heading", default: "Why you can trust USAFacts" }),
      description: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        label: "Description",
        help: "Optional text shown under the heading",
      }),
      mode: f.select(["Expandable (accordion)", "Link cards"], {
        label: "Card behavior",
        help: "Expandable cards open to reveal their body; link cards navigate to a URL",
        default: "Expandable (accordion)",
      }),
      showStripe: f.boolean({
        label: "Show pink stripe",
        help: "Display a magenta bar on the left edge of every card",
        default: false,
      }),
      allowMultipleOpen: f.boolean({
        label: "Allow multiple open",
        help: "Let more than one card be expanded at the same time",
        default: false,
        showIf: { field: "mode", equals: "Expandable (accordion)" },
      }),
      firstCardOpen: f.boolean({
        label: "First card starts open",
        default: false,
        showIf: { field: "mode", equals: "Expandable (accordion)" },
      }),
      cards: f.array(
        f.object({
          title: f.text({ label: "Header text" }),
          body: f.richText({
            headings: [1, 2, 3, 4, 5, 6],
            colors: "palette",
            highlights: "highlight",
            sizes: "text",
            tables: true,
            indent: true,
            label: "Body text",
            help: "Expandable mode only: content revealed when the card is opened",
          }),
          showCta: f.boolean({
            label: "Show CTA button",
            help: "Expandable mode only: show a button inside the expanded card",
            default: false,
          }),
          ctaText: f.text({ label: "CTA button text", help: "Expandable mode only" }),
          ctaUrl: f.text({ address: true, label: "CTA button URL", help: "Expandable mode only" }),
          ctaOpenInNewWindow: f.boolean({
            label: "Open CTA in new window",
            help: "Expandable mode only",
            default: false,
          }),
          linkUrl: f.text({ address: true, label: "Card link URL", help: "Link mode only: destination when the card is clicked" }),
          linkOpenInNewWindow: f.boolean({
            label: "Open card link in new window",
            help: "Link mode only",
            default: false,
          }),
        }),
        { label: "Cards", help: "Between 1 and 3 cards" },
      ),
      learnMoreText: f.text({ label: "Learn more button text", help: "Leave empty to hide the button" }),
      learnMoreUrl: f.text({ address: true, label: "Learn more button URL", showIf: { field: "learnMoreText", set: true } }),
      learnMoreStyle: f.select(["Outline", "Fill"], {
        label: "Learn more button style",
        default: "Outline",
        showIf: { field: "learnMoreText", set: true },
      }),
      learnMorePlacement: f.select(["Under cards", "Under text"], {
        label: "Learn more button placement",
        default: "Under cards",
        showIf: { field: "learnMoreText", set: true },
      }),
      learnMoreOpenInNewWindow: f.boolean({
        label: "Open learn more in new window",
        default: false,
        showIf: { field: "learnMoreText", set: true },
      }),
    },
  }),
  component(deferred(() => import("../blocks/text/updated-date/UpdatedDate")), {
    name: "UpdatedDate",
    label: "Updated Date",
    mode: "static",
    group: "Content",
    props: {
      showIcon: f.boolean({ default: false }),
    },
  }),
  component(placeholder("Video", ["children"]), {
    name: "Video",
    mode: "static",
    group: "Builder",
    props: {
      video: f.file({ accept: "image/*,video/*" }),
      posterImage: f.image({ help: "Image to show before the video plays" }),
      autoPlay: f.boolean({ default: true }),
      controls: f.boolean({ default: false }),
      muted: f.boolean({ default: true }),
      loop: f.boolean({ default: true }),
      playsInline: f.boolean({ default: true }),
      fit: f.select(["contain", "cover", "fill", "auto"], { default: "cover" }),
      preload: f.select(["auto", "metadata", "none"], { default: "metadata" }),
      fitContent: f.boolean({
        help: "When child blocks are provided, fit to them instead of using the aspect ratio",
        default: true,
        group: "Advanced",
      }),
      position: f.select(["center", "top", "left", "right", "bottom", "top left", "top right", "bottom left", "bottom right"], { default: "center" }),
      height: f.number({ group: "Advanced" }),
      width: f.number({ group: "Advanced" }),
      aspectRatio: f.number({ default: 0.7004048582995948, group: "Advanced" }),
      lazyLoad: f.boolean({
        help: "Load this video \"lazily\" - as in only when a user scrolls near the video. Recommended for optmized performance and bandwidth consumption",
        default: true,
        group: "Advanced",
      }),
    },
    slots: { children: {} },
  }),
  component(islands.VideoBanner, {
    name: "VideoBanner",
    label: "Video Banner",
    mode: "interactive",
    group: "Layout",
    props: {
      videoUrl: f.text({ label: "Video URL", help: "YouTube or Vimeo URL for the banner video", required: true }),
      videoThumbnail: f.image({ label: "Video Thumbnail", help: "Thumbnail shown before the video plays" }),
      videoTitle: f.text({
        label: "Video title",
        help: "Names the video for screen readers. Leave it empty to use the banner's title.",
      }),
      videoDuration: f.text({ label: "Video length", help: "As 9:33." }),
      title: f.text({ help: "Main banner headline", required: true }),
      description: f.multiline(),
      currentPage: f.text({ help: "Optional. Current page label shown as the last breadcrumb item" }),
      currentPageUrl: f.text({ address: true, help: "Link for the current page breadcrumb item (optional)" }),
      breadcrumbPages: f.array(f.object({ title: f.text({ required: true }), url: f.text({ required: true }) }), {
        help: "Parent pages shown in the breadcrumb",
      }),
      episodeNumber: f.text({ help: "Shown as an \"Episode N\" tag to the right of the breadcrumb" }),
      byline: f.array(
        f.object({ avatar: f.image({ help: "Circular avatar image" }), text: f.text({ required: true }) }),
        { help: "Up to two byline items (avatar + text). Extra items are ignored." },
      ),
      jumpLinkText: f.text({ help: "Text for the jump link button", default: "Jump to class materials" }),
      jumpLinkAnchorId: f.text({
        help: "Id of the on-page section to scroll to (e.g. \"class-materials\"). The jump link only shows when set.",
      }),
    },
  }),
  component(deferred(() => import("../blocks/media/video-player-cta/VideoPlayerCTA")), {
    name: "VideoPlayerCTA",
    label: "Video Player CTA",
    mode: "static",
    group: "Custom components",
    props: {
      buttonText: f.text({ help: "Text to display on the button", required: true, default: "Watch video overview" }),
      image: f.image({ help: "Image to display on the button", required: true }),
      title: f.text({ help: "title used for analytics" }),
    },
  }),
  component(islands.VideoPlayerModal, {
    name: "VideoPlayerModal",
    label: "Video Player Modal",
    mode: "interactive",
    group: "Custom components",
    props: {
      youtubeId: f.text({
        label: "YouTube ID or URL",
        help: "Accepts a video ID (dQw4w9WgXcQ) or a full YouTube URL (https://www.youtube.com/watch?v=dQw4w9WgXcQ)",
        required: true,
      }),
      heading: f.text(),
      subheading: f.multiline(),
      isLightboxHidden: f.boolean({
        label: "Hide Lightbox",
        help: "When enabled, videos play inline instead of in a lightbox modal",
      }),
      shouldAutoplay: f.boolean({
        label: "Autoplay Video",
        help: "When enabled, the video starts playing as soon as the modal opens, instead of waiting for a second click on the thumbnail.",
      }),
      isMuted: f.boolean({
        label: "Start Muted",
        help: "When enabled, the video starts with its audio muted. Viewers can unmute using the player controls.",
      }),
    },
    slots: { children: {} },
  }),
  component(islands.VideoSeries, {
    name: "VideoSeries",
    label: "Video Series",
    mode: "interactive",
    group: "Layout",
    props: {
      headline: f.text({ label: "Headline", help: "Optional. Leave blank to hide the headline." }),
      authorName: f.text({
        label: "Author name",
        help: "Optional. Shown below the headline next to the avatar. Leave blank to hide the author row.",
      }),
      authorAvatar: f.image({ label: "Author avatar", help: "Optional. Recommended size: 72x72px." }),
      layout: f.select(["carousel", "grid"], { label: "Layout", default: "carousel" }),
      arrowsAtTop: f.boolean({
        label: "Show arrows at top",
        help: "Only applies to the carousel layout. Shows the carousel arrows at the top, aligned with the headline, instead of below the videos.",
        default: false,
        showIf: { field: "layout", equals: "carousel" },
      }),
      background: f.select(["white", "gray"], { default: "white" }),
      metadataType: f.select(["episode", "releaseDate"], {
        label: "Show on each card",
        help: "Choose one label style for the whole series — episode number or release date, not both. Coming-soon placeholder cards ignore this and always show whichever of episode number / release date is filled in.",
        default: "episode",
      }),
      videos: f.array(
        f.object({
          title: f.text({ label: "Title", required: true }),
          comingSoon: f.boolean({
            label: "Coming soon placeholder",
            help: "Shows a non-clickable placeholder card with a “coming soon” banner instead of a published video.",
            default: false,
          }),
          url: f.text({ address: true,
            label: "Destination URL",
            help: "Required for published videos. Hidden for coming-soon placeholders.",
            showIf: { field: "comingSoon", set: false },
          }),
          duration: f.text({
            label: "Duration",
            help: "Shown in the bottom-right of the thumbnail (for example: 9:33).",
            showIf: { field: "comingSoon", set: false },
          }),
          image: f.image({ label: "Thumbnail image", help: "Upload a thumbnail, or use the YouTube field below." }),
          youtube: f.text({
            label: "YouTube ID or URL",
            help: "Used only to populate the thumbnail image when no image is uploaded. The card still links to the Destination URL, not YouTube.",
            showIf: { field: "comingSoon", set: false },
          }),
          episodeNumber: f.number({
            label: "Episode number",
            help: "Shown on published cards when “Show on each card” is set to “Episode number”, and on coming-soon cards whenever it is filled in.",
          }),
          releaseDate: f.datetime({
            label: "Release date",
            help: "Shown on published cards when “Show on each card” is set to “Release date”, and on coming-soon cards whenever it is filled in.",
            showIf: { field: "comingSoon", set: false },
          }),
          comingSoonBannerText: f.text({
            label: "Banner text",
            help: "Shown in the top-left corner of the placeholder thumbnail. Defaults to “COMING SOON” if left blank.",
            default: "COMING SOON",
            showIf: { field: "comingSoon", set: true },
          }),
          comingSoonReleaseDate: f.text({
            label: "Release date (text)",
            help: "Optional free text, e.g. “Coming Oct 11th” -- this is not a date picker.",
            showIf: { field: "comingSoon", set: true },
          }),
        }),
        { label: "Videos", help: "Add between 2 and 20 videos.", required: true },
      ),
      seeAllUrl: f.text({ address: true, label: "See all button url", help: "Optional. Leave blank to hide the button." }),
      seeAllText: f.text({ label: "See all button text", default: "See all videos" }),
      bottomPadding: f.boolean({ label: "Bottom padding?", help: "Adds space below the video series.", default: true }),
    },
  }),
  component(islands.VideoSeriesArticle, {
    name: "VideoSeriesArticle",
    label: "Video Series (Article)",
    mode: "interactive",
    group: "Custom components",
    props: {
      headline: f.text({ label: "Headline", help: "Optional. Leave blank to hide the headline." }),
      authorName: f.text({
        label: "Author name",
        help: "Optional. Shown below the headline next to the avatar. Leave blank to hide the author row.",
      }),
      authorAvatar: f.image({ label: "Author avatar", help: "Optional. Recommended size: 72x72px." }),
      layout: f.select(["carousel", "grid"], { label: "Layout", default: "carousel" }),
      arrowsAtTop: f.boolean({
        label: "Show arrows at top",
        help: "Only applies to the carousel layout. Shows the carousel arrows at the top, aligned with the headline, instead of below the videos.",
        default: false,
        showIf: { field: "layout", equals: "carousel" },
      }),
      background: f.select(["white", "gray"], { default: "white" }),
      metadataType: f.select(["episode", "releaseDate"], {
        label: "Show on each card",
        help: "Choose one label style for the whole series — episode number or release date, not both. Coming-soon placeholder cards ignore this and always show whichever of episode number / release date is filled in.",
        default: "episode",
      }),
      videos: f.array(
        f.object({
          title: f.text({ label: "Title", required: true }),
          comingSoon: f.boolean({
            label: "Coming soon placeholder",
            help: "Shows a non-clickable placeholder card with a “coming soon” banner instead of a published video.",
            default: false,
          }),
          url: f.text({ address: true,
            label: "Destination URL",
            help: "Required for published videos. Hidden for coming-soon placeholders.",
            showIf: { field: "comingSoon", set: false },
          }),
          duration: f.text({
            label: "Duration",
            help: "Shown in the bottom-right of the thumbnail (for example: 9:33).",
            showIf: { field: "comingSoon", set: false },
          }),
          image: f.image({ label: "Thumbnail image", help: "Upload a thumbnail, or use the YouTube field below." }),
          youtube: f.text({
            label: "YouTube ID or URL",
            help: "Used only to populate the thumbnail image when no image is uploaded. The card still links to the Destination URL, not YouTube.",
            showIf: { field: "comingSoon", set: false },
          }),
          episodeNumber: f.number({
            label: "Episode number",
            help: "Shown on published cards when “Show on each card” is set to “Episode number”, and on coming-soon cards whenever it is filled in.",
          }),
          releaseDate: f.datetime({
            label: "Release date",
            help: "Shown on published cards when “Show on each card” is set to “Release date”, and on coming-soon cards whenever it is filled in.",
            showIf: { field: "comingSoon", set: false },
          }),
          comingSoonBannerText: f.text({
            label: "Banner text",
            help: "Shown in the top-left corner of the placeholder thumbnail. Defaults to “COMING SOON” if left blank.",
            default: "COMING SOON",
            showIf: { field: "comingSoon", set: true },
          }),
          comingSoonReleaseDate: f.text({
            label: "Release date (text)",
            help: "Optional free text, e.g. “Coming Oct 11th” -- this is not a date picker.",
            showIf: { field: "comingSoon", set: true },
          }),
        }),
        { label: "Videos", help: "Add between 2 and 20 videos.", required: true },
      ),
      seeAllUrl: f.text({ address: true, label: "See all button url", help: "Optional. Leave blank to hide the button." }),
      seeAllText: f.text({ label: "See all button text", default: "See all videos" }),
    },
  }),
  component(deferred(() => import("../blocks/layout/wavey-container/WaveyContainer")), {
    name: "WaveyContainer",
    label: "Wavey Container",
    mode: "static",
    group: "Layout",
    props: {
      // LEGACY-2: the section's background and its wave.
      color: f.select(["Grey", "Yellow"], { label: "Color", default: "Grey" }),
    },
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/cards/chart-card/ChartCard")), {
    name: "ChartCard",
    mode: "static",
    group: "Not registered",
    props: {
      chartExplanationTriggerText: f.text(),
      headingLevel: f.text(),
      shouldHideAiDisclaimer: f.boolean(),
      sources: f.json(),
      subtitle: f.text(),
      title: f.text(),
    },
    slots: { children: {} },
  }),
  component(islands.Counter, {
    name: "Counter",
    mode: "interactive",
    group: "Not registered",
    props: {
      initialCount: f.number(),
      initialValue: f.number(),
    },
  }),
  component(deferred(() => import("../blocks/layout/horizontal-divider/Divider")), {
    name: "DividerBlock",
    mode: "static",
    group: "Not registered",
    props: {
      color: f.text(),
    },
  }),
  component(deferred(() => import("../blocks/cards/linked-tiles-section/LinkedTilesSection")), {
    name: "LinkedTilesSection",
    mode: "static",
    group: "Not registered",
    props: {},
    slots: { children: {} },
  }),
  component(deferred(() => import("../blocks/cards/wide-callout-card/WideCalloutCard")), {
    name: "Wide Callout Card",
    mode: "static",
    group: "Navigation",
    props: {
      buttonText: f.text(),
      buttonUrl: f.text({ address: true }),
      openInNewWindow: f.boolean(),
      text: f.text(),
    },
  }),
  component(deferred(() => import("../blocks/layout/missing-symbol/MissingSymbol")), {
    name: "Missing symbol",
    mode: "static",
    group: "Builder",
    props: {
      symbol: f.text(),
    },
  }),
];

export const components = [...builtInBlocks, ...imported].map(withIcon).map(withOffer);
/** The title blocks, whose values are the answer and explainer pages' fields now (GRID-6): they aren't added to a page. */
const TITLE_BLOCKS = new Set(["GeoPickerTitle", "AgencyPickerTitle", "AnyPickerTitle"]);
/** The components a page's blocks may be. */
export const componentNames = components.map((each) => each.name).filter((name) => !TITLE_BLOCKS.has(name));
