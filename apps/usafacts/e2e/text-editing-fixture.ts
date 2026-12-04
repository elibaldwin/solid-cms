// Invented content for editing a text in place (SAME-5, RING-1, RING-2): a text with an empty heading above its words and
// a blank line, and a dropdown list whose second answer has a blank line and a list. Nothing here is from the export.
// "bun e2e/text-editing-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
export const TEXT_PAGE = `t${"1".padStart(31, "0")}`;
const said = (words: string) => ({ type: "paragraph", content: [{ type: "text", text: words }] });
const data = {
  title: "Reaching the reef",
  path: "/reaching-the-reef",
  blocks: [
    { id: "steps", type: "RichText", props: { body: { type: "doc", content: [{ type: "heading", attrs: { level: 3 } }, said("Take the boat from the harbor."), { type: "paragraph" }, said("Then swim to the buoy.")] } } },
    {
      id: "depths",
      type: "Accordion List",
      props: {
        items: [
          { title: "What is the reef?", content: { type: "doc", content: [said("A ridge of coral.")] } },
          { title: "How deep is it?", content: { type: "doc", content: [said("About ten metres."), { type: "paragraph" }, { type: "bulletList", content: [{ type: "listItem", content: [said("At low tide")] }, { type: "listItem", content: [said("At high tide")] }] }] } },
        ],
      },
    },
  ],
};
if (import.meta.main) {
  if (await cms.get(TEXT_PAGE)) await cms.save(TEXT_PAGE, data);
  else await cms.create("basic-page", data, { id: TEXT_PAGE });
  await cms.publish(TEXT_PAGE);
  await db.close();
}
