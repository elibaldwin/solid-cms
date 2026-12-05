import { expect, test } from "bun:test";
import { binOf, buildCatalog, CLASSES, newsletterMinutes, schedule, type Address, type LoadProfile, type PageClass } from "./load-profile";

// An invented profile of the real one's shape: the real figures are kept outside git.
const profile: LoadProfile = {
  document_mix_status_200_28d: {
    classes: CLASSES.map((name, at) => ({ class: name, share: name === "answers_county" ? 0.4 : name === "articles" ? 0.2 : 0.4 / 9, slashless_301_per_200: at % 2 === 0 ? 0.5 : 0.1 })),
  },
  url_population: {
    one_day_exact_2026_12_02: {
      classes: [
        { class: "answers_county", distinct_urls: 5000, mean_req_per_url: 4, urls_by_daily_request_count: { "1": 800, "2_3": 2000, "4_10": 1900, "11_30": 280, "31_100": 20, over_100: 0 } },
        { class: "articles", distinct_urls: 600, top_1_share: 0.1, top_10_share: 0.25, top_100_share: 0.6 },
        { class: "answers_state", distinct_urls: 300, top_1_share: 0.05, top_10_share: 0.2, top_100_share: 0.5 },
      ],
    },
  },
  scenarios: {
    steady_state: { rps: { documents_200_304: 5 } },
    busy_minute: { rps: { documents_200_304: 12 } },
    weekly_newsletter_burst: { peak_minute_rps: { documents_200_304: 80 }, six_minute_document_total: 10000, concentration: {}, query_strings: { none: 0.4, utm: 0.4, forward_url: 0.2 } },
    flash_crowd_election_night: { sustained_4h_rps: { documents_200_304: 20 }, peak_minute_rps: { documents_200_304: 40 }, concentration_documents_200: { top_1_share: 0.5, top_2_share: 0.6 } },
  },
};
const pages: Address[] = [];
const add = (name: PageClass, type: string, n: number) => {
  for (let at = 0; at < n; at++) pages.push({ class: name, type, path: `/${name}/${at}` });
};
add("answers_county", "answer-page", 5000);
add("articles", "article-page", 600);
add("answers_state", "answer-page", 300);
add("home", "basic-page", 1);
add("explainers", "explanser-page", 50);
const catalog = buildCatalog(profile, pages);

test("PEAK-1: the catalog's weights reproduce the profile's top-N shares, and for county pages its histogram of daily requests", () => {
  const top = (name: PageClass, n: number) => catalog.byClass.get(name)!.weights.slice(0, n).reduce((sum, weight) => sum + weight, 0);
  expect(top("articles", 1)).toBeCloseTo(0.1, 6);
  expect(top("articles", 10)).toBeCloseTo(0.25, 6);
  expect(top("articles", 100)).toBeCloseTo(0.6, 6);
  expect(top("answers_state", 100)).toBeCloseTo(0.5, 6);
  expect(top("explainers", 50)).toBeCloseTo(1, 6);
  // Each county page's expected requests in a day fall in the histogram's bins, in its proportions.
  const county = catalog.byClass.get("answers_county")!.weights;
  const day = 4 * county.length;
  const bins: Record<string, number> = {};
  for (const weight of county) {
    const bin = binOf(Math.max(1, Math.round(weight * day)));
    bins[bin] = (bins[bin] ?? 0) + 1;
  }
  expect(bins).toEqual({ "1": 800, "2_3": 2000, "4_10": 1900, "11_30": 280, "31_100": 20 });
  // The classes' shares are the mix's, among the classes the copy has.
  const shares = Object.fromEntries(catalog.shares);
  expect(Object.keys(shares).sort()).toEqual(["answers_county", "answers_state", "articles", "explainers", "home"]);
  expect(shares.answers_county! / shares.articles!).toBeCloseTo(2, 6);
});

test("PEAK-1: arrivals come at the scenario's rate, with the missing-slash requests and 0.03 404s per 200, and the newsletter's minutes match its peak and total", () => {
  const arrivals = schedule(catalog, [{ seconds: 600, rps: 20 }]);
  const count = (kind: string) => arrivals.filter((each) => each.kind === kind).length;
  const pages200 = count("page");
  expect(pages200 / 600).toBeGreaterThan(19);
  expect(pages200 / 600).toBeLessThan(21);
  expect(count("missing") / pages200).toBeGreaterThan(0.025);
  expect(count("missing") / pages200).toBeLessThan(0.035);
  const expected = [...catalog.shares].reduce((sum, [name, share]) => sum + share * catalog.slashless.get(name)!, 0);
  expect(count("slashless") / pages200).toBeCloseTo(expected, 1);
  // By arrival time, not one after another: in order, and the gaps vary as a Poisson process's do.
  expect(arrivals.every((each, at) => at === 0 || each.at >= arrivals[at - 1]!.at)).toBe(true);
  const county = arrivals.filter((each) => each.kind === "page" && each.class === "answers_county").length;
  expect(county / pages200).toBeGreaterThan(catalog.shares.get("answers_county")! - 0.02);
  expect(county / pages200).toBeLessThan(catalog.shares.get("answers_county")! + 0.02);
  const minutes = newsletterMinutes(80, 10000);
  expect(Math.max(...minutes.map((each) => each.rps))).toBe(80);
  expect(minutes.reduce((sum, each) => sum + each.rps * each.seconds, 0)).toBeCloseTo(10000, 6);
  // A focus takes its share, and the newsletter's query strings their mix.
  const burst = schedule(catalog, [{ seconds: 300, rps: 20 }], { focus: [{ path: "/", class: "home", share: 0.5 }], queries: { none: 0.4, utm: 0.4, forward_url: 0.2 } }).filter((each) => each.kind === "page");
  const home = burst.filter((each) => each.path === "/" || each.path.startsWith("/?")).length / burst.length;
  expect(home).toBeGreaterThan(0.5);
  expect(burst.filter((each) => each.path.includes("utm_source")).length / burst.length).toBeCloseTo(0.4, 1);
});
