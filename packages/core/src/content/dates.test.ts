import { expect, test } from "bun:test";
import { dayAsSiteMidnight, pickedDay, siteDate, siteDay, siteYear, zoneLabel, zoneMidnight } from "./dates";

const LA = "America/Los_Angeles";
const short: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };

test("TZ-3: midnight UTC, or on the hour from 04:00 to 08:00 UTC, is a day, stored as midnight in the site's zone; a real time stays", () => {
  expect(pickedDay("2026-03-02T00:00:00.000Z")).toBe("2026-03-02");
  expect(pickedDay("2026-03-02T08:00:00.000Z")).toBe("2026-03-02");
  expect(pickedDay("2026-07-02T04:00:00.000Z")).toBe("2026-07-02");
  expect(pickedDay("2026-03-02T09:00:00.000Z")).toBeUndefined();
  expect(pickedDay("2026-03-02T05:30:00.000Z")).toBeUndefined();
  expect(pickedDay("2026-03-02T03:00:00.000Z")).toBeUndefined();
  // Winter and summer: Pacific midnight is 08:00 and 07:00 UTC.
  expect(dayAsSiteMidnight("2026-03-02T00:00:00.000Z", LA)).toBe("2026-03-02T08:00:00.000Z");
  expect(dayAsSiteMidnight("2026-07-02T05:00:00.000Z", LA)).toBe("2026-07-02T07:00:00.000Z");
  expect(dayAsSiteMidnight("2026-07-02T17:42:00.000Z", LA)).toBe("2026-07-02T17:42:00.000Z");
  expect(dayAsSiteMidnight("2026-03-02T00:00:00.000Z", undefined)).toBe("2026-03-02T00:00:00.000Z");
  // The day the clocks change.
  expect(zoneMidnight("2026-03-08", LA)).toBe("2026-03-08T08:00:00.000Z");
  expect(zoneMidnight("2026-11-01", LA)).toBe("2026-11-01T07:00:00.000Z");
});

test("TZ-2: a date is written and given as the day it is in the site's zone; a day is that day; with no zone, UTC", () => {
  const evening = "2026-12-02T03:30:00.000Z";
  expect(siteDate(evening, LA, short)).toBe("Dec 1, 2026");
  expect(siteDay(evening, LA)).toBe("2026-12-01");
  expect(siteDate(evening, undefined, short)).toBe("Dec 2, 2026");
  expect(siteDate("2026-12-02", LA, short)).toBe("Dec 2, 2026");
  expect(siteDay("2026-12-02", LA)).toBe("2026-12-02");
  expect(siteDate("not a date", LA, short)).toBeUndefined();
  expect(siteYear(LA, new Date("2027-01-01T05:00:00.000Z"))).toBe(2026);
  expect(siteYear(undefined, new Date("2027-01-01T05:00:00.000Z"))).toBe(2027);
});

test("TZ-1: a zone is named with its offset on the date given", () => {
  expect(zoneLabel(new Date("2026-12-02T12:00:00Z"), LA)).toBe("Pacific time (UTC−8)");
  expect(zoneLabel(new Date("2026-07-02T12:00:00Z"), LA)).toBe("Pacific time (UTC−7)");
  expect(zoneLabel(new Date("2026-07-02T12:00:00Z"), "Asia/Kolkata")).toBe("India Standard time (UTC+5:30)");
});
