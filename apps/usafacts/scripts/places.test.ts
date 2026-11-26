import { expect, test } from "bun:test";
import { PLACE_MATCH, placeBlock, placeKinds, placeSections, type Place } from "../src/components/answer/places";
import { withoutRepeats } from "../src/finish";

// The search as the page runs it: the same source the picker's script carries, evaluated as the page evaluates it.
// oxlint-disable-next-line typescript/no-implied-eval -- the page's own script is what is under test.
const { rankPlaces, decodePlaces } = new Function(`${PLACE_MATCH}; return { rankPlaces, decodePlaces };`)() as {
  rankPlaces: (places: unknown[], query: string) => { label: string; href: string }[];
  decodePlaces: (block: unknown) => { label: string; href: string; sub: string }[];
};

// Invented places, as a question's sibling pages are read.
const Q = "/answers/how-deep-is-the-snow";
const place = (kind: string, slug: string, geo: Place["geoLocation"], path = `${Q}/${kind}/${slug}`): Place => ({ path, geoLocation: geo });
const county = (name: string, slug: string, more: Partial<NonNullable<Place["geoLocation"]>> = {}, path?: string) => place("county", slug, { name, displayName: name, displayNameAbbreviated: name, type: "County", ...more }, path);
const siblings = {
  items: [
    place("country", "united-states", { name: "United States", displayName: "United States", type: "Country", typeDisplayName: "country", alternateNames: ["US", "America", "USA"] }),
    place("state", "washington", { name: "Washington", type: "State", typeDisplayName: "state" }),
    place("state", "new-york", { name: "New York", type: "State", typeDisplayName: "state" }),
    place("state", "new-mexico", { name: "New Mexico", type: "State", typeDisplayName: "state" }),
    county("King County, WA", "king-county-wa"),
    county("Kings County, NY", "kings-county-ny", { displaySubtitle: "Brooklyn, New York City", alternateNames: ["Brooklyn"] }),
    county("Doña Ana County, NM", "dona-ana-county-nm"),
    county("Ashe County, NC", "ashe-county-nc"),
    county("Los Angeles County, CA", "los-angeles-county-ca"),
    county("Cook County, IL", "cook-county-il"),
    county("Orange County, CA", "orange-county-ca"),
    county("Orange County, FL", "orange-county-fl"),
    county("Miami-Dade County, FL", "miamidade-county-fl"),
    county("O'Brien County, IA", "obrien-county-ia"),
    county("St. Mary's County, MD", "st-marys-county-md"),
    place("metro-area", "seattle-wa", { name: "Seattle-Tacoma-Bellevue, WA Metro Area", displayName: "Seattle-Tacoma-Bellevue, WA Metro Area", displayNameAbbreviated: "Seattle, WA", displaySubtitle: "Seattle, Tacoma and Bellevue", alternateNames: ["Emerald City"], type: "Metropolitan Statistical Area", typeDisplayName: "metro area" }),
    place("metro-area", "los-angeles-ca", { name: "Los Angeles-Long Beach-Anaheim, CA Metro Area", displayNameAbbreviated: "Los Angeles, CA", type: "Metropolitan Statistical Area", typeDisplayName: "metro area" }),
    place("territory", "guam", { name: "Guam", type: "Territory", typeDisplayName: "territory" }),
    // A page that isn't where its name would put it.
    county("Pine County, MN", "pine-county-mn", {}, "/answers/snow/pine"),
  ],
};
const top = { items: siblings.items.filter((each) => /los-angeles-county|cook-county/.test(each.path!)) };
const block = placeBlock(siblings)!;
const places = decodePlaces(JSON.parse(JSON.stringify(block)));
const labels = (query: string) => rankPlaces(places, query).map((each) => each.label);

