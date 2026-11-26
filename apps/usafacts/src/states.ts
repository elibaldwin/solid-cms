// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

const signUpOff = "Drawn in full, in its newsletter configuration's words when it names one. Submitting says sign-up is off in this demo and sends nothing (QUIET-3), so the success message, the Klaviyo list, the analytics tag and the campaign aren't used.";
const contactOff = "Drawn in full. The name, email and message must be filled, and submitting then says the form is off in this demo and sends nothing (QUIET-3), so the destination email, the confirmation message and the form's name aren't used. The live site's magenta background isn't one of the choices here.";

export const states: Readonly<Record<string, ComponentState>> = {
  GeoPickerTitle: { state: "simplified", note: "The location picker opens in a sheet from the right, with no script; the live site's search in it is left out." },
  BigNumberGroup: { state: "simplified", note: "Its sources open in place rather than in a dialog." },
  Table: { state: "simplified", note: "Sorting by a column is left out. Its sources open in place rather than in a dialog." },
  Group: { state: "simplified", note: "The analytics tag it adds to link clicks isn't sent (QUIET-2)." },
  ABTestWrapper: { state: "inert", note: "The control is drawn and the variant isn't: no A/B test service is called (QUIET-3). The editor shows the variant under a note." },
  PCMEntry: { state: "inert", note: "Drawn with its question, which can't be changed or sent: the AI chat isn't called (QUIET-3). The live site draws it on one branch of a running test (PostHog's PCM-Entry-Chart flag false); the recordings can't show either branch." },
  "Chart wrapper": {
    state: "simplified",
    note: "The chart's text and the sources open in place instead of in a dialog; the downloads are links under the chart. Left out: the AI disclaimer, sharing, the chat entry (QUIET-3), and the sources from a CSV file (sourcesCSV), which aren't read.",
  },
  FlourishLive: {
    state: "simplified",
    note: "Drawn with Flourish's Live API when the key is set, starting as it nears the screen whatever lazyLoad says; without the key, or when Flourish fails, the wrapper's image, else a table of the data (CHART-3). A remote chart's JSON is read on the server and kept (CHART-8). No analytics events.",
  },
  RawHtml: {
    state: "simplified",
    note: "Stored markup runs scripts and frames only from the hosts on the list (src/hosts.ts): Datawrapper. Inline scripts and event handlers never run; a frame from another host is a link to it; images come from the image hosts (QUIET-2).",
  },
  InlineNewsletter: { state: "inert", note: signUpOff },
  InlineNewsletterCollapsed: { state: "inert", note: `${signUpOff} The sheet opens from the right, or from the bottom on a phone.` },
  InlineNewsletterHighlight: { state: "inert", note: `${signUpOff} The swoosh drawn behind it on wide screens is left out.` },
  BasicInlineNewsletter: { state: "inert", note: `${signUpOff} With no description set, it shows none, where the live site shows placeholder Latin.` },
  ArticleNewsletterAsk: { state: "inert", note: signUpOff },
  BasicPageNewsletterAsk: { state: "inert", note: `${signUpOff} The tall variant is drawn as the highlight, without its swoosh.` },
  AnalyticsVideo: {
    state: "simplified",
    note: "The thumbnail, then the host's own player (YouTube's no-cookie player, or Vimeo's with do-not-track) once the reader presses play, in a lightbox or in place (QUIET-1, QUIET-3). Left out: annotations, chapters, the playlist, sharing, tracking, autoplay and a muted start, the duration, and a configured video's phone version (its desktop video plays). With no thumbnail of its own it shows YouTube's, or its title on a dark frame for another host.",
  },
  RelatedPages: {
    state: "simplified",
    note: "A query in the page's statement (REL-1): pages of the chosen types in this page's category, then in its secondary category, newest first, without this page, answer pages for other places, glossary articles and hub pages. The live site ranks them by meaning with a search service. Left out: the search bar (QUIET-3) and the date or refresh cadence under each title.",
  },
  AgencyPickerTitle: { state: "simplified", note: "The title, in its banner when it has one, its agency a list of the agencies the question is answered for, from the page type's pickerOptions query, that opens in place with no script (PICK-2). The live site's search in the list is left out." },
  AnyPickerTitle: { state: "simplified", note: "The title, in its banner when it has one, what it is about a list of the other explainers of its question, grouped by type, from the page type's pickerOptions query; it opens in place with no script (PICK-2). The live site's search in the list is left out." },
  GeoPickerCard: { state: "simplified", note: "Its button opens the list of places in place, with no script, instead of a dialog; the live site's search in the list is left out. The prompt it stored (legacy.promptText) isn't read: the card says which kinds of place there are, as on the live site." },
  UpdatedDate: { state: "simplified", note: "The page's own update date, else its newest dataset's. The live site falls back to when the page was last saved, which a page view isn't given here." },
  Quiz: { state: "inert", note: "Answering says whether the answer is right, from the stored answer, and sends nothing (QUIET-3). Left out: the chart of how others answered (it asks the live site's analytics service), the line pointing to it, the TikTok video and link, and the analytics event." },
  BasicCard: { state: "simplified", note: "Every type the content uses is drawn. The prompt card's copy button is left out: it would be the only script on its page. The NumberLarge button and the large card's white background aren't props here, so they aren't drawn." },
  Button: { state: "simplified", note: "Every look the content uses is drawn. Icons are drawn for the names the content uses (external, download) and a few more; another name shows no icon. A download from another site opens it, as browsers do: the live site's download proxy isn't built. Clicks aren't tracked (QUIET-2)." },
  "Answer Card": { state: "simplified", note: "Read through its reference (REL-3). A large card shows the image of its chart; the live chart is left out." },
  Datawrapper: {
    state: "simplified",
    note: "Framed from Datawrapper's host by the chart's id, read out of the stored embed code, which itself never runs (CHART-5). The frame starts as it nears the screen and takes the height the chart sends. Without script, or when the chart doesn't answer in 15 seconds, the image the code names shows instead. No analytics events. Datawrapper's frame also asks static.dwcdn.net for its fonts and pt.dwcdn.net for a stylesheet named for the chart, which the page can't stop.",
  },
  Flourish: {
    state: "simplified",
    note: "Drawn through Flourish's public embed by its id, with no key, where the live site uses the Live API (CHART-6). It starts as it nears the screen, in the box its heights declare, and takes the height the chart sends when it sends one. Without script, the wrapper's image, else a line saying the chart isn't available. No analytics events.",
  },
  "Flourish Embed": {
    state: "simplified",
    note: "A visualisation or a story framed from Flourish's public embed by its id (CHART-6); the live site asks Flourish's oEmbed service for the frame first. No analytics events.",
  },
  HighlightQuote: { state: "simplified", note: "The logo drawn behind the quote is left out. On a wide article it stays in the body column, where the live site reaches to the page's edge." },
  IconTitle: { state: "simplified", note: "A library icon is drawn only for the trending line, the one the content uses: the live site's icon library isn't ported." },
  LinkedGuideTile: {
    state: "simplified",
    note: "Read through its reference (REL-3). The import kept each tile's guide as a path in text; the field is now a reference, which a path becomes when the import is loaded again. Until then the tile draws nothing, as the live site does when it can't read the guide.",
  },
  AnchorScrollButton: { state: "simplified", note: "A link to the section's anchor, so no script. A floating one stays at the bottom of the screen; hiding it while the section is in view is left out." },
  JumpToButton: {
    state: "simplified",
    note: "Lists every h2 in the article's text, and every h3 when asked, once the page has loaded: the mark the live site chooses headings by wasn't imported. The analytics event isn't sent.",
  },
  "Missing symbol": { state: "inert", note: "A Builder symbol the export didn't have: there is nothing to draw. The editor says so." },
  VideoSeriesArticle: {
    state: "simplified",
    note: "Video Series in an article's column, without the page grid, as live's: the same cards, carousel and grid.",
  },
  LayoutGrid: { state: "simplified", note: "The live site's layout grid (HOME-3). Show Grid Overlay draws the columns in the editor only, never on a public page." },
  GridItem: { state: "simplified", note: "Its columns and rows per width, as stored. Its element is a div or a section, the two the content uses; article, aside and hr are drawn as a div." },
  ArrowCarousel: { state: "simplified", note: "An island (COMP-2): the slides are a row that scrolls and snaps, and the arrows step a page at a time from md up. Its impression analytics aren't sent (QUIET-2)." },
  Carousel: { state: "simplified", note: "An island (COMP-2): the slides are a row that scrolls and snaps, centred on the grid's middle columns, with the arrows over each side from lg up." },
  DotCarousel: { state: "simplified", note: "An island (COMP-2): one slide at a time, with arrows and a dot per slide from lg up, swiped on a phone. The live site's special spacing for chart wrappers is left out." },
  AutoplayCarousel: { state: "simplified", note: "An island (COMP-2): the slides slide rather than fade. It stops while the reader points at it or is in it, and doesn't move by itself for a reader who asked for less motion." },
  PhotoBanner: { state: "simplified", note: "The HTML snippet a banner can carry (code: an embedded form, on one page) isn't run: stored code runs only from the hosts the site allows (QUIET-2). The site's logo over the title is a drawn mark, not the live site's artwork. Clicks aren't tracked." },
  WaveyContainer: { state: "simplified", note: "The wave is drawn here, not the live site's artwork." },
  LogoContainer: { state: "simplified", note: "The ribbon behind its blocks is drawn here, not the live site's artwork, and doesn't move with the window's width as the live one does." },
  SectionIntro: { state: "simplified", note: "Its three backgrounds are drawn here as edges of bars on magenta, not the live site's artwork. Automatic picks one from the title, where the live site uses the page's address." },
  AnimatedHeadlineRotation: {
    state: "simplified",
    note: "An island (COMP-2). The groups come in their stored order, where the live site shuffles them, and a headline fades in rather than springing. The brand line's Explore opens the header's search dialog (SEARCH-3). No analytics.",
  },
  FancyCard: { state: "simplified", note: "The chat (PCM) variant's link to the AI chat isn't made: a card without an address of its own isn't a link (QUIET-3). Its analytics event isn't sent." },
  SpotlightArticle: {
    state: "simplified",
    note: "Read through its reference (REL-3). The chart is a picture: the block's chart image, else the one a Datawrapper chart's stored code names. A Flourish chart (by id or embed) isn't drawn until Flourish by id is (CHART-6): its card shows the caption on grey. The page is an article, so there is no place in its title to draw.",
  },
  MediaMentionCard: { state: "simplified", note: "The old {{text}} marker for highlights isn't read: the import keeps highlights as marks. Clicks aren't tracked." },
  AnswerCarousel: { state: "simplified", note: "An island (COMP-2), read through its references (REL-3). A fact fades in place; the live site's sliding, and its repeating of short lists to fill the band, are left out. No impression analytics." },
  VideoSeries: {
    state: "simplified",
    note: "An island when it is a carousel (COMP-2). A card with only a YouTube address shows YouTube's thumbnail. The editor's warnings about the number of videos are left out.",
  },
  FeaturedVideo: { state: "simplified", note: "Without a thumbnail of its own, YouTube's. The duration is the block's own: reading it from YouTube would ask the player's host before play." },
  VideoPlayerModal: {
    state: "simplified",
    note: "An island (COMP-2): YouTube's no-cookie player opens in a dialog only when its button is pressed (QUIET-1, QUIET-3). It plays in the dialog whatever Hide Lightbox says; autoplay, a muted start, the ?playing address and tracking are left out.",
  },
  VideoPlayerCTA: { state: "simplified", note: "Opens its Video Player Modal's video, and works only inside one. Its analytics title isn't sent." },
  Breadcrumb: { state: "simplified", note: "The trail as links, in its order. The list for search engines (JSON-LD) and click tracking are left out." },
  Featurette: { state: "simplified", note: "Drawn in its theme color's palette tokens. A theme named by an alias (the guide pages' and Purple (New)) has no property of its own on the page, so it is drawn magenta." },
  RelatedPagesByCategory: {
    state: "simplified",
    note: "A query in the page's statement (REL-2): pages of the chosen types in the category or as their secondary category, newest first; a content format filters only the type it belongs to; an answer page for one place isn't listed. The category's topics are buttons that narrow the list to the pages tagged with one, among those the query returned, with no script, and a topic none of them has isn't offered. The live site finds them with a search service. Left out: Load more, the More topics menu (every topic is a button), and other categories (otherCategories), which no page uses.",
  },
  RelatedPagesBrandArticles: {
    state: "simplified",
    note: "A query in the page's statement (REL-2): brand content for the audiences and categories, newest first, with the featured page first. See all opens a sheet of all of them as a popover, with no script. Left out: the sheet's sections by category, its Load more, and the description fitted to the card's height (it is clamped to four lines).",
  },
  ManualRelatedCards: {
    state: "simplified",
    note: "Each card's address is looked up among the pages in the page's statement (REL-2), with or without the site's origin or a closing slash; an address no page has is left out. The rewriting of an answer's address for another place (locationType, location) isn't drawn: the addresses are used as written.",
  },
  RecentArticles: { state: "simplified", note: "A query in the page's statement (REL-2): the newest articles in the categories, by when they were last updated, as rows. No page uses it." },
  RecentlyAskedQuestions: { state: "simplified", note: "A query in the page's statement (REL-2): questions in the categories, newest first, as their default answer pages. Left out: the preview of each answer's first text, its reading time, and Load more. No page uses it." },
  "Interactive Inflation Calculator": {
    state: "simplified",
    note: "Works with no script (QUIET-4): a form the page answers, its months and item read from the address by queries on the imported price tables. One item is compared at a time, where the live site compares several. Left out: the Flourish charts of the value over time and of the items.",
  },
  CustomGuideTile: { state: "simplified", note: "Drawn as the live site draws it, with the older tile. A theme color is drawn as its palette scale. Its article count isn't shown, as on the live site." },
  ContentModal: {
    state: "simplified",
    note: "An island (COMP-2), though its button opens and closes the sheet, a modal dialog, with no script, as does any button that names its modal id (Peakaboo collapse's Show more). The script only hides a sticky button while the section it names, or the footer, is in view. Left out: marking the jump link of the section in view for screen readers, the fade at the sheet's foot, and starting the sheet's embeds only when it opens. The editor draws the sheet's blocks under its button, to be edited.",
  },
  PeakabooCollapse: {
    state: "simplified",
    note: "No script. The fade goes once the end of the text is in view only where the browser can drive it by scrolling (Chrome and Safari); elsewhere it stays. With no modal id it scrolls on a phone too, where the live site cuts the text off.",
  },
  VideoBanner: {
    state: "simplified",
    note: "An island for its video: the thumbnail, then the host's player in place once the reader presses play (QUIET-1, QUIET-3). The jump link is a link to the section's anchor. Left out: the video's duration (reading it would ask the host before play), the wider frame on a phone, and the analytics events.",
  },
  ScrollyTelling: {
    state: "simplified",
    note: "An island (COMP-2). Each step's chart is a Flourish visualisation through its public embed (CHART-6), where the live site uses the Live API's story player and the key. A chart loads as its step comes near and is kept, so going back doesn't reload it. Without script the steps show, and the chart says it isn't available. Left out: the step announcements for screen readers, and the analytics events. The editor draws every step, as the page does.",
  },
  SourcesOnFooter: { state: "simplified", note: "The first two agencies show, and See all opens the rest in place, with no script. An agency's address isn't one of its props here, so its name isn't a link." },
  SymbolSkeleton: { state: "simplified", note: "Its blocks are drawn. The grey box the live site shows while a symbol loads isn't: the symbol is in the page's HTML already, so its height and width aren't used." },
  SwooshyHeader: {
    state: "inert",
    note: `${signUpOff} Left out: the newsletter cards to choose between (NewsLetterCards), which no page uses, the thanks the header shows once signed up, and the swoosh drawn behind it from md up.`,
  },
  ContactForm: { state: "inert", note: contactOff },
  ContactFormArticle: { state: "inert", note: `${contactOff} No page uses it.` },
  Archive: { state: "simplified", note: "With its arrow, the title folds the cards away and opens them again, with no script. The live site's arrows that step through the cards are left out: the row scrolls and snaps. Clicks aren't tracked (QUIET-2)." },
  HowWeCanHelp: {
    state: "simplified",
    note: "The search card opens the site's search dialog (SEARCH-3); its examples take turns, fading, with no script. With more than one group, which no page has, the groups are options chosen with no script, and the band takes the chosen group's color. A basic card's number, number color and arrow alignment aren't drawn: no card sets them.",
  },
  TrustModule: { state: "simplified", note: "The cards are disclosure elements, so no script: with one open at a time, opening one closes the others. They open without the live site's sliding." },
  StickyButton: { state: "simplified", note: "A link to its page or to its section's anchor, so no script, held at the bottom of the screen. The live site's hiding it once the section or the footer shows is left out." },
  BrandRefreshWrapper: { state: "inert", note: "A wrapper the live site used while it changed design, which it no longer registers. Its blocks show unless they were marked for the old design alone." },
  ButtonCard: { state: "simplified", note: "Every look the content uses is drawn, through Button's looks; a color made for a grey or dark surface is drawn as Default on a white card, as on the live site. Clicks and downloads aren't tracked (QUIET-2)." },
  FeaturedVisualization: { state: "simplified", note: "The image of the visualization, as a link named for it. The live chart the live site can show in its place isn't a prop here, so it isn't drawn; the impression event isn't sent (QUIET-2)." },
  InteractiveChartWrapper: {
    state: "simplified",
    note: "An island: its Flourish charts by id through Flourish's public embed (CHART-6), the first one, or each in turn with Back, Next and their words. A picker's title names the default place (the US) and offers no list: the places come from the second chart's data at Flourish, which the public embed doesn't give. Left out: the picker's tooltip, the download menu, sharing, the video annotations and the analytics events.",
  },
  ChartCard: { state: "inert", note: "The live site no longer registers it, so it draws only the blocks inside it (an image in the content); its title, subtitle and sources never show. The last load dropped those blocks, as the schema had no slot for them: they come back when the import is loaded again." },
  LinkedTilesSection: { state: "inert", note: "The live site no longer registers it, so it draws only the tiles inside it. The last load dropped those tiles, as the schema had no slot for them: they come back when the import is loaded again." },
  LinkedTile: { state: "simplified", note: "Clicks aren't tracked (QUIET-2)." },
  GeoRelevantRelatedContent: {
    state: "simplified",
    note: "Drawn for a reader with no known location (QUIET-3): the place is the US and the cards link to their addresses as written. The topics switch with no script; each card's page is read in the page's statement (REL-2), and a card whose page isn't here is left out. Left out: the list of places from the uploaded file (reading it would ask another host), the reader's location, and a card's update cadence from its page, so a card shows only the line written for it.",
  },
  ArticleListing: { state: "simplified", note: "Its subtitle is plain text, where the live site reads it as markup. Clicks aren't tracked (QUIET-2)." },
  AssetList: {
    state: "simplified",
    note: "Its files as buttons, a menu of them opening in place with no script. Left out: the button that downloads every file as one zip (it builds the zip with a script that fetches each file), the row that turns into a stack when the buttons don't fit (they wrap instead), and the analytics events.",
  },
};

