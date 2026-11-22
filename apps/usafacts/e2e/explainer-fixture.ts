// Invented content for the explainer's shell (SHELL-3), its pickers (PICK-2), and the parts answer pages still needed:
// three explainers about agencies for one question, three about numbered articles for another, and an answer page with
// a quiz in a section that opens, the location picker as a card, and the date its data was updated. Nothing here is
// from the export. "bun e2e/explainer-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `x${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

await put("category", 1, { name: "Harbors", url: "/topics/harbors" });
await put("question", 2, { shortName: "Office", question: "What does a harbor office do?", category: id(1) });
await put("question", 3, { shortName: "Article", question: "What is a harbor article?", category: id(1) });
await put("agency", 4, { name: "Harbor Board", url: "https://harbors.example.org" });
await put("source", 5, { name: "Mooring records", agency: id(4) });
await put("dataset", 6, { pyriteId: "x-1", name: "Moorings", lastRetrieved: "2026-02-03T00:00:00Z", agency: id(4), source: id(5) });
await put("dataset", 7, { pyriteId: "x-2", name: "Berths", lastRetrieved: "2026-05-09T00:00:00Z", agency: id(4), source: id(5) });

const agency = (n: number, slug: string, name: string, acronym: string) =>
  put("explanser-page", n, {
    title: `What does the ${name} (${acronym}) do?`,
    titleHtml: `What does the <span id='page-selector'>${name} (${acronym})</span> do?`,
    path: `/explainers/harbor-office/agency/${slug}`,
    question: id(2),
    category: id(1),
    indexable: true,
    agencyJson: { displayName: name, displayNameWithAcronym: `${name} (${acronym})`, filterValue: name },
    datasets: [{ dataset: id(6) }],
    blocks: [{ id: "title", type: "AgencyPickerTitle", props: { pageBanner: { pageBannerTheme: "PURPLE" } } }],
  });
await agency(10, "tide-office", "Tide Office", "TO");
await agency(11, "buoy-bureau", "Buoy Bureau", "BB");
await agency(12, "lighthouse-service", "Lighthouse Service", "LS");

const article = (n: number, slug: string, name: string, type: string) =>
  put("explanser-page", n, {
    title: `What is the ${name}?`,
    titleHtml: `What is the <span id='page-selector'>${name}</span>?`,
    path: `/explainers/harbor-article/${slug}`,
    question: id(3),
    category: id(1),
    indexable: true,
    pickerJson: { displayName: name, filterValue: slug, type },
    blocks: [{ id: "title", type: "AnyPickerTitle", props: { pickerType: "Articles" } }],
  });
await article(20, "10", "10th Article", "Article");
await article(21, "2", "2nd Article", "Article");
await article(22, "1", "1st Article", "Article");
await article(23, "all", "All articles", "All");

await put("geo-location", 30, { name: "Port Wren", type: "County", typeDisplayName: "County", slug: "port-wren" });
await put("geo-location", 31, { name: "Gull Bay", type: "County", typeDisplayName: "County", slug: "gull-bay" });
await put("answer-page", 32, { title: "How many boats are moored in Gull Bay?", path: "/answers/moorings/gull-bay", question: id(2), category: id(1), geoLocation: id(31), indexable: true, blocks: [] });
await put("answer-page", 33, {
  title: "How many boats are moored in Port Wren?",
  path: "/answers/moorings/port-wren",
  question: id(2),
  category: id(1),
  geoLocation: id(30),
  indexable: true,
  datasets: [{ dataset: id(6) }, { dataset: id(7) }],
  blocks: [
    { id: "updated", type: "UpdatedDate", props: {} },
    {
      id: "more",
      type: "CollapsibleSection",
      props: { expandText: "Test your skills", collapseText: "Hide the quiz" },
      slots: {
        children: [
          {
            id: "quiz",
            type: "Quiz",
            props: {
              question: doc("How many knots is a fast tide?"),
              options: ["A. Two", "B. Six", "C. Ten"],
              answer: "B. Six",
              errorText: doc("Not quite."),
            },
          },
        ],
      },
    },
    { id: "card", type: "GeoPickerCard", props: {} },
  ],
});
await db.close();
