// Invented content for the place picker (PLACES): a question answered for three states, three metro areas and 64
// counties, ten of them the live site's top ones by name, and a page with the title's picker and the location card.
// Nothing here is from the export. "bun e2e/places-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 4 });
const cms = createCms({ config, db });
const id = (n: number) => `y${String(n).padStart(31, "0")}`;
// Two specs may make it at once (places and motion): an entry the other made first is saved instead.
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  try {
    if (await cms.get(id(n))) await cms.save(id(n), data);
    else await cms.create(type, data, { id: id(n) });
  } catch (error) {
    if (!String(error).includes("duplicate key")) throw error;
    await cms.save(id(n), data);
  }
  await cms.publish(id(n));
};
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const Q = "/answers/how-deep-is-the-snow";

await put("category", 1, { name: "Snow", url: "/topics/snow" });
await put("question", 2, { shortName: "Snow", question: "How deep is the snow?", category: id(1) });
const top = ["Los Angeles County, CA", "Cook County, IL", "Harris County, TX", "Maricopa County, AZ", "San Diego County, CA", "Orange County, CA", "Miami-Dade County, FL", "Dallas County, TX", "Kings County, NY", "Riverside County, CA"];
const woods = ["Pine", "Birch", "Cedar", "Aspen", "Maple", "Spruce", "Willow", "Alder", "Larch", "Hemlock", "Juniper", "Tamarack", "Poplar", "Linden", "Hazel", "Rowan"];
const counties = [...top, ...woods.flatMap((wood) => ["MN", "WI", "MI"].map((state) => `${wood} County, ${state}`)), "Doña Ana County, NM", "King County, WA"];
const places: { name: string; type: string; kind: string; extra?: Record<string, unknown> }[] = [
  { name: "Washington", type: "State", kind: "state" },
  { name: "Minnesota", type: "State", kind: "state" },
  { name: "Wisconsin", type: "State", kind: "state" },
  { name: "Seattle-Tacoma-Bellevue, WA Metro Area", type: "Metropolitan Statistical Area", kind: "metro-area", extra: { displayNameAbbreviated: "Seattle, WA", displaySubtitle: "Seattle, Tacoma and Bellevue", alternateNames: ["Emerald City"] } },
  { name: "Duluth, MN Metro Area", type: "Metropolitan Statistical Area", kind: "metro-area", extra: { displayNameAbbreviated: "Duluth, MN" } },
  { name: "Madison, WI Metro Area", type: "Metropolitan Statistical Area", kind: "metro-area", extra: { displayNameAbbreviated: "Madison, WI" } },
  ...counties.map((name) => ({ name, type: "County", kind: "county" })),
];
let n = 10;
let cook = "";
for (const each of places) {
  const label = (each.extra?.displayNameAbbreviated as string | undefined) ?? each.name;
  const geo = n++;
  await put("geo-location", geo, { name: each.name, displayName: each.name, type: each.type, typeDisplayName: each.kind === "metro-area" ? "metro area" : each.type.toLowerCase(), slug: slug(label), ...each.extra });
  const page = n++;
  const path = `${Q}/${each.kind}/${slug(label.normalize("NFD").replace(/\p{M}/gu, ""))}`;
  const here = each.name === "Cook County, IL";
  if (here) cook = id(page);
  await put("answer-page", page, {
    title: `How deep is the snow in ${label}?`,
    titleHtml: `How deep is the snow in <span id='page-selector'>${label}</span>?`,
    path,
    question: id(2),
    category: id(1),
    geoLocation: id(geo),
    indexable: true,
    blocks: here
      ? [
          { id: "banner", type: "GeoPickerTitle", props: { pageBanner: { pageBannerTheme: "BLUE" } } },
          { id: "card", type: "GeoPickerCard", props: {} },
        ]
      : [],
  });
}
console.log(cook);
await db.close();
