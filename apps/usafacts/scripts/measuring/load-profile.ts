// PEAK-1: the load replay's catalog and arrival schedule, from the traffic profile the owner supplied
// (.data/load-profile/load-profile.json, outside git). Pure, so its test can check the weights and the schedule
// against a profile of the same shape.

/** The profile's page classes for status-200 documents. */
export const CLASSES = [
  "answers_county",
  "articles",
  "answers_state",
  "hub_and_other_builder_pages",
  "answers_metro",
  "answers_country",
  "home",
  "explainers",
  "longform_other",
  "answers_other_geo",
  "utility",
] as const;
export type PageClass = (typeof CLASSES)[number];

interface MixClass {
  class: string;
  share: number;
  slashless_301_per_200?: number;
}
interface PopulationClass {
  class: string;
  distinct_urls: number;
  mean_req_per_url?: number;
  top_1_share?: number;
  top_10_share?: number;
  top_100_share?: number;
  top_1000_share?: number;
  top_10000_share?: number;
  urls_by_daily_request_count?: Record<string, number>;
}
/** The parts of the profile the replay reads. */
export interface LoadProfile {
  document_mix_status_200_28d: { classes: MixClass[] };
  url_population: { one_day_exact_2026_12_02: { classes: PopulationClass[] } };
  scenarios: {
    steady_state: { rps: { documents_200_304: number } };
    busy_minute: { rps: { documents_200_304: number } };
    weekly_newsletter_burst: {
      peak_minute_rps: { documents_200_304: number };
      six_minute_document_total: number;
      concentration: Record<string, number>;
      query_strings: Record<string, number>;
    };
    flash_crowd_election_night: {
      sustained_4h_rps: { documents_200_304: number };
      peak_minute_rps: { documents_200_304: number };
      concentration_documents_200: { top_1_share: number; top_2_share: number; top_1_path?: string };
    };
  };
}

/** A path's class, from its page type and address. */
export function classOf(type: string, path: string): PageClass | undefined {
  if (type === "answer-page") {
    const kind = path.split("/")[3];
    return kind === "county" ? "answers_county" : kind === "state" ? "answers_state" : kind === "metro-area" ? "answers_metro" : kind === "country" ? "answers_country" : "answers_other_geo";
  }
  if (type === "article-page") return "articles";
  if (type === "explanser-page") return "explainers";
  if (type === "guide-page" || type === "snapshot-guide-page") return "longform_other";
  if (type === "tag-index-page") return "hub_and_other_builder_pages";
  if (type !== "basic-page") return undefined;
  if (path === "/") return "home";
  if (path === "/404") return undefined;
  const first = path.split("/")[1] ?? "";
  if (["just-the-facts", "crash-course", "reports", "guides", "visualizations"].includes(first)) return "longform_other";
  if (first === "signup" || first === "newsletter-signup") return "utility";
  return "hub_and_other_builder_pages";
}

/** A seeded generator, so a run's catalog order and arrivals are the same each time. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

const BINS: Record<string, [number, number]> = { "1": [1, 1], "2_3": [2, 3], "4_10": [4, 10], "11_30": [11, 30], "31_100": [31, 100], over_100: [101, 300] };
export const binOf = (count: number) => Object.entries(BINS).find(([, [, high]]) => count <= high)?.[0] ?? "over_100";

/**
 * Weights for n addresses of a class, highest first, that reproduce the profile's figures for it. With a histogram of
 * daily request counts (county answers), each address is given its bin's count, the bins in the histogram's
 * proportions, scaled to the class's mean; otherwise each band of ranks (1, 2 to 10, 11 to 100, ...) takes the share
 * its top-N figures give it, evenly, so those figures hold exactly at each band's end.
 */
