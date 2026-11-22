// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

const signUpOff = "Drawn in full, in its newsletter configuration's words when it names one. Submitting says sign-up is off in this demo and sends nothing (QUIET-3), so the success message, the Klaviyo list, the analytics tag and the campaign aren't used.";

export const states: Readonly<Record<string, ComponentState>> = {
  GeoPickerTitle: { state: "simplified", note: "The location picker is a list that opens in place, with no script; the live site's search in it is left out. The banner's icon is one color: the live site keeps its black lines too." },
  BigNumberGroup: { state: "simplified", note: "Its sources open in place rather than in a dialog." },
  Table: { state: "simplified", note: "Sorting by a column is left out. Its sources open in place rather than in a dialog. A row links to its place's page only when that page is in the question's first 500 places (the siblings query's limit)." },
  Group: { state: "simplified", note: "The analytics tag it adds to link clicks isn't sent (QUIET-2)." },
  ABTestWrapper: { state: "inert", note: "The control is drawn and the variant isn't: no A/B test service is called (QUIET-3). The editor shows the variant under a note." },
  PCMEntry: { state: "inert", note: "Drawn with its question, which can't be changed or sent: the AI chat isn't called (QUIET-3). The live site hides it behind a feature flag." },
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
    note: "The thumbnail, then the host's own player (YouTube's no-cookie player, or Vimeo's with do-not-track) once the reader presses play, in a lightbox or in place (QUIET-1, QUIET-3). Left out: annotations, chapters, the playlist, sharing, tracking, autoplay and a muted start, the duration, and a configured video's phone version (its desktop video plays). With no thumbnail it shows its title on a dark frame: the host's own thumbnail would be a request to the host before play.",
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
};
