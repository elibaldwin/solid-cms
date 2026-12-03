import { render } from "@solidjs/web";
import { expect, test } from "vitest";
import { Image } from "./Image";

function mount(view: () => unknown) {
  const root = document.createElement("div");
  const dispose = render(view as never, root);
  return { img: root.querySelector("img"), root, dispose };
}

const photo = { url: "/media/a1/harbor.jpg", width: 1600, height: 1000, alt: "The harbor", mime: "image/jpeg", focalX: 0.2, focalY: 0.7, storageKey: "a1/harbor.jpg" };

test("PLAT-3: an uploaded image gets a srcset, sizes, and the width and height that reserve its space", () => {
  const { img, dispose } = mount(() => <Image asset={photo} sizes="(min-width: 768px) 50vw, 100vw" />);
  // At its own size a JPEG is the stored file (PIX-2).
  expect(img?.getAttribute("src")).toBe("/media/a1/harbor.jpg");
  expect(img?.getAttribute("srcset")?.split(", ")).toEqual([...[320, 480, 640, 768, 1024, 1280].map((width) => `/media/a1/harbor.jpg?w=${width}&fm=webp ${width}w`), "/media/a1/harbor.jpg 1600w"]);
  expect(img?.getAttribute("sizes")).toBe("(min-width: 768px) 50vw, 100vw");
  expect([img?.getAttribute("width"), img?.getAttribute("height")]).toEqual(["1600", "1000"]);
  expect(img?.getAttribute("alt")).toBe("The harbor");
  expect(img?.getAttribute("loading")).toBe("lazy");
  dispose();
});

test("PLAT-3: a crop names its shape and the focal point, and reserves the cropped shape", () => {
  const { img, dispose } = mount(() => <Image asset={photo} ratio="1:1" alt="" loading="eager" />);
  // A square from 1600 by 1000 has 1000 pixels a side: all of them, asked for at the next listed width up (PIX-1).
  expect(img?.getAttribute("src")).toBe("/media/a1/harbor.jpg?w=1024&ar=1x1&f=20-70&fm=webp");
  expect([img?.getAttribute("width"), img?.getAttribute("height")]).toEqual(["1000", "1000"]);
  expect(img?.getAttribute("alt")).toBe("");
  expect(img?.getAttribute("loading")).toBe("eager");
  expect(img?.style.objectFit).toBe("");
  dispose();
});

test("PLAT-3: an asset that can't be resized is shown as it is, and cropped by the browser around the same point", () => {
  const svg = { url: "/demo/mug.svg", width: 120, height: 90, alt: "A blue mug", mime: "image/svg+xml", focalX: 0.2, focalY: 0.7 };
  const plain = mount(() => <Image asset={svg} />);
  expect(plain.img?.getAttribute("src")).toBe("/demo/mug.svg");
  expect(plain.img?.hasAttribute("srcset")).toBe(false);
  expect(plain.img?.hasAttribute("sizes")).toBe(false);
  expect([plain.img?.getAttribute("width"), plain.img?.getAttribute("height")]).toEqual(["120", "90"]);
  plain.dispose();

  const cropped = mount(() => <Image asset={svg} ratio="16:9" />);
  expect(cropped.img?.style.aspectRatio).toBe("16 / 9");
  expect(cropped.img?.style.objectFit).toBe("cover");
  expect(cropped.img?.style.objectPosition).toBe("20% 70%");
  cropped.dispose();

  const none = mount(() => <Image asset={undefined} />);
  expect(none.root.innerHTML).not.toContain("<img");
  none.dispose();
});
