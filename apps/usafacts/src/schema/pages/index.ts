import { answerPage } from "./answer-page";
import { articlePage } from "./article-page";
import { basicPage } from "./basic-page";
import { explanserPage } from "./explanser-page";
import { guidePage } from "./guide-page";
import { snapshotGuidePage } from "./snapshot-guide-page";
import { tagIndexPage } from "./tag-index-page";
import { search } from "./search";
import { topicListing } from "./topic-listing";

/** The page types editors make entries of. */
export const pages = [answerPage, articlePage, basicPage, explanserPage, guidePage, snapshotGuidePage, tagIndexPage];

// ROUTE-3: the pages the live site builds in its app, with nothing in them to edit, are code (ROUTE-1): no entry, no type.
export const codePages = [search, topicListing];
