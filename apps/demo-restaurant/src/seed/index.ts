import { regionBlock, regionFragmentId } from "@cms/core";
import type { Block, RichTextDoc } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { menus } from "./content/menus";
import { contact, events, giftCards, home, locations, press, privateDining, seasonalPromos, story } from "./content/world";
import { photoAlt, photoCredits } from "./photos";

export const locationId = (slug: string) => `location-${slug}`;
export const menuId = (slug: string) => `menu-${slug}`;
export const dishId = (slug: string) => `dish-${slug}`;
/** DEMO-FOOD-7: when the spring menu replaces the winter one, at the Wharf, on the first morning of spring. */
export const SEASON_CHANGE = "2027-03-20T14:00:00Z";
const photoId = (name: string) => `photo-${name}`;

const doc = (paragraphs: string[]): RichTextDoc => ({ type: "doc", content: paragraphs.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });
let blockCount = 0;
type Styles = NonNullable<Block["styles"]>;
const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"], styles?: Styles): Block => ({ id: `n${(blockCount++).toString(36)}`, type, props, ...(slots ? { slots } : {}), ...(styles ? { styles } : {}) });
const link = (ref: string) => ({ type: "internal" as const, ref });
const token = (name: string) => ({ token: name });
const raw = (value: string) => ({ raw: value });

/** A section band, as an editor styles one: its own background and padding, more of it on wider screens. */
const band = (children: Block[], tone: "sand" | "brine" | "none" = "sand"): Block =>
  block("Box", { element: "section" }, { children }, {
    "": { padding: token("spacing.6"), "border-radius": token("radius.lg"), ...(tone === "none" ? {} : { "background-color": token(tone === "sand" ? "color.sand" : "color.brine") }), ...(tone === "brine" ? { color: token("color.on-brine") } : {}) },
    md: { padding: token("spacing.12") },
    lg: { padding: token("spacing.16") },
  });
const stack = (children: Block[], gap = 4, styles?: Styles) => block("Stack", { gap: token(`spacing.${gap}`) }, { children }, styles);
const columns = (count: number, children: Block[], minWidth = "16rem", gap = 8) => block("Columns", { columns: count, minWidth, gap: token(`spacing.${gap}`) }, { children });
const heading = (text: string, level = "2", styles?: Styles) => block("Heading", { text, level }, undefined, styles);
const text = (value: string, styles?: Styles) => block("Text", { text: value }, undefined, styles);
const button = (label: string, to: string, variant = "primary") => block("Button", { label, to: link(to), variant });
const image = (photo: string, shape = "4:3", sizes?: string) => block("Image", { image: photoId(photo), shape, ...(sizes ? { sizes } : {}) });
const lede: Styles = { "": { "font-size": token("text.lg"), "max-width": token("size.text") }, lg: { "font-size": token("text.xl") } };

/**
 * Saltgrass Kitchen's content: three restaurants, six menus of 80 dishes, events, press, and pages composed in the
 * editor from layout blocks. Free tables are not here: they are the reservation service's (reservations/).
 */
