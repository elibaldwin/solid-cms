import { renderToString } from "@solidjs/web";
import { expect, test } from "vitest";
import { Image } from "./Image";

const html = (view: () => unknown) => renderToString(view as never).replace(/<!--.*?-->/g, "").replace(/ _hk="[^"]*"/g, "");

test("MEDIA-2: on the server, a remote image is a plain lazy <img> at its known size with no resized copies; a library image keeps its variants", () => {
  const remote = html(() => <Image asset={{ url: "https://charts.example.org/rain.png", width: 640, height: 400, alt: "Rain by month" }} />);
  expect(remote).toContain('src="https://charts.example.org/rain.png"');
  expect(remote).toContain('width="640"');
  expect(remote).toContain('height="400"');
  expect(remote).toContain('loading="lazy"');
  expect(remote).toContain('alt="Rain by month"');
  expect(remote).not.toContain("srcset");
  // Even one with no size known is shown, as it is.
  expect(html(() => <Image asset={{ url: "https://charts.example.org/rain.png" }} />)).toContain('src="https://charts.example.org/rain.png"');

  const library = html(() => <Image asset={{ url: "/media/a1/harbor.jpg", width: 1600, height: 1000, mime: "image/jpeg", storageKey: "a1/harbor.jpg" }} />);
  expect(library).toContain("srcset=");
  expect(library).toContain("/media/a1/harbor.jpg?w=320&amp;fm=webp 320w");
});
