import { expect, test } from "bun:test";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb } from "@cms/core/testing";
import config from "../cms.config";
import migrations from "../migrations";
import { SEASON_CHANGE, menuId, seedRestaurants } from "../src/seed";
import { createLibrary } from "../src/server/media";

// DEMO-FOOD-7: the seasonal menu switch. The spring menu is published and the winter menu unpublished by the
// scheduler at the change of season, and the menus page, which lists what is on, follows.
test("DEMO-FOOD-7: at the change of season the spring menu goes up and the winter menu comes down", async () => {
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const cms = createCms({ config, db: raw, migrations });
  await seedRestaurants(cms, createLibrary(cms, `.data/media/test-${process.pid}`));
  const onMenus = async () => {
    const { page } = await cms.fetchPage("/menus");
    const list = page!.blocks.find((block) => block.type === "MenuLinks")!;
    return (list.props.menus as { items: { title: string }[] }).items.map((menu) => menu.title);
  };
  try {
    expect((await cms.scheduled()).map((item) => [item.entry, item.action, item.at]).sort((a, b) => a[0]!.localeCompare(b[0]!))).toEqual([
      [menuId("spring-tasting"), "publish", new Date(SEASON_CHANGE).toISOString()],
      [menuId("winter-tasting"), "unpublish", new Date(SEASON_CHANGE).toISOString()],
    ].sort((a, b) => a[0]!.localeCompare(b[0]!)));
    expect((await cms.fetchPage("/menus/spring-tasting")).page).toBeNull();
    expect(await onMenus()).toContain("Winter tasting menu");

    expect(await cms.runScheduled(new Date(Date.parse(SEASON_CHANGE) - 1000))).toEqual([]);
    const done = await cms.runScheduled(new Date(SEASON_CHANGE));
    expect(done.map((item) => [item.action, item.ok]).sort()).toEqual([["publish", true], ["unpublish", true]]);
    expect((await cms.fetchPage("/menus/spring-tasting")).page?.fields.title).toBe("Spring tasting menu");
    expect((await cms.fetchPage("/menus/winter-tasting")).page).toBeNull();
    expect(await onMenus()).toContain("Spring tasting menu");
    expect(await onMenus()).not.toContain("Winter tasting menu");
  } finally {
    await raw.close();
  }
}, 120_000);
