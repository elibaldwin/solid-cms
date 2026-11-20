import { expect, test } from "bun:test";
import { openStatus, type Hours } from "../src/hours";

// DEMO-FOOD-5: "open now" from structured hours, in the restaurants' time zone, with holidays.
const wharf: Hours[] = [
  { day: "fri", opens: "17:00", closes: "22:30", service: "Dinner" },
  { day: "sat", opens: "10:00", closes: "14:00", service: "Brunch" },
  { day: "sat", opens: "17:00", closes: "22:30", service: "Dinner" },
  { day: "mon", opens: "17:00", closes: "22:00", service: "Dinner" },
];
// 2027-01-16 is a Saturday. New York is five hours behind UTC in January.
const at = (local: string) => new Date(`${local}-05:00`);

test("DEMO-FOOD-5: open, between services, after closing, and on a holiday", () => {
  expect(openStatus(wharf, [], at("2027-01-16T11:15:00"))).toEqual({ open: true, text: "Open now, until 2 pm" });
  expect(openStatus(wharf, [], at("2027-01-16T15:00:00"))).toEqual({ open: false, text: "Closed now, opens today at 5 pm" });
  expect(openStatus(wharf, [], at("2027-01-16T22:29:00"))).toEqual({ open: true, text: "Open now, until 10:30 pm" });
  // After Saturday dinner the next opening is Monday: Sunday has no hours in this list.
  expect(openStatus(wharf, [], at("2027-01-16T23:00:00"))).toEqual({ open: false, text: "Closed now, opens Monday at 5 pm" });
  expect(openStatus(wharf, [], at("2027-01-15T09:00:00"))).toEqual({ open: false, text: "Closed now, opens today at 5 pm" });
  // A holiday closes a day the hours say is open, and a special day has hours of its own.
  const holidays = [
    { date: "2027-01-16", label: "Staff party", closed: true },
    { date: "2027-01-18", label: "Holiday", closed: false, opens: "12:00", closes: "16:00" },
  ];
  expect(openStatus(wharf, holidays, at("2027-01-16T11:15:00"))).toEqual({ open: false, text: "Closed now, opens Monday at noon" });
  expect(openStatus(wharf, holidays, at("2027-01-18T13:00:00"))).toEqual({ open: true, text: "Open now, until 4 pm" });
  expect(openStatus(wharf, holidays, at("2027-01-17T09:00:00"))).toEqual({ open: false, text: "Closed now, opens tomorrow at noon" });
  expect(openStatus([], [], at("2027-01-17T09:00:00"))).toEqual({ open: false, text: "Closed for now" });
});