export function rankWeights(n: number, figures: PopulationClass | undefined): number[] {
  if (n <= 0) return [];
  const histogram = figures?.urls_by_daily_request_count;
  if (histogram) {
    const total = Object.values(histogram).reduce((sum, count) => sum + count, 0);
    const bins = Object.entries(histogram).filter(([, count]) => count > 0).sort((a, b) => BINS[b[0]]![0] - BINS[a[0]]![0]);
    const counts: number[] = [];
    for (const [name, count] of bins) {
      const [low, high] = BINS[name]!;
      const take = Math.round((count / total) * n);
      for (let at = 0; at < take && counts.length < n; at++) counts.push(Math.sqrt(low * high));
    }
    while (counts.length < n) counts.push(counts.at(-1) ?? 1);
    const mean = counts.reduce((sum, value) => sum + value, 0) / n;
    const target = figures?.mean_req_per_url ?? mean;
    return counts.map((value) => (value * target) / mean);
  }
  const bands: [number, number][] = [];
  for (const [rank, key] of [[1, "top_1_share"], [10, "top_10_share"], [100, "top_100_share"], [1000, "top_1000_share"], [10000, "top_10000_share"]] as const) {
    const share = figures?.[key];
    if (share !== undefined && rank < n) bands.push([rank, share]);
  }
  bands.push([n, 1]);
  const weights: number[] = [];
  let from = 0;
  let before = 0;
  for (const [to, share] of bands) {
    const each = (share - before) / (to - from);
    for (let rank = from; rank < to; rank++) weights.push(Math.max(each, 0));
    from = to;
    before = share;
  }
  return weights;
}

export interface Address {
  path: string;
  type: string;
  class: PageClass;
}
export interface Catalog {
  /** Each class's addresses, most requested first, with each one's share of the class. */
  byClass: Map<PageClass, { addresses: Address[]; weights: number[] }>;
  /** Each class's share of status-200 documents. */
  shares: Map<PageClass, number>;
  slashless: Map<PageClass, number>;
}

/** The catalog: the pages, put in a fixed random order within each class, weighted by rank. */
export function buildCatalog(profile: LoadProfile, pages: readonly Address[], seed = 86): Catalog {
  const random = seeded(seed);
  const figures = new Map(profile.url_population.one_day_exact_2026_12_02.classes.map((each) => [each.class, each]));
  const byClass: Catalog["byClass"] = new Map();
  for (const name of CLASSES) {
    const addresses = pages.filter((page) => page.class === name).map((page) => ({ page, key: random() })).sort((a, b) => a.key - b.key).map((each) => each.page);
    const raw = rankWeights(addresses.length, figures.get(name));
    const sum = raw.reduce((total, value) => total + value, 0) || 1;
    if (addresses.length > 0) byClass.set(name, { addresses, weights: raw.map((value) => value / sum) });
  }
  const mix = profile.document_mix_status_200_28d.classes.filter((each) => byClass.has(each.class as PageClass));
  const total = mix.reduce((sum, each) => sum + each.share, 0);
  return {
    byClass,
    shares: new Map(mix.map((each) => [each.class as PageClass, each.share / total])),
    slashless: new Map(mix.map((each) => [each.class as PageClass, each.slashless_301_per_200 ?? 0])),
  };
}

/** Picks from cumulative weights. */
function picker(weights: readonly number[]): (r: number) => number {
  const cumulative: number[] = [];
  let sum = 0;
  for (const weight of weights) cumulative.push((sum += weight));
  return (r) => {
    const target = r * sum;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (cumulative[middle]! < target) low = middle + 1;
      else high = middle;
    }
    return low;
  };
}

export type Kind = "page" | "slashless" | "missing";
export interface Arrival {
  /** Milliseconds from the run's start. */
  at: number;
  path: string;
  kind: Kind;
  class: PageClass | "missing";
}

/** A rate of status-200 documents a second, for a stretch of seconds. */
export interface Stretch {
  seconds: number;
  rps: number;
}

export interface Draw {
  /** What takes a share of the 200s first (an address and its share); the rest follow the steady mix. */
  focus?: { path: string; class: PageClass; share: number }[];
  /** The newsletter's query strings, by share. */
  queries?: Record<string, number>;
  /** Only these classes (the by-type run). */
  only?: PageClass;
  /** Without the missing-slash requests and the 404s (the by-type run). */
  bare?: boolean;
}

/** All documents per status-200 one: the 200 itself, the missing-slash requests and 0.03 404s. */
export const perDocument = (catalog: Catalog) => 1 + [...catalog.shares].reduce((sum, [name, share]) => sum + share * (catalog.slashless.get(name) ?? 0), 0) + 0.03;

