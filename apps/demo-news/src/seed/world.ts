import type { ArticleSeed } from "./types";
import { articles as business } from "./articles/business";
import { articles as coast } from "./articles/coast";
import { articles as culture } from "./articles/culture";
import { articles as news } from "./articles/news";
import { articles as opinion } from "./articles/opinion";
import { articles as schools } from "./articles/schools";
import { articles as sports } from "./articles/sports";
import { articles as townHall } from "./articles/town-hall";

/** Wrenmouth's paper, its sections, its staff and what it writes about. Everything here is fictional. */
export const sections = [
  {
    "slug": "news",
    "name": "Local News",
    "about": "What happened in Wrenmouth this week: council-adjacent incidents, the ferry, roads, the hospital, fires and rescues, neighborhood life."
  },
  {
    "slug": "town-hall",
    "name": "Town Hall",
    "about": "The town council, the budget, planning and housing decisions, the December by-election, harbor authority governance."
  },
  {
    "slug": "business",
    "name": "Business",
    "about": "The fishing fleet's prices, Lantern Row Market traders, new shops and closures, tourism season numbers, the boatyard, jobs."
  },
  {
    "slug": "coast",
    "name": "Coast & Climate",
    "about": "Storms, erosion at the Saltings, seawall works, water quality, seabirds and seals, the Kell estuary, weather records."
  },
  {
    "slug": "schools",
    "name": "Schools",
    "about": "Wrenmouth High School, the two primary schools (Hillside Primary, St. Brenna's), the adult college, school board, buses, exam results."
  },
  {
    "slug": "sports",
    "name": "Sports",
    "about": "Wrenmouth Rovers (semi-pro football), the High School Gulls teams, the rowing club, the autumn regatta, the harbor swim, youth leagues."
  },
  {
    "slug": "culture",
    "name": "Arts & Culture",
    "about": "The Lantern Festival, the library, the Old Quay Theatre, galleries, music nights, local history, restaurants and food."
  },
  {
    "slug": "opinion",
    "name": "Opinion",
    "about": "Editorials from the Ledger's editorial board, columns from regular columnists, and letters from readers."
  }
];

export const authors = [
  {
    "slug": "mara-quill",
    "name": "Mara Quill",
    "role": "Editor",
    "bio": "Mara Quill has edited the Ledger since 2019, after twelve years covering the harbor for it."
  },
  {
    "slug": "tobias-renn",
    "name": "Tobias Renn",
    "role": "Senior reporter",
    "bio": "Tobias Renn covers the town council and the budget. He has sat through more planning meetings than anyone alive."
  },
  {
    "slug": "ines-marlow",
    "name": "Inès Marlow",
    "role": "Reporter",
    "bio": "Inès Marlow covers housing and planning, and the by-election."
  },
  {
    "slug": "duncan-achterberg",
    "name": "Duncan Achterberg",
    "role": "Business editor",
    "bio": "Duncan Achterberg writes about the fleet, the market and everyone trying to make a living by the water."
  },
  {
    "slug": "priya-kestrel",
    "name": "Priya Kestrel",
    "role": "Reporter",
    "bio": "Priya Kestrel covers small business, tourism and jobs."
  },
  {
    "slug": "owen-salt",
    "name": "Owen Salt",
    "role": "Coast and climate reporter",
    "bio": "Owen Salt grew up on Tern Island and has written about the coastline for a decade."
  },
  {
    "slug": "hana-brisk",
    "name": "Hana Brisk",
    "role": "Reporter",
    "bio": "Hana Brisk covers wildlife, water quality and the Kell estuary."
  },
  {
    "slug": "felix-oduya",
    "name": "Felix Oduya",
    "role": "Education reporter",
    "bio": "Felix Oduya taught chemistry at Wrenmouth High for six years before joining the Ledger."
  },
  {
    "slug": "greta-lund",
    "name": "Greta Lund",
    "role": "Reporter",
    "bio": "Greta Lund covers primary schools, the school board and young people in Wrenmouth."
  },
  {
    "slug": "cal-dempsey",
    "name": "Cal Dempsey",
    "role": "Sports editor",
    "bio": "Cal Dempsey has not missed a Rovers home game since 2011."
  },
  {
    "slug": "nell-varga",
    "name": "Nell Varga",
    "role": "Sports reporter",
    "bio": "Nell Varga covers the Gulls, the rowing club and youth sport."
  },
  {
    "slug": "sofia-penhallow",
    "name": "Sofia Penhallow",
    "role": "Arts and culture editor",
    "bio": "Sofia Penhallow writes about theatre, music, books and the Lantern Festival."
  },
  {
    "slug": "ravi-castellan",
    "name": "Ravi Castellan",
    "role": "Food writer",
    "bio": "Ravi Castellan eats his way along Lantern Row so that you don't have to guess."
  },
  {
    "slug": "june-oakes",
    "name": "June Oakes",
    "role": "Local history columnist",
    "bio": "June Oakes runs the Old Quay archive and writes the Ledger's history column."
  },
  {
    "slug": "will-harrow",
    "name": "Will Harrow",
    "role": "News reporter",
    "bio": "Will Harrow covers emergencies, courts and transport."
  },
  {
    "slug": "bea-tolland",
    "name": "Bea Tolland",
    "role": "News reporter",
    "bio": "Bea Tolland covers health, the hospital and the neighborhoods."
  },
  {
    "slug": "amos-fairweather",
    "name": "Amos Fairweather",
    "role": "Photographer",
    "bio": "Amos Fairweather has photographed Wrenmouth for the Ledger for thirty years."
  },
  {
    "slug": "lena-moss",
    "name": "Lena Moss",
    "role": "Columnist",
    "bio": "Lena Moss writes a fortnightly column about life in a small town that's trying to stay one."
  },
  {
    "slug": "kofi-brennan",
    "name": "Kofi Brennan",
    "role": "Columnist",
    "bio": "Kofi Brennan, a retired harbor pilot, writes about the sea and the people who work on it."
  },
  {
    "slug": "editorial-board",
    "name": "The Ledger editorial board",
    "role": "Editorial board",
    "bio": "The editorial board is Mara Quill, Tobias Renn and Duncan Achterberg. Editorials are unsigned and speak for the paper."
  }
];

