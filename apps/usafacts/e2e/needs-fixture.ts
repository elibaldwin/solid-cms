// Invented content for the data-needs browser test (NEEDS-3): a question, two locations, two answer pages of it,
// one with blocks that read the page's queries and a newsletter's nested reference. Nothing here is from the export.
// "bun e2e/needs-fixture.ts <database url>" makes it; with "rename" after the url, the newsletter gets a new title.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url, action] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
// Shared, so that the server's cached pages hear the publish.
const cms = createCms({ config, db, shareInvalidations: true });
await cms.listening;
const id = (n: number) => `e${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
if (action === "rename") await put("newsletter-configuration", 7, { title: "The storm letter", listKey: "rain", description: "Weekly rain." });
else {
  await put("category", 1, { name: "Weather", url: "/topics/weather" });
  await put("geo-location", 5, { name: "Cook County, IL", type: "County", slug: "cook" });
  await put("geo-location", 6, { name: "Smallville", type: "City", slug: "smallville" });
  await put("newsletter-configuration", 7, { title: "The rain letter", listKey: "rain", description: "Weekly rain." });
  await put("question", 8, { shortName: "Rain", question: "How much rain?", category: id(1) });
  const answer = (n: number, path: string, geo: number, blocks: unknown[] = []) => put("answer-page", n, { title: `Rain in ${path}`, path, question: id(8), category: id(1), geoLocation: id(geo), indexable: true, blocks });
  await answer(10, "/answers/rain/smallville", 6);
  await answer(9, "/answers/rain/cook", 5, [
    { id: "builder-1", type: "GeoPickerTitle", props: {} },
    { id: "builder-2", type: "InlineNewsletter", props: { listId: "rain-list", emailList: { listKey: "rain", reference: id(7) } } },
  ]);
}
// Give the notification a moment to leave before the connection closes.
await Bun.sleep(200);
await db.close();