/**
 * Arrivals by rate, as a Poisson process in each stretch: a slow answer holds nothing back. To each 200 drawn are added
 * the class's missing-slash requests (as a rate in proportion) and 404s, 0.03 per 200, at addresses that don't exist.
 */
export function schedule(catalog: Catalog, stretches: readonly Stretch[], draw: Draw = {}, seed = 86): Arrival[] {
  const random = seeded(seed);
  const classes = [...catalog.shares.keys()].filter((name) => !draw.only || name === draw.only);
  const pickClass = picker(classes.map((name) => catalog.shares.get(name)!));
  const pickers = new Map([...catalog.byClass].map(([name, { weights }]) => [name, picker(weights)]));
  const focus = draw.focus ?? [];
  const focused = focus.reduce((sum, each) => sum + each.share, 0);
  const queries = Object.entries(draw.queries ?? {});
  const pickQuery = picker(queries.map(([, share]) => share));
  const slashlessRate = (name: PageClass) => catalog.slashless.get(name) ?? 0;
  const meanSlashless = draw.bare ? 0 : classes.reduce((sum, name) => sum + (catalog.shares.get(name) ?? 0) * slashlessRate(name), 0) / classes.reduce((sum, name) => sum + (catalog.shares.get(name) ?? 0), 0);
  const missingRate = draw.bare ? 0 : 0.03;
  const out: Arrival[] = [];
  let start = 0;
  let missing = 0;
  for (const stretch of stretches) {
    const end = start + stretch.seconds * 1000;
    // All documents together arrive at the 200s' rate times one, plus the missing-slash and missing ones.
    const rate = (stretch.rps * (1 + meanSlashless + missingRate)) / 1000;
    let at = start;
    for (;;) {
      at += -Math.log(1 - random()) / rate;
      if (at >= end) break;
      const roll = random() * (1 + meanSlashless + missingRate);
      if (roll >= 1 + meanSlashless) {
        out.push({ at, path: `/m86-missing-${(missing++).toString(36)}`, kind: "missing", class: "missing" });
        continue;
      }
      let chosen: { path: string; class: PageClass } | undefined;
      let r = random();
      if (r < focused) {
        for (const each of focus) {
          if (r < each.share) {
            chosen = each;
            break;
          }
          r -= each.share;
        }
      }
      if (!chosen) {
        const name = classes[pickClass(random())]!;
        const { addresses } = catalog.byClass.get(name)!;
        chosen = addresses[pickers.get(name)!(random())]!;
      }
      // The missing-slash requests are drawn among the 200s' addresses in proportion to each class's figure.
      if (roll >= 1) {
        out.push({ at, path: chosen.path === "/" ? "/" : `${chosen.path}/`, kind: "slashless", class: chosen.class });
        continue;
      }
      let path = chosen.path;
      if (queries.length > 0) {
        const query = queries[pickQuery(random())]![0];
        if (query.startsWith("utm")) path += `?utm_source=newsletter&utm_medium=email&utm_campaign=weekly-${Math.floor(random() * 4)}&kx=${Math.floor(random() * 1e9).toString(36)}`;
        else if (query.startsWith("forward")) path += `?c=${Math.floor(random() * 1e6)}&k=${Math.floor(random() * 1e9).toString(36)}&st=1&m=email&r=${Math.floor(random() * 1e6)}`;
        else if (query === "other") path += `?ref=${Math.floor(random() * 50)}`;
      }
      out.push({ at, path, kind: "page", class: chosen.class });
    }
    start = end;
  }
  return out;
}

/** The newsletter's six minutes: a rise, its peak minute, and a decay, scaled to its peak and its total. */
export function newsletterMinutes(peak: number, total: number): Stretch[] {
  const shape = [0.4, 1, 0.45, 0.25, 0.15, 0.1];
  const rest = total / 60 - peak;
  const others = shape.reduce((sum, value) => sum + value, 0) - 1;
  return shape.map((value) => ({ seconds: 60, rps: value === 1 ? peak : (value / others) * rest }));
}