const tagNames: Record<string, string> = { "by-election": "By-election", "lantern-festival": "Lantern Festival", rovers: "Wrenmouth Rovers", gulls: "The Gulls" };
export const tags = ["harbor","ferry","housing","budget","fishing","tourism","storms","erosion","wildlife","beaches","by-election","transport","health","library","lantern-festival","theatre","music","food","history","rovers","gulls","rowing","regatta","lifeboat"].map((slug) => ({ slug, name: tagNames[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1) }));

export const articles: Record<string, ArticleSeed[]> = { news, "town-hall": townHall, business, coast, schools, sports, culture, opinion };

/** The photos each section's stories are illustrated from, in turn. Opinion runs without photos. */
export const photoPools: Record<string, string[]> = {
  news: ["flood", "high-street", "lifeboat-house", "seaside-town", "river-works", "estuary-boat", "port", "storm-waves"],
  "town-hall": ["town-hall", "harbor-marina", "fields", "quay", "river-works", "high-street"],
  business: ["fish-filleting", "quay", "harbor-boats", "fjord-boats", "bakery", "fish-and-chips", "port", "high-street"],
  coast: ["storm-waves", "saltmarsh", "estuary", "gull", "lighthouse", "flood", "seafront", "harbor-pier"],
  schools: ["school", "classroom", "primary-school", "library", "fields"],
  sports: ["football-ground", "sailing", "harbor-pier", "seafront", "estuary-boat", "pier"],
  culture: ["lanterns", "theatre", "concert", "concert-hall", "library", "lighthouse-house", "bakery", "fish-and-chips"],
  opinion: [],
};

