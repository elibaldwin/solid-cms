import { expect, test } from "bun:test";
import { lengthFromPage, turnedAway } from "./video-lengths";
import { formatLength, youtubeId } from "./video-length";

test("DUR-1: a length is written as the live site writes it, minutes and seconds, hours from an hour, nothing for none", () => {
  expect([formatLength(573), formatLength(59), formatLength(3725), formatLength(0), formatLength(Number.NaN)]).toEqual(["9:33", "0:59", "1:02:05", "", ""]);
});

test("DUR-1: a YouTube video is found by its id, in any of its addresses", () => {
  expect(["https://www.youtube.com/watch?v=abcdefghijk", "https://youtu.be/abcdefghijk?t=4", "https://www.youtube.com/watch?feature=x&v=abcdefghijk", "abcdefghijk"].map(youtubeId)).toEqual(Array(4).fill("abcdefghijk"));
  expect([youtubeId("https://vimeo.com/123456"), youtubeId(undefined)]).toEqual([undefined, undefined]);
});

test("DUR-3: the length is read from what the watch page states, and a consent or unusual-traffic page is told apart", () => {
  expect(lengthFromPage('<meta itemprop="duration" content="PT9M33S">')).toBe(573);
  expect(lengthFromPage('<meta itemprop="duration" content="PT1H2M5S">')).toBe(3725);
  expect(lengthFromPage('{"videoDetails":{"lengthSeconds":"61"}}')).toBe(61);
  expect(lengthFromPage("<html></html>")).toBeUndefined();
  expect(turnedAway("https://consent.youtube.com/m?continue=x", "")).toBe(true);
  expect(turnedAway("", "Our systems have detected unusual traffic from your computer network.")).toBe(true);
  expect(turnedAway("", '<meta itemprop="duration" content="PT9M33S">')).toBe(false);
});
