// Invented content for the answer page's components (COMP-1 to COMP-3, PICK-1, QUIET-3): a table with two tabs, more rows
// than it shows and a row naming another place, a dropdown list, an A/B test, the chat entry and a group. Nothing here
// is from the export.
// "bun e2e/components-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `c${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const text = (words: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words }] }] });
const source = { agencyName: "Reef Survey Office", sourceName: "Spring dive counts", datasetName: "Fish by place" };

await put("category", 1, { name: "Reefs", url: "/topics/reefs" });
await put("question", 2, { shortName: "Fish", question: "How many fish are on the reef?", category: id(1) });
await put("geo-location", 3, { name: "Coral Point", type: "State", slug: "coral-point" });
await put("geo-location", 4, { name: "Kelp Cove", type: "State", slug: "kelp-cove", alternateNames: ["Kelp Harbor"] });
await put("answer-page", 5, { title: "How many fish are in Kelp Cove?", path: "/answers/reef/kelp-cove", question: id(2), category: id(1), geoLocation: id(4), blocks: [] });
await put("answer-page", 6, {
  title: "How many fish are in Coral Point?",
  path: "/answers/reef/coral-point",
  question: id(2),
  category: id(1),
  geoLocation: id(3),
  blocks: [
    {
      id: "counts",
      type: "Table",
      props: {
        maxRows: 2,
        tableContent: {
          title: "Fish counted, by place",
          tabs: [
            {
              tabTitle: "Most",
              tabDescription: "Counted in spring",
              headers: ["Place", "Fish"],
              rows: [
                { title: "Kelp Cove", value: "1,200", details: "Counted from boats" },
                { title: "Coral Point", value: "900" },
                { title: "Shell Isle", value: "300" },
              ],
              sources: [source],
            },
            { tabTitle: "Fewest", rows: [{ title: "Sand Flats", value: "40" }, { title: "Kelp Harbor", value: "60" }], sources: [source] },
          ],
        },
      },
    },
    { id: "faq", type: "Accordion List", props: { items: [{ title: "How are fish counted?", content: text("Divers count them along a line.") }] } },
    {
      id: "test",
      type: "ABTestWrapper",
      props: { featureFlag: "Reef_Test", controlKey: "control", variantKey: "variant" },
      slots: {
        control: [{ id: "control-text", type: "RichText", props: { body: text("The control's words.") } }],
        variant: [{ id: "variant-text", type: "RichText", props: { body: text("The variant's words.") } }],
      },
    },
    { id: "chat", type: "PCMEntry", props: { title: "Ask the data", question: "How many fish live here?" } },
    { id: "group", type: "Group", props: {}, slots: { children: [{ id: "line", type: "Divider", props: { color: "Hairline on grey" } }] } },
  ],
});
// NOTES-2: a note on the words that end a paragraph, and on words inside one.
await put("answer-page", 7, {
  title: "Where do the fish rest?",
  path: "/answers/reef/rest",
  question: id(2),
  category: id(1),
  geoLocation: id(3),
  blocks: [{ id: "noted", type: "RichText", props: { body: text("The fish rest on the reef shelf at night"), annotations: [{ target: "reef shelf", content: text("A ledge of coral.") }] } }],
});
await db.close();
