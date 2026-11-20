import { expect, test } from "bun:test";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb } from "@cms/core/testing";
import config from "../cms.config";
import migrations from "../migrations";
import { SCHEDULED_UPDATE, articleId, seedNews } from "../src/seed";
import { createLibrary } from "../src/server/media";

// DEMO-NEWS-5: scheduled publishing of articles. An update to a story is written ahead as its draft and goes out by
// itself at its time; until then readers see the story as it was.
test("DEMO-NEWS-5: an update written ahead publishes itself at its time", async () => {
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const cms = createCms({ config, db: raw, migrations });
  await seedNews(cms, createLibrary(cms, `.data/media/test-${process.pid}`));
  try {
    const id = articleId(SCHEDULED_UPDATE.section, SCHEDULED_UPDATE.slug);
    const path = `/${SCHEDULED_UPDATE.section}/${SCHEDULED_UPDATE.slug}`;
    const [scheduled] = await cms.scheduled({ entry: id });
    expect(scheduled).toMatchObject({ action: "publish", error: null });
    const due = new Date(scheduled!.at);
    expect(due.getTime()).toBeGreaterThan(Date.now());
    const before = await cms.fetchPage(path);
    expect(before.page?.fields.updateNote).toBeUndefined();

    expect(await cms.runScheduled(new Date(due.getTime() - 1000))).toEqual([]);
    expect((await cms.runScheduled(due)).map((item) => [item.entry, item.ok])).toEqual([[id, true]]);
    const after = await cms.fetchPage(path);
    expect(after.page?.fields.updateNote).toBe(SCHEDULED_UPDATE.note);
    expect(JSON.stringify(after.page?.fields.body)).toContain("signed from both ends");
    expect(await cms.scheduled({ entry: id })).toEqual([]);
  } finally {
    await raw.close();
  }
}, 120_000);
