import { expect, test } from "bun:test";
import { instrument } from "@cms/core";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb, PAGE_READ_STEPS } from "@cms/core/testing";
import config from "../cms.config";
import migrations from "../migrations";
import { startReservations } from "../reservations/server";
import { seedRestaurants } from "../src/seed";
import { mediaLibrary } from "@cms/host/site";

// DEMO-FOOD-1 and 3: the model, and free tables read like the store's prices: every page reads in the same number of database round trips
// and at most one call to the reservation service, however many restaurants it shows tables for.
test("DEMO-FOOD-1 and 3: the content model, and the same round trips and one reservation call per page", async () => {
  const service = startReservations(0);
  process.env.RESERVATIONS_URL = `http://localhost:${service.port}`;
  const { reservationsSource } = await import("../src/server/reservations");
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const { db, log } = instrument(raw);
  const cms = createCms({ config, db, migrations, sources: { reservations: reservationsSource } });
  await seedRestaurants(cms, mediaLibrary(cms, `.data/media/test-${process.pid}`));
  try {
    const count = async (type: string) => ((await cms.find(type, { select: { title: true }, limit: 500 })) as unknown[]).length;
    expect(await count("location")).toBe(3);
    expect(await count("foodMenu")).toBe(6);
    expect(await count("dish")).toBeGreaterThanOrEqual(75);
    expect(await count("event")).toBeGreaterThanOrEqual(6);
    expect(await count("pressMention")).toBeGreaterThanOrEqual(6);

    const calls = async () => ((await (await fetch(`${process.env.RESERVATIONS_URL}/stats`)).json()) as { availability: number }).availability;
    for (const [path, expected] of [["/reserve/time", 1], ["/locations/mill", 1], ["/", 0], ["/menus/wharf-dinner", 0], ["/our-story", 0]] as const) {
      const before = await calls();
      log.reset();
      const { page, deps } = await cms.fetchPage(path);
      expect(page, path).not.toBeNull();
      expect(log.count, path).toBe(PAGE_READ_STEPS);
      expect((await calls()) - before, path).toBe(expected);
      expect(deps.some((dep) => dep.startsWith("external:reservations:")), path).toBe(expected > 0);
    }
    // The step that lists every restaurant has every restaurant's tables, from that one call.
    const { page } = await cms.fetchPage("/reserve/time");
    const step = page!.blocks.find((block) => block.type === "Reservation")!;
    const places = (step.props.locations as { items: { availability: { location: string; days: unknown[] } }[] }).items;
    expect(places.map((place) => place.availability.location).sort()).toEqual(["mill", "point", "wharf"]);
    expect(places.every((place) => place.availability.days.length > 0)).toBe(true);
  } finally {
    await raw.close();
    await service.stop(true);
  }
}, 120_000);
