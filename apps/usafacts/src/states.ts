// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

const signUpOff = "Drawn in full, in its newsletter configuration's words when it names one. Submitting says sign-up is off in this demo and sends nothing (QUIET-3), so the success message, the Klaviyo list, the analytics tag and the campaign aren't used.";

export const states: Readonly<Record<string, ComponentState>> = {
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
  "Answer Card": { state: "simplified", note: "Read through its reference (REL-3). A large card shows the image of its chart; the live chart is left out." },
};