/** What each photo shows, for people who can't see it. */
export const photoAlt: Record<string, string> = {
  "harbor-pier": "A wooden jetty running out into a calm harbor, with sailboats moored beyond it",
  "harbor-marina": "Boats moored in a marina on a sunny day, seen from the quay",
  "harbor-boats": "Small fishing boats tied up side by side in a busy harbor",
  "fjord-boats": "Fishing boats moored in a harbor below snow-capped hills",
  "lighthouse": "A tall white lighthouse against a pale sky",
  "lighthouse-house": "A small lighthouse rising from a white keeper's cottage among trees",
  "estuary-boat": "A wooden boat on a still, hazy estuary at dawn",
  "river-works": "A river bend with a church spire and a work boat on the water",
  "storm-waves": "Huge storm waves breaking around a lighthouse on a headland",
  "saltmarsh": "A boardwalk crossing a green marsh towards wooded hills",
  "estuary": "A wide, flat estuary under a heavy grey sky",
  "gull": "A black-headed gull standing on a post by the water",
  "seafront": "Seafront hotels and houses seen across a sandy beach",
  "high-street": "A quiet shopping street of low buildings on a sunny morning",
  "fish-filleting": "A fishmonger filleting fish on a market counter",
  "quay": "A fish market building on the quayside, reflected in the river",
  "school": "A stone school building with tall gothic windows",
  "classroom": "School books and chalk in front of a blackboard",
  "primary-school": "A primary school's playground and low brick building",
  "football-ground": "A football pitch and its stands on match day",
  "sailing": "A white sailboat moored at a pontoon",
  "lanterns": "Rows of glowing paper lanterns at night",
  "library": "A small brick library building with a columned entrance",
  "theatre": "A small-town theatre front with its marquee",
  "town-hall": "A brick town hall with a white clock tower",
  "lifeboat-house": "Two stone lifeboat houses above a shingle beach",
  "seaside-town": "A seaside town and its lifeboat station, seen from the sea",
  "fish-and-chips": "A plate of fish and chips with lemon and mushy peas",
  "river": "A calm river reflecting trees on a clear day",
  "port": "A harbor with a pier and boats below green hills",
  "pier": "A Victorian pier stretching out over the sea",
  "flood": "Fields under floodwater after heavy rain",
  "bakery": "Loaves of bread in baskets on a bakery counter",
  "concert": "A crowd with hands raised in front of a lit stage",
  "concert-hall": "An empty concert hall with rows of seats",
  "fields": "Green fields and a village on a hillside"
};

/** Who took each photo. The full list, with sources, is in ASSETS.md. */
export const photoCredits: Record<string, string> = {
  "harbor-pier": "Arwcheek, via Wikimedia Commons (CC0)",
  "harbor-marina": "Thomsonmg2000, via Wikimedia Commons (CC0)",
  "harbor-boats": "Caroline Bouchard, via Wikimedia Commons (CC0)",
  "fjord-boats": "Joe deSousa, via Wikimedia Commons (CC0)",
  "lighthouse": "Bj.schoenmakers, via Wikimedia Commons (CC0)",
  "lighthouse-house": "Maesi64, via Wikimedia Commons (CC0)",
  "estuary-boat": "Vitamin, via Wikimedia Commons (CC0)",
  "river-works": "DimiTalen, via Wikimedia Commons (CC0)",
  "storm-waves": "Rob Bye robertbye, via Wikimedia Commons (CC0)",
  "saltmarsh": "Alpsdake, via Wikimedia Commons (CC0)",
  "estuary": "Packer1028, via Wikimedia Commons (CC0)",
  "gull": "Lauma Bre, via StockSnap (CC0)",
  "seafront": "Smallbones, via Wikimedia Commons (CC0)",
  "high-street": "Evad37, via Wikimedia Commons (CC0)",
  "fish-filleting": "Wilfredor, via Wikimedia Commons (CC0)",
  "quay": "PatrickIzzy, via Wikimedia Commons (CC0)",
  "school": "The Voice of Hassocks, via Wikimedia Commons (CC0)",
  "classroom": "Krzysztof Puszczyński, via StockSnap (CC0)",
  "primary-school": "Smallbones, via Wikimedia Commons (CC0)",
  "football-ground": "Waka77, via Wikimedia Commons (CC0)",
  "sailing": "Ahunt, via Wikimedia Commons (CC0)",
  "lanterns": "DimiTalen, via Wikimedia Commons (CC0)",
  "library": "Jeff the quiet, via Wikimedia Commons (CC0)",
  "theatre": "Ammodramus, via Wikimedia Commons (CC0)",
  "town-hall": "Marcbela (Marc N. Belanger), via Wikimedia Commons (CC0)",
  "lifeboat-house": "Simon Cobb, via Wikimedia Commons (CC0)",
  "seaside-town": "Simon Cobb, via Wikimedia Commons (CC0)",
  "fish-and-chips": "Conceptuel, via Wikimedia Commons (CC0)",
  "river": "Владимир Шеляпин at Russian Wikipedia, via Wikimedia Commons (CC0)",
  "port": "Albert777MAX, via Wikimedia Commons (CC0)",
  "pier": "Conceptuel, via Wikimedia Commons (CC0)",
  "flood": "Kevinpolden (talk) (Uploads), via Wikimedia Commons (CC0)",
  "bakery": "Drew Coffman, via StockSnap (CC0)",
  "concert": "John Price, via StockSnap (CC0)",
  "concert-hall": "Radek Grzybowski rgrzybowski, via Wikimedia Commons (CC0)",
  "fields": "Havang(nl), via Wikimedia Commons (CC0)"
};
