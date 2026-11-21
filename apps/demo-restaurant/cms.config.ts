import { starterBlocks } from "@cms/blocks";
import { assetSelect, assetType, defineConfig, f, fragmentType, page, region, type, type AccessRule } from "@cms/core";
import { seo } from "@cms/seo";
import { component, deferred } from "@cms/solid";
import type { Availability } from "./reservations/schedule";
import { tokens } from "./src/design/tokens";
import { islands } from "./src/islands";

// Saltgrass Kitchen: three restaurants, their menus, events and press. Tables are the reservation service's, read
// through the "reservations" source (src/server/reservations.ts) with one call per page.

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const DIETARY = ["vegetarian", "vegan", "gluten-free", "dairy-free", "nut-free"] as const;
const SERVICES = ["brunch", "dinner", "drinks", "all-day", "seasonal"] as const;
const fragment = fragmentType();

const dish = type(
  "dish",
  {
    title: f.text({ label: "Name", required: true }),
    description: f.text(),
    price: f.number({ label: "Price in dollars", required: true }),
    dietary: f.array(f.select(DIETARY), { label: "Dietary", default: [] }),
    photo: f.asset({ accept: "image/*" }),
    soldOut: f.boolean({ label: "Sold out", default: false }),
  },
  { label: "Dish" },
);
const dishSelect = { title: true, description: true, price: true, dietary: true, soldOut: true, photo: true } as const;
const menuSection = type(
  "menuSection",
  {
    title: f.text({ required: true }),
    note: f.text(),
    dishes: f.refs(dish, { select: dishSelect }),
  },
  { label: "Menu section" },
);

const location = page("location", {
  label: "Location",
  route: "/locations/:slug",
  fields: {
    title: f.text({ label: "Name", required: true }),
    tagline: f.text(),
    town: f.text({ required: true }),
    street: f.text({ required: true }),
    postcode: f.text(),
    phone: f.text(),
    email: f.text(),
    about: f.richText(),
    photo: f.asset({ accept: "image/*" }),
    photos: f.refs(assetType, { label: "Gallery", select: assetSelect }),
    map: f.object({ lat: f.number({ required: true }), lng: f.number({ required: true }) }, { label: "Map" }),
    hours: f.array(f.object({ day: f.select(DAYS, { required: true }), opens: f.text({ required: true }), closes: f.text({ required: true }), service: f.text() }), { default: [] }),
    exceptions: f.array(f.object({ date: f.date({ required: true }), label: f.text({ required: true }), closed: f.boolean({ default: false }), opens: f.text(), closes: f.text() }), { label: "Holidays and exceptions", default: [] }),
    availability: f.external<Availability>("reservations", { label: "Reservations id", help: "The restaurant in the reservation service: its free tables come from there." }),
  },
  allow: ["OpenNow", "Gallery", "MenuLinks", "EventList", "Text", "Heading", "Columns", "Stack", "Box", "Image", "Button", "Spacer", "Divider", "Fragment"],
});
const locationTeaser = { title: true, path: true, tagline: true, town: true, street: true, phone: true, photo: true, hours: true, exceptions: true } as const;

// "menu" is the name of the site's navigation menus, so a restaurant menu is a "foodMenu".
const menuPage = page("foodMenu", {
  label: "Menu",
  route: "/menus/:slug",
  fields: {
    title: f.text({ required: true }),
    location: f.ref(location, { required: true, select: { title: true, path: true } }),
    service: f.select(SERVICES, { default: "dinner" }),
    intro: f.text(),
    sections: f.refs(menuSection, { select: { title: true, note: true, dishes: dishSelect } }),
  },
  allow: ["MenuBoard", "Text", "Heading", "Button", "Divider", "Fragment"],
  templates: [{ name: "menu", label: "Menu", description: "The menu's sections and dishes, with a dietary filter.", blocks: [{ type: "MenuBoard" }] }],
});

const event = page("event", {
  label: "Event",
  route: "/events/:slug",
  fields: {
    title: f.text({ required: true }),
    date: f.date({ required: true }),
    time: f.text({ required: true }),
    location: f.ref(location, { required: true, select: { title: true, path: true, town: true } }),
    price: f.number({ label: "Price per person" }),
    seats: f.number(),
    summary: f.text(),
    body: f.richText(),
    photo: f.asset({ accept: "image/*" }),
  },
  allow: ["Text", "Heading", "Button", "Image", "Gallery", "Divider", "Fragment"],
});

