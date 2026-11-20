# USAFacts data needs: what the live site reads

The input to v3's NEEDS requirements ([REQUIREMENTS-v3.md](REQUIREMENTS-v3.md), section 5.3). It records what usafacts.org reads, per page type and per component, beyond each block's own props, and how each read would be declared in this CMS.

- **Source:** read from a clone of the site's code (`~/work/cms-application`, at commit `74a89314`, 2026-11-19). No code is ported. Paths below are relative to its `src/`.
- **Usage counts** come from the export (`docs/v3-import-scoping.md`): uses, and the number of pages using the component.
- **Three editor input types** (`*Selector`, `CategoryMultiSelect`, `newsletterListSelect`) come from a separate plugin repository that isn't on this machine. Their stored shapes are inferred from this repository's types and tests.

## 1. How the live site fetches today

- **One fetch layer, `lib/builder-fetch.ts`.** `includeRefs=true` is the default on every call (`:104`), so a reference arrives with Builder's resolved `value`. That's the whole referenced entry, one level deep, with no projection. `enrich` is sent only when asked, and `enrichLevel: 2` is used in one place (guide tiles).
- **A hidden second fetch on most calls.** After each `get`, `getOne` or `getAll`, the layer looks for `usafacts:AnswerPagePointer` values (stored by Answer Card and AnswerCarousel instead of references, to keep pages under Builder's size limit). It fills them with one more fetch: `answer-page`, `id $in`, fields `id, data.url, data.answerCard, data.question.id`, in chunks of 100 (`:712-797`).
- **Reads are at most one reference deep from the page.** Anything deeper is a separate fetch that runs after the page fetch:
  - footer agencies: datasets, then agency and source;
  - parent guides: every guide, then answer cards, then the question;
  - geo pickers: reverse lookups.

  These are the waterfalls this CMS is designed to remove.
- **Stored snapshots aren't trusted.** Builder saves copies inside references (`value`, `data`). The site re-resolves them at read time and busts the CDN with a "refs version" on any reference-data publish (`api/_services/builder-version/builder-version.service.ts:13-20`). The importer drops the copies too (MAP-1).
- **Generated pages are flattened.** The `ScaleContent*` components exist only in templates and symbols. When answer pages are generated, they're replaced by plain `Text`, `BigNumber`, `BigNumberGroup`, `Chart wrapper` + `FlourishLive` and `Table` blocks, with data and sources copied in from the site's data warehouse ("Pyrite") (`api/_services/page-data.service.ts:150-165,1115-1166`). So the 36k answer pages' charts, numbers and tables read **no references** when they render.
- **Several lists don't come from Builder at all.** RelatedPages, RelatedPagesByCategory, GeoBasedRelatedPages, RelatedPagesBrandArticles and the tag index query an **Azure Search** index, refreshed on a schedule, with fields derived from page data (`categoryId`, `secondaryCategoryId`, `categoryTags`, `audienceList`, `geoType`, `geoValue`…). RelatedPages uses semantic relevance.

## 2. Page types

Notation: `ref → {fields}` is a projection, and nesting shows a nested reference. **Query** is a list read by another field. **2nd tier** is a fetch that waits for the page today; in this CMS it would be part of the page's one statement.

### Answer page (36,148 pages; `app/answers/[...slug]`)

| Read | Today | In this CMS |
|---|---|---|
| `question → {question}` and its id | page `includeRefs` | page field projection |
| `geoLocation → {name, displayName, displayNameAbbreviated, displaySubtitle, type, typeDisplayName, alternateNames}` | page `includeRefs` | page field projection |
| `category`, `secondaryCategory → {name, url}` | page `includeRefs` (breadcrumbs) | page field projection |
| `author → {name, surname}` | page `includeRefs` (the site also reads `email`, `userId`, `builderId`) | page field projection; leave out email |
| `datasets[].dataset → {name, lastRetrieved, agency → {name, image, url}, source → {name}}` | `includeRefs` for `lastRetrieved`, then a **2nd-tier** `getAll dataset id $in` with `enrich` for footer agencies (`components/footer-sources/footer-sources.fetch.ts:9-46`) | one nested projection, two levels deep |
| **Sibling locations:** answer pages with the same `question`, each `{path, indexable, geoLocation → {…as above}}` | **2nd tier**, `getAllConcurrent` with `data.question.id`, cached in Redis, run on every answer page (`components/geo-picker/geo-picker.fetch.ts:23-78`). Also feeds Table's row links | page-level query: `where question = page.question` |
| **Top locations:** answer pages with the same question whose location is one of 10 metro areas or 10 counties | **2nd tier**, two fetches in sequence: geo locations by `$or` of `type` + `slug $in` / `type` + `name $in`, then answer pages by `question` + `geoLocation.id $in` (`geo-picker-v2.fetch.ts:34-113`) | one query: `question = page.question` and `geoLocation` matching an `or` of `in` conditions through the reference. Needs **`in`, `or`, and filters through a reference** |
| **Parent guides:** guides containing an Answer Card or GuidePageAnswerSentence whose answer page has this page's question, each `{title, shortTitle, url, indexable, cardImage, firstPublished}` and a count of answer blocks | **2nd tier**, `getAll guide-page` with **no filter**: every guide, about 2.4 MB, filtered in memory (`components/parent-guides/parent-guides.fetch.ts:27-60`) | query with a **two-hop reverse filter**: guides that reference an answer page whose `question` = page.question |
| Related pages (Azure semantic search) | **2nd tier**, Azure | FUTURE; see section 5 |

### Explainer page (313; `app/explainers/[...slug]`)

- Projections:
  - `category → {name}`
  - `secondaryCategory → {name}`
  - `datasets[].dataset → {lastRetrieved, agency → {name, image, url}, source → {name}}`, the same as answer pages
  - `question → {id}`
- **Picker options:** explainer pages with the same `question`, each `{path, indexable, agencyJson | pickerJson}`. Today it's a 2nd-tier `getAll` with `enrich` (`app/explainers/[...slug]/page.tsx:42-104`). In this CMS it becomes a page-level query.
- Parent guides and related pages work as for answer pages.

### Article page (682; `app/articles/[slug]` and its variants)

- Projections:
  - `category`, `secondaryCategory`, `tertiaryCategory → {name, url}` (breadcrumbs, topics)
  - `author → {name, surname}` (byline)
- `sources[]` are inline, with no references.
- 2nd tier:
  - related pages (Azure);
  - page injection: a symbol chosen at request time by URL patterns. See section 5. The `page-injection` model postdates the export and isn't in it.

### Guide page (5; `app/guides/[slug]`)

- Projections: `category → {name, url}` and `secondaryCategory → {name}`.
- **Related guides:** `relatedGuides[]` holds `{url | guide (ref)}`. Today each one triggers its own `getOne guide-page` by path or id in parallel, and then each runs the answer-pointer fetch (`page.tsx:112-145`).
  - In this CMS: once paths become references (MAP-7), this is `relatedGuides[].guide → {title, url, indexable, cardImage}` plus an answer-block count.

### Other page types

- **Basic page (100; `/[[...slug]]`):** `category`, `secondaryCategory → {name}`. No extra fetches.
- **Snapshot guide (1; `/reports/[slug]`):** no references.
- **Tag index (5; `/tags/[tag]/index`):** `category → {name, url}`, plus an Azure query on `categoryTag`. In this CMS it becomes a query where `categoryTags` **has** the tag.
- **Scale-content templates (192; `/templates/[slug]`):** an editor preview route. It fetches template data from the data warehouse and datasets by `pyriteId $in`. Out of scope beyond import.

## 3. Components, by usage

Only components that read something beyond their own props are listed. The rest, including Chart wrapper (105k uses), FlourishLive (103k), BigNumber (73k), Table's own data, DataUpdateStatus (32k), PCMEntry (19k), Spacer and Text, are self-contained.

| Component | Uses (pages) | Reads | In this CMS |
|---|---|---|---|
| **InlineNewsletter** and its variants (Collapsed, Highlight, BasicInlineNewsletter, ArticleNewsletterAsk) | 35.6k (35.6k) | `emailList: {listKey, reference → newsletter-configuration {title, description, confirmationMessage, klaviyoId}}`. A **reference nested inside an object prop**, resolved by page `includeRefs`. The editor also copies those values into the block, where they can go stale (`components/inline-newsletter/newsletter-list.utils.ts:8-25`) | object prop with a nested ref and projection; the copied values are imported as plain props |
| **GeoPickerTitle** / GeoPickerCard | 36.3k / 49 | the page's `geoLocation` and the **sibling locations** query (section 2); `pageBanner` is inline | the component reads the page-level query result. Alternatively the query is the component's own, filtered by the page |
| **RelatedPages** | 33.5k | Azure semantic search, using page title and text, model and content format, and excluding the page itself | FUTURE. A same-category query is a possible stand-in |
| **AnalyticsVideo** | 12.1k | `videoConfig → interactive-video-configuration {videoId, desktopVideoId, videoTitle, pauseEnabled, pauseDuration, splashScreen, chapters, isChapterNavigationEnabled, source, arePlayerControlsEnabled, areAnnotationTriggersEnabled, areDismissedAnnotationsRemembered, youtubePlayerOptions, annotations[] {startTime, duration, altTitle, altDescription, triggerText, content → video-annotation}}`. Annotation content is fetched on the client by id and rendered as a block tree (`components/video/video.tsx:117-124`; `annotation/video-annotation.tsx:73-78,319-323`) | ref with a deep projection. `annotations[].content` points at an entry with blocks, so it's **fragment-like**: a nested reference whose blocks are rendered |
| **Table** | 11.9k | inline `tableContent`; links row titles to sibling pages via the geo-picker or any-picker results (`components/table/table-utils.ts:146-243`) | reads the same page-level sibling query |
| **Answer Card** | 380 (277) | `answerPage` (pointer or reference) `→ {url, answerCard, question → id}`. `answerCard` is inline card data (`title`, `preHeading`, `sources[]`, `chart`, `image`) | ref with projection; pointers become ordinary refs |
| **Callout** | 301 (262) | `articlePage → {url, title}`; these override the manual `url` and `title` | ref with projection |
| **AgencyPickerTitle** / **AnyPickerTitle** | 204 / 118 | the explainer **picker options** query (section 2) | page-level query |
| **HighlightQuote** | 27 (24) | `color → theme-color {name, 500, 600}`, and the page's `pageBanner.pageBannerTheme` | ref with projection, plus a page field. Non-identifier field names (`"500"`) are FIELD-2 |
| **SpotlightArticle** | 34 (12) | `page`: a plain snapshot object, not a reference: `{url, title, titleHtml, description}`; `chart`: an inline chart copy | Import as a ref to the article or answer page, projecting those fields (the snapshot is dropped), and keep the chart inline |
| **Breadcrumb** | 22 | inline; route code passes the categories | none |
| **RelatedPagesByCategory** | 19 (18) | `category`, `otherCategories[] → {name, url, indexPageFilters, indexPageFilterSlugs}`, plus `tags`, `audience`, `pageTypes`, `contentFormats`, then an Azure keyword search: `categoryId` or `secondaryCategoryId` in the categories, `categoryTags` has all tags, `audienceList` has any, URL `filter`, `sort`, `page` (`components/related-pages/related-pages-index/related-pages-index.fetch.ts`) | query: `or(category in X, secondaryCategory in X)`, `categoryTags` **has all**, `audience` **has any**, URL paging and sorting, full-text search for the filter text |
| **LinkedGuideTile** / CustomGuideTile | 18 (10) / 2 | `guideUrl` (a **path string**) or `guide → {title, description, url, indexable, cardImage, thumbnail, highlightColor → theme-color}`; `color → theme-color`; `primaryCategory`, `secondaryCategory → {name}`; an answer-block count. Fetched on the client with `enrichLevel: 2` (`components/guide-tile/guide-tile.fetch.tsx`) | path becomes a ref (MAP-7); projection two levels deep; the count is a **count of the target's references by component** |
| **LinkedTile**, **ArticleListing**, **Archive** | 18 / 17 / 9 | inline only | none |
| **RelatedPagesBrandArticles** | 2 | `categories[] → {name}`, `featuredUrl` (path), `audience`, then Azure: article pages with content format "brand", `category` or `secondaryCategory` = X, audience any, newest first, per category | query: `or`, `has any`, order by first published; path becomes a ref |
| **AnswerCarousel** | 2 | `answerPages[].answerPage → {url, answerCard.title}` (pointers) | refs in a list, with projection |
| **Featurette** (deprecated) | 1 | `color → theme-color {500, 600}` | ref with projection |
| **RecentArticles**, **RecentlyAskedQuestions**, **GeoBasedRelatedPages**, **ExplanserCard**, **GuidePageAnswerSentence** | **0** | registered but unused in published content. RecentlyAskedQuestions would need `or` of `in` plus a projection of `defaultAnswerPage → {title, url, readingTime, blocks}`; GuidePageAnswerSentence would project `answerPage → {url, title, first Text block}` | low priority; generated with default projections |
| **Symbol** | 194 (145) | the fragment itself | fragment (MAP-5) |

## 4. Site-wide reads (layout)

These run in parallel with the page today, as separate requests:
- **Header** (`components/layout/header/header.tsx:27-33`): inline menus.
- **Footer** (`components/layout/footer/footer.tsx:12-19`): inline menus.
- **Banner** (`components/sticky-banner/sticky-banner.tsx`): text and url; no entry in the export.
- **Trending:** a symbol looked up **by name** ("Trending content"), from whose blocks `BasicCard` options are extracted (`components/trending-content/trending-content.prefetch.ts`).

In this CMS these are globals in the page's one statement. Trending is a fragment referenced by the site config, not looked up by name.

## 5. Not static: left for the rendering phase (NEEDS-5)

| What | Why it isn't a declared data need |
|---|---|
| RelatedPages (33.5k), via Azure semantic search | relevance ranking by text similarity; no SQL equivalent. A stand-in (same category, full-text search) is possible but isn't the same feature |
| Azure keyword lists (RelatedPagesByCategory, BrandArticles, tag index) | **representable** as queries (section 3), but their index fields are derived. Listed here only because they're served by a scheduled index today |
| Page injection | a symbol chosen per request by URL patterns (`components/page-injection/page-injection.fetch.ts`). Its model isn't in the export |
| Content interlinking | a render-time text rewrite against a fixed phrase-to-URL map (`api/_services/content-interlinking/content-interlinking.service.ts`); no fetch |
| Flourish live data, remote chart JSON, YouTube and Vimeo, the data warehouse ("Pyrite"), CSV and blob assets | outside data, fetched on the client or at generation time. Candidates for external fields when rendering is built |
| Client-side SWR fetches (guide tiles, annotation content, editor previews) | rendering-time behavior; their data needs are captured above |
| Tag index lists (`categoryTags` has the page's tag) | **representable** once a query can take a list from the page's own fields; today `in` and `hasAny` take a written list or a block's list prop. Left until the tag index is rendered |

## 6. What this asks of the CMS (feeds NEEDS-2)

1. **`in`**: value in a list, from a prop or the page (sibling and top locations, category lists).
2. **`or`** across conditions (category or secondary category, metro or county).
3. **Filters through a reference:** a condition on a field of the referenced entry, for example `geoLocation.type`, `geoLocation.slug`.
4. **Array conditions:** `has any` and `has all` on list fields (`categoryTags`, `audience`).
5. **Reverse reference filters, up to two hops:** entries that reference an entry matching a condition, for example guides whose blocks reference an answer page whose question = the page's question. `cms_refs` already indexes block-level references by site, so this is a join, not a scan.
6. **Counts of references:** the number of a guide's answer blocks, as a count over `cms_refs` by component site.
7. **Page-level queries,** shared by several components on the page: sibling locations feed GeoPickerTitle, GeoPickerCard and Table. These are declared on the page type, so they run once.
8. **References nested in object and list props** (newsletter `emailList.reference`, `annotations[].content`), with projections.
9. **Paths that become references** (`guideUrl`, `featuredUrl`, `relatedGuides[].url`, manual card URLs): see MAP-7.
