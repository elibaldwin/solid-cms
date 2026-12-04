import { f } from "@cms/core";
import { component } from "@cms/solid";
import { placeholder } from "./placeholder";

/** The site's components that have no view yet, by registered name: each draws as a placeholder that shows its props. */
export const placeholderBlocks = {
  AgencyPickerCard: component(placeholder("Agency Picker Card", []), {
    name: "AgencyPickerCard",
    label: "Agency Picker Card",
    mode: "static",
    group: "Navigation",
    props: {},
  }),
  "Builder:Mutation": component(placeholder("Builder:Mutation", ["children"]), {
    name: "Builder:Mutation",
    mode: "static",
    group: "Builder",
    props: {
      type: f.select(["replace", "afterEnd"], { default: "replace" }),
      selector: f.text(),
    },
    slots: { children: {} },
  }),
  "Builder:RawText": component(placeholder("Builder:RawText", []), {
    name: "Builder:RawText",
    mode: "static",
    group: "Builder",
    props: {
      text: f.multiline(),
    },
  }),
  "Builder:StateProvider": component(placeholder("Builder:StateProvider", ["children"]), {
    name: "Builder:StateProvider",
    mode: "static",
    group: "Builder",
    props: {},
    slots: { children: {} },
  }),
  CTACarousel: component(placeholder("CTA Carousel", ["children"]), {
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
  CTACarouselTile: component(placeholder("CTA Carousel Tile", []), {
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
  ChartCards: component(placeholder("Chart Cards", []), {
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
  "Core:Button": component(placeholder("Core:Button", []), {
    name: "Core:Button",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Click me!" }),
      link: f.text({ address: true }),
      openLinkInNewTab: f.boolean({ label: "Open link in new tab", default: false }),
    },
  }),
  "Core:Fragment": component(placeholder("Core:Fragment", ["children"]), {
    name: "Core:Fragment",
    mode: "static",
    group: "Builder",
    props: {},
    slots: { children: {} },
  }),
  "Core:Router": component(placeholder("Core:Router", []), {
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
  DataDisclaimer: component(placeholder("Data Disclaimer", []), {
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
  DatePicker: component(placeholder("DatePicker", []), {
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
  ExplanserCard: component(placeholder("Explanser Card", []), {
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
  "Form:Form": component(placeholder("Form:Form", ["successMessage", "errorMessage", "sendingMessage", "children"]), {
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
  "Form:Input": component(placeholder("Form:Input", []), {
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
  "Form:Label": component(placeholder("Form:Label", ["children"]), {
    name: "Form:Label",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Label" }),
      for: f.text({ help: "The name of the input this label is for", group: "Advanced" }),
    },
    slots: { children: {} },
  }),
  "Form:Select": component(placeholder("Form:Select", []), {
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
  "Form:SubmitButton": component(placeholder("Form:SubmitButton", []), {
    name: "Form:SubmitButton",
    mode: "static",
    group: "Builder",
    props: {
      text: f.text({ default: "Click me" }),
    },
  }),
  "Form:TextArea": component(placeholder("Form:TextArea", []), {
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
  GenericTileGrid: component(placeholder("Generic Tile Grid", ["children"]), {
    name: "GenericTileGrid",
    label: "Generic Tile Grid",
    mode: "static",
    group: "Layout",
    props: {
      useHorizontalMobileLayout: f.boolean({ default: false }),
    },
    slots: { children: {} },
  }),
  GeoBasedRelatedPages: component(placeholder("Geo Based Related Pages", []), {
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
  GuidePageAnswerSentence: component(placeholder("Guide Page Answer Sentence", []), {
    name: "GuidePageAnswerSentence",
    label: "Guide Page Answer Sentence",
    mode: "static",
    group: "Layout",
    props: {
      answerPage: f.ref("answer-page", { select: { title: true, path: true } }),
    },
  }),
  HowWeCanHelpArticle: component(placeholder("How We Can Help (Article)", []), {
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
  List: component(placeholder("List", []), {
    name: "List",
    mode: "static",
    group: "Layout",
    props: {
      isNumbered: f.boolean({ label: "Numbered list", default: false }),
      items: f.array(f.object({ text: f.text(), url: f.text({ label: "URL" }) })),
    },
  }),
  ModalTriggerButton: component(placeholder("Modal Trigger Button", []), {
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
  NominationsLiveTable: component(placeholder("Nominations Live Table", []), {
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
  PersonalizationContainer: component(placeholder("Dynamic Container", ["children"]), {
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
  "Raw:Img": component(placeholder("Raw:Img", []), {
    name: "Raw:Img",
    mode: "static",
    group: "Builder",
    props: {
      image: f.image(),
    },
  }),
  Slot: component(placeholder("Slot", []), {
    name: "Slot",
    mode: "static",
    group: "Builder",
    props: {
      name: f.text({ default: "children" }),
    },
  }),
  StickyTabNav: component(placeholder("Sticky Tab Navigation", []), {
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
  TrustModuleArticle: component(placeholder("Trust Module (Article)", []), {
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
  Video: component(placeholder("Video", ["children"]), {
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
};