/** FID-11: where a component or shell part stays short of FID-10, and why: never "it was hard". Costs are at 1280. */
export interface FidelityException {
  part: string;
  /** What kind of reason: the live value is off the design system, an inert part, a decision, or the content itself. */
  kind: "TOK-4" | "QUIET-3" | "decision" | "content";
  reason: string;
  cost: string;
}

export const fidelityExceptions: readonly FidelityException[] = [
  {
    part: "state:related-by-place",
    kind: "QUIET-3",
    reason: "GeoRelevantRelatedContent is drawn for a reader with no known location (QUIET-3, DECISIONS): its title names the US, and the list of places live opens from \"Select a location\" isn't offered, so there is nothing to open here.",
    cost: "The state's whole score on /data-we-depend-on and /signup/data-we-depend-on.",
  },
  {
    part: "CustomGuideTile",
    kind: "decision",
    reason: "GuideTileGrid's useHorizontalMobileLayout on /newsletter-signup is stored as the string \"false\" (live's registration defaults it to that string), which live reads as true and so puts the tile in a row that scrolls sideways on a phone, 90% wide. The editor's choice, false, is kept here: a plain grid (decided 2026-11-26 and passed to the owner, standing unless the owner says otherwise).",
    cost: "At 390 only: 33.3 points of layout (the tile's width, 310 against 279) on /newsletter-signup. It meets FID-10 at 1280.",
  },
  {
    part: "state:header-subscribe",
    kind: "decision",
    reason: "OWN-4: the header's subscribe description stores the retired grey #54555b on its spans; it is drawn as grey.700 (#4E4E4E), the secondary text color. The live site draws the stored value.",
    cost: "22.2 points of color in the sheet (2 of 9 items, M45).",
  },
  {
    part: "RichText",
    kind: "decision",
    reason: "OWN-4: a color the content stores from the retired palette is drawn as the current palette's: #54555b, the old grey 800, as grey.700 (#4E4E4E). The live site draws the stored value.",
    cost: "6.7 points of color (276 of 4,143 runs, M44).",
  },
  {
    part: "shell:parent-guides",
    kind: "content",
    reason: "A guide card counts the guide's Answer Cards that name a page. Two of the immigration guide's eight name pages the export doesn't have, so it reads 6 articles here and 8 there, on each guide page that lists it.",
    cost: "25 points of presence on the three guide pages.",
  },
  {
    part: "shell:sources",
    kind: "content",
    reason: "The live site lists an answer page's agencies in the order its content service returns their datasets; here they are in the page's own order, so a page with several agencies can list them in another order.",
    cost: "3.3 points of presence over the sample (7.5 on the explainers); the part meets FID-10.",
  },
];