const pressMention = type(
  "pressMention",
  {
    title: f.text({ label: "Headline", required: true }),
    outlet: f.text({ required: true }),
    quote: f.text({ required: true }),
    date: f.date({ required: true }),
    url: f.text({ label: "Link" }),
    location: f.ref(location, { select: { title: true, path: true } }),
  },
  { label: "Press mention" },
);

// What visitors send through the site's forms. The site writes these; the editor lists them.
const submission = type(
  "submission",
  {
    title: f.text({ label: "Summary", required: true }),
    form: f.select(["contact", "private-dining"], { required: true }),
    name: f.text(),
    email: f.text(),
    received: f.datetime({ required: true }),
    fields: f.json({ label: "Everything sent" }),
  },
  { label: "Form submission" },
);

const self = (target: typeof menuPage | typeof location, select: Record<string, unknown>) => f.query(target, { select: select as never, where: { id: { page: "id" } }, limit: 1 });

const openNow = component(islands.OpenNow, {
  name: "OpenNow",
  label: "Open now",
  mode: "interactive",
  group: "Restaurant",
  props: { location: f.ref(location, { required: true, select: { title: true, hours: true, exceptions: true } }) },
});
const menuBoard = component(islands.MenuBoard, {
  name: "MenuBoard",
  label: "Menu, with dietary filter",
  mode: "interactive",
  group: "Restaurant",
  props: { menu: self(menuPage, { title: true, sections: { title: true, note: true, dishes: dishSelect } }) },
});
const gallery = component(islands.Gallery, {
  name: "Gallery",
  label: "Photo gallery",
  mode: "interactive",
  group: "Restaurant",
  props: { heading: f.text(), photos: f.refs(assetType, { required: true, min: 1, select: assetSelect }) },
});
const reservation = component(islands.Reservation, {
  name: "Reservation",
  label: "Reservation step",
  mode: "interactive",
  group: "Reservations",
  props: {
    step: f.select(["location", "time", "details", "confirmed"], { default: "location", help: "Which step of booking a table this page is." }),
    next: f.link({ label: "Next step" }),
    back: f.link({ label: "Previous step" }),
    locations: f.query(location, { select: { title: true, town: true, path: true, availability: true }, orderBy: { title: "asc" }, limit: 3 }),
  },
});
const locationCards = component(deferred(() => import("./src/components/LocationCards")), {
  name: "LocationCards",
  label: "Locations",
  mode: "static",
  group: "Restaurant",
  props: { heading: f.text(), locations: f.query(location, { select: locationTeaser, orderBy: { title: "asc" }, limit: 3 }) },
});
const menuLinks = component(deferred(() => import("./src/components/MenuLinks")), {
  name: "MenuLinks",
  label: "Menus",
  mode: "static",
  group: "Restaurant",
  props: { heading: f.text({ default: "Menus" }), menus: f.query(menuPage, { select: { title: true, path: true, service: true, intro: true, location: { title: true } }, orderBy: { title: "asc" }, limit: 20 }) },
});
const eventList = component(deferred(() => import("./src/components/EventList")), {
  name: "EventList",
  label: "Events",
  mode: "static",
  group: "Restaurant",
  props: { heading: f.text({ default: "Coming up" }), count: f.number({ label: "How many", default: 6 }), events: f.query(event, { select: { title: true, path: true, date: true, time: true, summary: true, price: true, photo: true, location: { title: true } }, orderBy: { date: "asc" }, limit: { prop: "count", default: 6, max: 12 } }) },
});
const pressList = component(deferred(() => import("./src/components/PressList")), {
  name: "PressList",
  label: "Press",
  mode: "static",
  group: "Restaurant",
  props: { heading: f.text(), mentions: f.query(pressMention, { select: { title: true, outlet: true, quote: true, date: true, url: true, location: { title: true, path: true } }, orderBy: { date: "desc" }, limit: 12 }) },
});
// The header and footer: one component each, with fields of their own, drawn on every page (REGION-1).
const link = { label: f.text({ required: true }), to: f.link({ required: true }) };
const header = component(islands.Header, {
  name: "Header",
  label: "Site header",
  mode: "interactive",
  group: "Site",
  props: {
    tagline: f.text({ default: "Three kitchens on the Calder Coast" }),
    links: f.array(f.object(link), { label: "Menu", help: "The bar in the header, and the menu on a phone.", default: [] }),
    booking: f.object({ label: f.text(), to: f.link() }, { label: "Booking button" }),
    schemeSwitch: f.boolean({ label: "Show the light and dark switch", default: true }),
  },
});
const footer = component(deferred(() => import("./src/components/Footer")), {
  name: "Footer",
  label: "Site footer",
  mode: "static",
  group: "Site",
  props: {
    groups: f.array(f.object({ heading: f.text({ required: true }), to: f.link(), links: f.array(f.object(link), { default: [] }) }), { label: "Columns of links", default: [] }),
    note: f.multiline({ label: "Note" }),
  },
});

