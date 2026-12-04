/** One page of the side-by-side's fixed sample (SIDE-1), and why it is in it. */
export interface SamplePage {
  /** The page type; none for a page built into the site (ROUTE-3). */
  type?: string;
  path: string;
  note: string;
}

// Chosen on 2026-11-22 by scripts/fidelity/sample-pick.ts, whose queries say how. It grows only by the owner's word.
export const sample: readonly SamplePage[] = [
  { type: "answer-page", path: "/answers/how-much-foreign-aid-does-the-us-provide/countries/seychelles", note: "the commonest set, 4,116 pages (11%); a country" },
  { type: "answer-page", path: "/answers/how-much-does-medicaid-cost-in-the-us/state/oklahoma", note: "the 2nd commonest set (-Table), 3,776 pages (10%); a state" },
  { type: "answer-page", path: "/answers/is-the-population-growing-or-shrinking/county/bedford-county-pa", note: "the 3rd commonest set (+AnalyticsVideo, +Group, -PCMEntry, -Table), 3,244 pages (9%); a county" },
  { type: "answer-page", path: "/answers/what-percent-of-the-workforce-in-the-us-are-immigrants/country/united-states", note: "the 4th commonest set (+InlineNewsletterCollapsed, -InlineNewsletter), 3,194 pages (9%); a country" },
  { type: "answer-page", path: "/answers/how-many-people-have-a-disability/county/houston-county-al", note: "the 5th commonest set (+ABTestWrapper, +Accordion List, +InlineNewsletterCollapsed, -InlineNewsletter, -Table), 3,144 pages (9%); a county" },
  { type: "answer-page", path: "/answers/how-did-covid-19-affect-people-in-the-us/county/kendall-county-il", note: "the 6th commonest set (-DataUpdateStatus, -PCMEntry, -Table), 3,133 pages (9%); a county" },
  { type: "answer-page", path: "/answers/what-is-the-gross-domestic-product-gdp/state/massachusetts", note: "the 7th commonest set (+AnalyticsVideo, +InlineNewsletterCollapsed, -InlineNewsletter, -Table), 3,129 pages (9%); a state" },
  { type: "answer-page", path: "/answers/how-many-people-live-in-the-us/state/rhode-island", note: "the 8th commonest set (+Divider, +InlineNewsletterCollapsed, -InlineNewsletter, -PCMEntry), 3,065 pages (8%); a state" },
  { type: "answer-page", path: "/answers/what-are-the-biggest-drivers-of-inflation-in-the-past-year/country/united-states", note: "the 9th commonest set (+AnalyticsVideo, +Group, -Table), 2,967 pages (8%); a country" },
  { type: "answer-page", path: "/answers/how-many-people-live-in-subsidized-housing/county/carlton-county-mn", note: "the 10th commonest set (+AnalyticsVideo, +Group, -PCMEntry, -RelatedPages, -Table), 1,820 pages (5%); a county" },
  { type: "answer-page", path: "/answers/how-many-people-live-in-subsidized-housing/county/stark-county-il", note: "the 11th commonest set (-BigNumber, -BigNumberGroup, -Chart wrapper, -DataUpdateStatus, -FlourishLive, -InlineNewsletter, -PCMEntry, -RelatedPages, -Table), 1,221 pages (3%); a county" },
  { type: "answer-page", path: "/answers/what-is-the-unemployment-rate/metro-area/mansfield-oh", note: "the 12th commonest set (-PCMEntry), 521 pages (1%); a metro area" },
  { type: "article-page", path: "/articles/federal-farm-subsidies-what-data-says", note: "an article, in the Green banner; its commonest set, 7 of 67" },
  { type: "article-page", path: "/articles/are-fewer-kids-playing-sports", note: "an article, in the Purple banner; its commonest set, 6 of 48" },
  { type: "article-page", path: "/articles/farmer-demographics", note: "an article with no format set (the older ones), in the Lavender banner; its commonest set, 11 of 43" },
  { type: "article-page", path: "/articles/what-are-the-top-energy-production-sources-in-the-us", note: "an article with no banner theme; its commonest set, 2 of 5" },
  { type: "article-page", path: "/articles/debt-ceiling-definition", note: "a glossary entry, in the Blue banner; its commonest set, 4 of 15" },
  { type: "article-page", path: "/articles/ai-ready-data", note: "brand content, in its own banner; its commonest set, 11 of 24" },
  { type: "article-page", path: "/articles/analyst-notes-the-role-of-government-data-in-americas-founding", note: "analyst notes, in the Indigo banner; its commonest set, 1 of 13" },
  { type: "article-page", path: "/articles/agency-spending", note: "a viz lab page with a hero chart (the visual banner); its commonest set, 1 of 3" },
  { type: "explanser-page", path: "/explainers/what-does-the-us-government-do/subagency/rural-housing-service", note: "with AgencyPickerTitle; the commonest set, 196 of 313" },
  { type: "explanser-page", path: "/explainers/what-is-a-visa/visa-category/a-1", note: "with AnyPickerTitle; the 2nd commonest set, 52 of 313" },
  { type: "explanser-page", path: "/explainers/what-is-a-visa/visa-category/a-2", note: "with AnyPickerTitle; the 3rd commonest set, 28 of 313" },
  { type: "explanser-page", path: "/explainers/what-are-the-constitutional-amendments/amendment/10", note: "with AnyPickerTitle; the 4th commonest set, 16 of 313" },
  { type: "basic-page", path: "/", note: "the home page" },
  { type: "basic-page", path: "/economy", note: "a topic page, \"Economy\" in the header's menu" },
  { type: "basic-page", path: "/crime", note: "a topic page, \"Crime\" in the header's menu" },
  { type: "basic-page", path: "/government-spending", note: "a topic page, \"Government\" in the header's menu" },
  { type: "guide-page", path: "/guides/border-security", note: "a guide, the one with the most components (3)" },
  { type: "snapshot-guide-page", path: "/reports/state-of-the-union-2025", note: "the report" },
];