test("PLACES-2: the picker's search finds a place by its names, subtitle and other names, forgiving case, accents and a near miss, names first and a word's start above its middle", () => {
  expect(labels("king").slice(0, 2)).toEqual(["King County, WA", "Kings County, NY"]);
  expect(labels("KING COUNTY")[0]).toBe("King County, WA");
  expect(labels("dona ana")).toEqual(["Doña Ana County, NM"]);
  expect(labels("DOÑA")).toEqual(["Doña Ana County, NM"]);
  expect(labels("seatle")).toEqual(["Seattle, WA"]);
  expect(labels("los angelos")).toEqual(["Los Angeles County, CA", "Los Angeles, CA"]);
  expect(labels("emerald")).toEqual(["Seattle, WA"]);
  expect(labels("usa")).toEqual(["United States"]);
  // A name above a subtitle or another name.
  expect(labels("york")).toEqual(["New York", "Kings County, NY"]);
  expect(labels("brooklyn")).toEqual(["Kings County, NY"]);
  // A word's start above its middle.
  expect(labels("ash").slice(0, 2)).toEqual(["Ashe County, NC", "Washington"]);
  expect(labels("obrien")).toEqual(["O'Brien County, IA"]);
  expect(labels("o'brien")).toEqual(["O'Brien County, IA"]);
  expect(labels("st marys")).toEqual(["St. Mary's County, MD"]);
  expect(labels("miami dade")).toEqual(["Miami-Dade County, FL"]);
  expect(labels("orange")).toEqual(["Orange County, CA", "Orange County, FL"]);
  expect(labels("guam")).toEqual(["Guam"]);
  expect(labels("zzzz")).toEqual([]);
  expect(labels("  ")).toEqual([]);
});

test("PLACES-6: the question's places are one compact block, each place's address derived where it can be, and read back to every page", () => {
  expect(new Set(places.map((each) => each.href))).toEqual(new Set(siblings.items.map((each) => each.path!)));
  expect(block.p).toBe("/answers");
  const all = block.k.flatMap((kind) => kind[2]);
  expect(all.length).toBe(siblings.items.length);
  const local = placeBlock({ items: siblings.items.filter((each) => each.path!.startsWith(Q)) })!;
  expect(local.p).toBe(Q);
  const countyEntries = local.k.find((kind) => kind[1] === "county")![2];
  // Its name alone where its address and other names follow from it.
  expect(countyEntries).toContainEqual(["King County, WA"]);
  expect(countyEntries).toContainEqual(["Miami-Dade County, FL", "county/miamidade-county-fl"]);
  expect(countyEntries).toContainEqual(["Kings County, NY", 0, 0, 0, "Brooklyn, New York City", ["Brooklyn"]]);
  expect(local.k.map((kind) => kind[0])).toEqual(["country", "state", "county", "metro-area", "territory"]);
  expect(decodePlaces(local).find((each) => each.label === "Seattle, WA")).toMatchObject({ href: `${Q}/metro-area/seattle-wa`, sub: "Seattle, Tacoma and Bellevue" });
});

test("PLACES-1: the first list holds, for each kind in the live order, its top places where the question has any and otherwise all, by name, with the kind's total", () => {
  const sections = placeSections(siblings, top);
  expect(sections.map((section) => section.kind)).toEqual(["country", "state", "county", "metro area", "territory"]);
  const counties = sections.find((section) => section.kind === "county")!;
  expect(counties.items.map((item) => item.name)).toEqual(["Cook County, IL", "Los Angeles County, CA"]);
  expect(counties.total).toBe(12);
  expect(counties.open).toBe(false);
  expect(sections.find((section) => section.kind === "state")).toMatchObject({ open: true, total: 3, items: [{ name: "New Mexico" }, { name: "New York" }, { name: "Washington" }] });
  expect(sections.find((section) => section.kind === "metro area")!.items).toEqual([
    { name: "Los Angeles, CA", path: `${Q}/metro-area/los-angeles-ca` },
    { name: "Seattle, WA", path: `${Q}/metro-area/seattle-wa`, sub: "Seattle, Tacoma and Bellevue" },
  ]);
  expect(sections.find((section) => section.kind === "country")).toMatchObject({ open: true, total: 1 });
  expect(placeKinds(siblings)).toBe("state, county, or metro area");
});

test("PLACES-6: a page carries the question's places and the picker's script once, however many pickers draw them", () => {
  const page = '<body><script data-once="a">1</script><p>x</p><script type="application/json" data-once="a">1</script><script data-once="b">2</script></body>';
  expect(withoutRepeats(page)).toBe('<body><script data-once="a">1</script><p>x</p><script data-once="b">2</script></body>');
});