const starter = starterBlocks();
const generic = [starter.Box, starter.Stack, starter.Columns, starter.Grid, starter.Spacer, starter.Divider, starter.Heading, starter.Text, starter.RichText, starter.Image, starter.Button, starter.Video, starter.Form];
const own = [openNow, menuBoard, gallery, reservation, locationCards, menuLinks, eventList, pressList];

const signedIn: AccessRule = ({ user }) => user !== null;
const admin: AccessRule = ({ user }) => user?.role === "admin";
const course = (title: string, text: string) => ({ type: "Stack", props: { gap: { token: "spacing.2" } }, slots: { children: [{ type: "Heading", props: { text: title, level: "3" } }, { type: "Text", props: { text } }] } });

export default defineConfig({
  // Search-engine fields on every page type, read by the page's head and the sitemap.
  plugins: [seo()],
  tokens,
  // The header and footer are layout regions: one fragment each, edited in place from any page (LAYOUT-1).
  layout: { regions: { header: region({ label: "Site header", component: header }), footer: region({ label: "Site footer", component: footer }) } },
  // A reader can pick a scheme (SITE-4): the tokens follow this attribute, and the editor's preview sets it.
  editor: { theme: { productName: "Saltgrass Kitchen", logo: "/brand/mark.svg", accent: { light: "#1d4b4f", dark: "#8cc5c9" } }, colorScheme: { attribute: "data-scheme" } },
  access: { "*": { create: signedIn, update: signedIn, publish: admin }, submission: { create: admin, update: admin, publish: admin } },
  types: [
    fragment,
    dish,
    menuSection,
    pressMention,
    submission,
    type("siteSettings", { siteName: f.text({ required: true }) }, { singleton: true }),
  ],
  components: [...own, ...generic, header, footer],
  pages: [
    location,
    menuPage,
    event,
    page("landing", {
      label: "Page",
      route: "/*path",
      fields: { title: f.text({ required: true }) },
      allow: [...own.map((def) => def.name), ...generic.map((def) => def.name), "Fragment"],
      templates: [
        {
          name: "prix-fixe",
          label: "Prix fixe",
          description: "A set menu for one night: a photo and a few words, the courses, and a button to book.",
          blocks: [
            {
              type: "Columns",
              props: { columns: 2, minWidth: "18rem", gap: { token: "spacing.8" } },
              slots: {
                children: [
                  { type: "Stack", props: { gap: { token: "spacing.4" } }, slots: { children: [{ type: "Heading", props: { text: "A night's set menu", level: "1" } }, { type: "Text", props: { text: "Four courses, one sitting, and the date." } }, { type: "Button", props: { label: "Book a table", to: { type: "external", url: "/reserve" }, variant: "primary" } }] } },
                  { type: "Stack", props: { gap: { token: "spacing.2" } }, slots: { children: [{ type: "Heading", props: { text: "When", level: "2" } }, { type: "Text", props: { text: "The date, the sittings, and the price a person." } }] } },
                ],
              },
            },
            { type: "Box", props: { element: "section" }, slots: { children: [{ type: "Heading", props: { text: "The menu", level: "2" } }, course("First", "Oysters, mignonette"), course("Second", "Crab, brown butter"), course("Third", "Hake, leeks, cider"), course("Fourth", "Chocolate, salt")] } },
          ],
        },
      ],
    }),
  ],
});