export async function seedRestaurants(cms: Cms, assets: AssetLibrary): Promise<void> {
  blockCount = 0;
  // Created once and published; a second put of the same id saves the new content over it.
  const made = new Set<string>();
  const put = async (type: string, id: string, data: Record<string, unknown>) => {
    if (made.has(id)) await cms.save(id, data);
    else await cms.create(type, data, { id });
    made.add(id);
    await cms.publish(id);
  };

  const folder = fileURLToPath(new URL("../../assets/photos/", import.meta.url));
  for (const name of (await readdir(folder)).filter((file) => file.endsWith(".jpg")).sort()) {
    const key = name.replace(/\.jpg$/, "");
    await assets.upload({ name, data: new Uint8Array(await readFile(folder + name)) }, { id: photoId(key), folder: "Photos", alt: photoAlt[key] ?? "" });
    await assets.update(photoId(key), { credit: photoCredits[key], license: "CC0 1.0" });
  }

  // Dishes, the sections that list them, then the restaurants and their menus.
  for (const menu of menus) {
    for (const section of menu.sections) {
      for (const dish of section.dishes) {
        await put("dish", dishId(dish.slug), { title: dish.name, description: dish.description, price: dish.price, dietary: dish.dietary, soldOut: dish.soldOut ?? false, ...(dish.photo ? { photo: photoId(dish.photo) } : {}) });
      }
      await put("menuSection", `section-${menu.slug}-${section.slug}`, { title: section.title, ...(section.note ? { note: section.note } : {}), dishes: section.dishes.map((dish) => dishId(dish.slug)) });
    }
  }

  // Every page first, empty, so links between them can be made in any order; each is filled in below.
  const pages: [string, string, string][] = [
    ["page-home", "/", "Saltgrass Kitchen"],
    ["page-reserve", "/reserve", "Book a table"],
    ["page-reserve-time", "/reserve/time", "Choose a time"],
    ["page-reserve-details", "/reserve/details", "Your details"],
    ["page-reserve-confirmed", "/reserve/confirmed", "See you soon"],
    ["page-locations", "/locations", "Our restaurants"],
    ["page-menus", "/menus", "Menus"],
    ["page-events", "/events", "Events"],
    ["page-press", "/press", "Press"],
    ["page-contact", "/contact", "Contact"],
    ["page-private-dining", "/private-dining", "Private dining"],
    ["page-gift-cards", "/gift-cards", "Gift cards"],
    ["page-story", "/our-story", story.title],
  ];
  for (const [id, path, title] of pages) await put("landing", id, { title, path, blocks: [] });

  // The seasonal promo: one fragment, placed on several pages with its own headline, photo and link each time.
  await put("fragment", "frag-seasonal", {
    name: "Seasonal promo",
    blocks: [
      {
        id: "promo",
        type: "Box",
        props: { element: "aside" },
        styles: { "": { "background-color": token("color.brine"), color: token("color.on-brine"), "border-radius": token("radius.lg"), overflow: raw("hidden") } },
        slots: {
          children: [
            {
              id: "promocolumns",
              type: "Columns",
              props: { columns: 2, minWidth: "18rem", gap: token("spacing.6") },
              slots: {
                children: [
                  { id: "promophoto", type: "Image", props: { image: photoId("tart"), shape: "4:3", sizes: "(min-width: 720px) 38rem, 100vw" } },
                  {
                    id: "promotext",
                    type: "Stack",
                    props: { gap: token("spacing.4"), align: "start" },
                    styles: { "": { padding: token("spacing.6") }, md: { padding: token("spacing.8"), "align-self": raw("center") } },
                    slots: {
                      children: [
                        { id: "promoeyebrow", type: "Text", props: { text: "This season" }, styles: { "": { "text-transform": raw("uppercase"), "letter-spacing": raw("0.12em"), "font-size": token("text.xs"), "font-weight": raw("600") } } },
                        { id: "promoheading", type: "Heading", props: { text: "The winter tasting menu", level: "2" } },
                        { id: "promowords", type: "Text", props: { text: "Seven courses from the coast in its quietest season." } },
                        { id: "promolink", type: "Button", props: { label: "See the events", to: link("page-events"), variant: "secondary" }, styles: { "": { color: token("color.on-brine"), "border-color": token("color.on-brine") } } },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    ],
    params: [
      { block: "promoheading", prop: "text", label: "Headline" },
      { block: "promowords", prop: "text", label: "Words" },
      { block: "promophoto", prop: "image", label: "Photo" },
      { block: "promolink", prop: "label", label: "Link text" },
      { block: "promolink", prop: "to", label: "Link to" },
    ],
  });
  // A seasonal menu comes and goes on a schedule, so nothing links to one by name: the menus page lists what is on.
  const pageFor = (path: string) => ({ "/menus/winter-tasting": "page-menus", "/events": "page-events", "/private-dining": "page-private-dining", "/gift-cards": "page-gift-cards" })[path] ?? "page-home";
  const promo = (index: number): Block => {
    const each = seasonalPromos[index % seasonalPromos.length]!;
    return block("Fragment", {
      fragment: "frag-seasonal",
      overrides: {
        promoheading: { type: "Heading", props: { text: each.headline } },
        promowords: { type: "Text", props: { text: each.text } },
        promophoto: { type: "Image", props: { image: photoId(each.photo) } },
        promolink: { type: "Button", props: { label: each.linkText, to: link(pageFor(each.link)) } },
      },
    });
  };

  const galleryFor: Record<string, string[]> = { wharf: ["dining-room", "oysters", "harbor", "kitchen-pass"], mill: ["mill", "bar", "bread", "chef"], point: ["dunes", "terrace", "fish-and-chips", "ice-cream"] };
  const heroFor: Record<string, string> = { wharf: "harbor", mill: "mill", point: "dunes" };
  for (const place of locations) {
    await put("location", locationId(place.slug), { title: place.name, path: `/locations/${place.slug}`, tagline: place.tagline, town: place.town, street: place.street, postcode: place.postcode, phone: place.phone, email: place.email, about: doc(place.about), photo: photoId(heroFor[place.slug]!), photos: galleryFor[place.slug]!.map(photoId), map: place.map, hours: place.hours, exceptions: place.exceptions, availability: place.slug, blocks: [] });
  }
  for (const menu of menus) {
    await put("foodMenu", menuId(menu.slug), { title: menu.title, path: `/menus/${menu.slug}`, location: locationId(menu.location), service: menu.service, intro: menu.intro, sections: menu.sections.map((section) => `section-${menu.slug}-${section.slug}`), blocks: [block("MenuBoard")] });
  }
  // Each restaurant's page, as an editor arranged it: open now, its menus and a booking button, the room, a promo.
  for (const [index, place] of locations.entries()) {
    const own = menus.filter((menu) => menu.location === place.slug && menu.service !== "seasonal");
    await put("location", locationId(place.slug), {
      title: place.name, path: `/locations/${place.slug}`, tagline: place.tagline, town: place.town, street: place.street, postcode: place.postcode, phone: place.phone, email: place.email, about: doc(place.about), photo: photoId(heroFor[place.slug]!), photos: galleryFor[place.slug]!.map(photoId), map: place.map, hours: place.hours, exceptions: place.exceptions, availability: place.slug,
      blocks: [
        block("OpenNow", { location: locationId(place.slug) }),
        block("Stack", { direction: "row", gap: token("spacing.3"), wrap: true }, { children: [button("Book a table", "page-reserve"), ...own.map((menu) => button(menu.title, menuId(menu.slug), "secondary"))] }),
        block("Gallery", { heading: `Inside ${place.name}`, photos: galleryFor[place.slug]!.map(photoId) }),
        promo(index + 1),
      ],
    });
  }

  // The spring menu is written ahead as a draft. At the change of season the scheduler publishes it and takes the
  // winter menu down, in the same minute.
  const spring = [
    { slug: "spring-peas", name: "Peas and ricotta", description: "First peas, sheep's milk ricotta, mint, lemon oil", price: 0, dietary: ["vegetarian", "gluten-free"] as const },
    { slug: "spring-halibut", name: "Halibut, ramps", description: "Line-caught halibut, ramp butter, new potatoes", price: 0, dietary: ["gluten-free"] as const },
    { slug: "spring-lamb", name: "Hollin Farm lamb", description: "Lamb loin, spring onions, salsa verde, flatbread", price: 0, dietary: ["dairy-free"] as const },
    { slug: "spring-rhubarb", name: "Rhubarb and custard", description: "Roasted rhubarb, vanilla custard, oat crumble", price: 0, dietary: ["vegetarian", "nut-free"] as const },
  ];
  for (const dish of spring) await put("dish", dishId(dish.slug), { title: dish.name, description: dish.description, price: dish.price, dietary: [...dish.dietary], soldOut: false });
  await put("menuSection", "section-spring-tasting-courses", { title: "The menu", note: "Four courses, $85 a person; $45 more with wine.", dishes: spring.map((dish) => dishId(dish.slug)) });
  await cms.create("foodMenu", { title: "Spring tasting menu", path: "/menus/spring-tasting", location: locationId("wharf"), service: "seasonal", intro: "Four courses from the first weeks of spring, at the Wharf from the equinox until the peas run out.", sections: ["section-spring-tasting-courses"], blocks: [block("MenuBoard")] }, { id: menuId("spring-tasting") });
  await cms.schedule(menuId("spring-tasting"), "publish", SEASON_CHANGE);
  await cms.schedule(menuId("winter-tasting"), "unpublish", SEASON_CHANGE);

  for (const event of events) {
    await put("event", `event-${event.slug}`, { title: event.title, path: `/events/${event.slug}`, date: event.date, time: event.time, location: locationId(event.location), price: event.price, seats: event.seats, summary: event.summary, body: doc(event.body), photo: photoId(event.photo === "private-dining" ? "private-dining" : event.photo), blocks: [button("Ask about seats", "page-contact")] });
  }
  for (const [index, mention] of press.entries()) {
    await put("pressMention", `press-${index + 1}`, { title: mention.title, outlet: mention.outlet, quote: mention.quote, date: mention.date, url: mention.url, ...(mention.location ? { location: locationId(mention.location) } : {}) });
  }

  // Booking a table: four pages, each an editor's heading and words around one step of the reservation island.
  const step = (id: string, path: string, title: string, intro: string, props: Record<string, unknown>) =>
    put("landing", id, { title, path, blocks: [stack([heading(title, "1"), text(intro, lede)], 3), block("Reservation", props)] });
  await step("page-reserve", "/reserve", "Book a table", "Choose a restaurant. Tables for up to eight are booked here; for more, ask about private dining.", { step: "location", next: link("page-reserve-time") });
  await step("page-reserve-time", "/reserve/time", "Choose a time", "Free tables for the next two weeks. Times that can't seat your party are greyed out.", { step: "time", next: link("page-reserve-details"), back: link("page-reserve") });
  await step("page-reserve-details", "/reserve/details", "Your details", "So we know who to expect. We only use them for this booking.", { step: "details", back: link("page-reserve-time") });
  await step("page-reserve-confirmed", "/reserve/confirmed", "See you soon", "Your table is booked. We send a reminder the day before.", { step: "confirmed" });

  await put("landing", "page-locations", { title: "Our restaurants", path: "/locations", blocks: [heading("Our restaurants", "1"), text("A dining room on the quay, a hearth in an old mill, and a shack on the dunes. Same people, same suppliers, three different evenings.", lede), block("LocationCards")] });
  await put("landing", "page-menus", { title: "Menus", path: "/menus", blocks: [heading("Menus", "1"), text("What we're cooking now. Menus change with the boats and the farm, so a dish may be gone by the time you arrive.", lede), block("MenuLinks", { heading: "By restaurant" })] });
  await put("landing", "page-events", { title: "Events", path: "/events", blocks: [heading("Events", "1"), text("Dinners, classes and nights out across the three restaurants. Seats are limited; ask early.", lede), block("EventList", { heading: "Coming up", count: 12 }), promo(1)] });
  await put("landing", "page-press", { title: "Press", path: "/press", blocks: [heading("Press", "1"), text("What other people have said, which is more persuasive than anything we would say.", lede), block("PressList")] });
  const formField = (label: string, name: string, type = "text", required = false) => ({ label, name, type, required });
  await put("landing", "page-contact", {
    title: "Contact",
    path: "/contact",
    blocks: [
      columns(2, [
        stack([heading("Contact", "1"), text(contact.intro, lede), text(`General questions: ${contact.general}`), text(`Press: ${contact.press}`), text(`Jobs: ${contact.jobs}`)]),
        band([block("Form", { name: "contact", fields: [formField("Your name", "name", "text", true), formField("Email", "email", "email", true), formField("Message", "message", "textarea", true)], submitLabel: "Send", sent: "Thank you. Someone from the restaurant will write back within a day or two." })], "sand"),
      ], "20rem", 12),
      block("LocationCards", { heading: "Or call the restaurant" }),
    ],
  });
  await put("landing", "page-private-dining", {
    title: "Private dining",
    path: "/private-dining",
    blocks: [
      columns(2, [stack([heading("Private dining", "1"), text(privateDining.intro, lede), ...privateDining.details.map((each) => text(each))]), image("private-dining", "4:3", "(min-width: 720px) 36rem, 100vw")], "20rem", 12),
      columns(3, locations.filter((place) => place.privateDining).map((place) => stack([heading(place.privateDining!.room, "3"), text(`${place.name}: ${place.privateDining!.seated} seated, ${place.privateDining!.standing} standing.`), text(place.privateDining!.description)], 2)), "16rem", 6),
      band([heading("Ask about a date"), block("Form", { name: "private-dining", fields: [formField("Your name", "name", "text", true), formField("Email", "email", "email", true), formField("Phone", "phone", "tel"), formField("Which restaurant, which date, how many people", "details", "textarea", true)], submitLabel: "Send the inquiry", sent: "Thank you. Our events team will reply within two working days." })]),
    ],
  });
  await put("landing", "page-gift-cards", { title: "Gift cards", path: "/gift-cards", blocks: [columns(2, [stack([heading("Gift cards", "1"), text(giftCards.intro, lede), ...giftCards.details.map((each) => text(each)), button("Ask for a card", "page-contact")]), image("wine", "4:3", "(min-width: 720px) 36rem, 100vw")], "20rem", 12)] });

  // Our story: chapters in alternating columns, a pull quote, all arranged and styled in the editor.
  const chapterPhotos = ["harbor", "bread", "dunes", "farm"];
  await put("landing", "page-story", {
    title: story.title,
    path: "/our-story",
    blocks: [
      stack([heading(story.title, "1", { "": { "font-size": token("text.2xl") }, md: { "font-size": token("text.3xl") } }), text(story.intro, lede)], 4, { "": { "padding-block": token("spacing.6") }, lg: { "padding-block": token("spacing.12") } }),
      ...story.chapters.flatMap((chapter, index) => {
        const words = stack([heading(chapter.heading), ...chapter.paragraphs.map((paragraph) => text(paragraph))], 3, { md: { "align-self": raw("center") } });
        const photo = image(chapterPhotos[index % chapterPhotos.length]!, "4:3", "(min-width: 720px) 36rem, 100vw");
        const row = columns(2, index % 2 === 0 ? [words, photo] : [photo, words], "18rem", 12);
        return index === 1 ? [row, band([heading(`“${story.quote.text}”`, "2", { "": { "font-style": raw("italic"), "max-width": raw("32ch") }, lg: { "font-size": token("text.2xl") } }), text(story.quote.by)], "brine")] : [row];
      }),
      button("Come and eat", "page-reserve"),
    ],
  });

  // The home page, composed in the editor from layout blocks with token styles at each breakpoint.
  await put("landing", "page-home", {
    title: "Saltgrass Kitchen",
    path: "/",
    blocks: [
      block("Box", { element: "section" }, {
        children: [
          columns(2, [
            stack([heading(home.headline, "1", { "": { "font-size": token("text.2xl") }, md: { "font-size": token("text.3xl") } }), text(home.intro, lede), block("Stack", { direction: "row", gap: token("spacing.3"), wrap: true }, { children: [button("Book a table", "page-reserve"), button("See the menus", "page-menus", "secondary")] })], 6, { md: { "align-self": raw("center") } }),
            image("dining-room", "4:3", "(min-width: 720px) 38rem, 100vw"),
          ], "20rem", 12),
        ],
      }, { "": { "padding-block": token("spacing.4") }, md: { "padding-block": token("spacing.8") }, lg: { "padding-block": token("spacing.12") } }),
      columns(3, home.promise.map((pillar) => stack([heading(pillar.title, "3"), text(pillar.text)], 2, { "": { "border-top": raw("2px solid var(--color-coral)"), "padding-top": token("spacing.4") } })), "15rem", 8),
      block("LocationCards", { heading: "Three kitchens" }),
      promo(0),
      columns(2, [block("EventList", { heading: "Coming up", count: 3 }), stack([heading("Said about us"), text(`“${press[0]!.quote}”`, { "": { "font-family": token("font.display"), "font-size": token("text.lg"), "font-style": raw("italic") }, lg: { "font-size": token("text.xl") } }), text(`${press[0]!.outlet}`), button("More press", "page-press", "link")], 3)], "20rem", 12),
      band([heading(home.closing, "2", { "": { "max-width": raw("28ch") } }), button("Book a table", "page-reserve")], "sand"),
    ],
  });

  const { header, footer } = layout();
  await put("fragment", regionFragmentId("header"), { name: "Site header", blocks: [header], params: [] });
  await put("fragment", regionFragmentId("footer"), { name: "Site footer", blocks: [footer], params: [] });
  await put("siteSettings", "settings", { siteName: "Saltgrass Kitchen" });
}

/**
 * The header and footer: one component each, with their links in their own fields (REGION-5). Migration 0010 gives
 * a database seeded before them the same.
 */
export function layout(): { header: Block; footer: Block } {
  const nav = [
    { label: "Menus", to: link("page-menus") },
    { label: "Locations", to: link("page-locations") },
    { label: "Events", to: link("page-events") },
    { label: "Private dining", to: link("page-private-dining") },
    { label: "Our story", to: link("page-story") },
  ];
  return {
    header: regionBlock({ name: "header", component: "Header" }, { links: nav, booking: { label: "Book a table", to: link("page-reserve") }, schemeSwitch: true }),
    footer: regionBlock(
      { name: "footer", component: "Footer" },
      {
        groups: [
          { heading: "Restaurants", to: link("page-locations"), links: locations.map((place) => ({ label: place.name, to: link(locationId(place.slug)) })) },
          { heading: "Saltgrass", to: link("page-story"), links: [{ label: "Our story", to: link("page-story") }, { label: "Press", to: link("page-press") }, { label: "Gift cards", to: link("page-gift-cards") }, { label: "Contact", to: link("page-contact") }] },
        ],
        note: "Saltgrass Kitchen, its restaurants, people and menus are fictional: this is a demonstration site. No table is booked and nothing is charged.",
      },
    ),
  };
}
