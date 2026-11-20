export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface LocationData {
  slug: "wharf" | "mill" | "point";
  name: string;
  town: string;
  street: string;
  postcode: string;
  phone: string;
  email: string;
  tagline: string;
  about: string[];
  hours: { day: Day; opens: string; closes: string; service: string }[];
  exceptions: { date: string; label: string; closed: boolean; opens?: string; closes?: string }[];
  map: { lat: number; lng: number };
  privateDining?: { room: string; seated: number; standing: number; description: string };
}

export const locations: LocationData[] = [
  {
    slug: "wharf",
    name: "Saltgrass Wharf",
    town: "Port Allery",
    street: "14 Ropewalk Quay",
    postcode: "04558",
    phone: "(207) 555-0141",
    email: "wharf@saltgrass.example",
    tagline: "Dinner on the working waterfront, a short walk from the boats that caught it.",
    about: [
      "The Wharf is where Saltgrass started, in a former net loft on Ropewalk Quay. The lobster boats tie up fifty yards from the kitchen door, and on a quiet night you can hear the halyards knocking against the masts from the bar.",
      "The room seats ninety at scrubbed fir tables, with a raw bar along the windows where Callum Breck's crew shucks whatever came in that morning. The menu follows the day boats: hake, pollock, scallops, monkfish, and whatever the skippers were surprised to find in the net.",
      "Upstairs, the Loft takes up to twenty-four for dinner under the original roof beams. Weekend brunch is busy and slightly loud, which is how we like it.",
    ],
    hours: [
      { day: "mon", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "tue", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "wed", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "thu", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "fri", opens: "17:00", closes: "22:30", service: "Dinner" },
      { day: "sat", opens: "10:00", closes: "14:00", service: "Brunch" },
      { day: "sat", opens: "17:00", closes: "22:30", service: "Dinner" },
      { day: "sun", opens: "10:00", closes: "14:00", service: "Brunch" },
      { day: "sun", opens: "17:00", closes: "21:30", service: "Dinner" },
    ],
    exceptions: [
      { date: "2026-11-26", label: "Thanksgiving: one seating-free set menu, served from early afternoon", closed: false, opens: "13:00", closes: "19:00" },
      { date: "2026-12-24", label: "Christmas Eve: early dinner only", closed: false, opens: "16:00", closes: "20:00" },
      { date: "2026-12-25", label: "Christmas Day", closed: true },
      { date: "2026-12-31", label: "New Year's Eve: open late, oysters at midnight", closed: false, opens: "17:00", closes: "01:00" },
      { date: "2027-01-01", label: "New Year's Day: brunch only", closed: false, opens: "11:00", closes: "15:00" },
    ],
    map: { lat: 43.9164, lng: -69.4812 },
    privateDining: {
      room: "The Loft",
      seated: 24,
      standing: 40,
      description: "The old net loft above the dining room, with its own staircase, the original roof beams and a long window over the harbor. One table, or a few small ones, and a set menu built with Callum.",
    },
  },
  {
    slug: "mill",
    name: "Saltgrass Mill",
    town: "Millbrook",
    street: "3 Millrace Lane",
    postcode: "04562",
    phone: "(207) 555-0187",
    email: "mill@saltgrass.example",
    tagline: "A wood-fired hearth, the bakery and a good bar in an 1870s grain mill on the Ashby.",
    about: [
      "The Mill sits on the Ashby river twenty minutes inland, in a grain mill built in the 1870s and left empty for most of the last century. We kept the stone walls, the floor that slopes a little toward the water and the millrace, which still runs under the dining room.",
      "Inés Atwater cooks on a wood-fired hearth: whole fish, Hollin Farm lamb, roots roasted in the embers. The bakery downstairs makes the bread for all three restaurants every morning, and the counter sells what is left until it runs out.",
      "The bar is Pell Okafor's home ground. People drive out from the coast for the drinks alone, and we have stopped pretending to be surprised.",
    ],
    hours: [
      { day: "tue", opens: "07:30", closes: "11:00", service: "Bakery counter" },
      { day: "tue", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "wed", opens: "07:30", closes: "11:00", service: "Bakery counter" },
      { day: "wed", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "thu", opens: "07:30", closes: "11:00", service: "Bakery counter" },
      { day: "thu", opens: "17:00", closes: "22:00", service: "Dinner" },
      { day: "fri", opens: "07:30", closes: "11:00", service: "Bakery counter" },
      { day: "fri", opens: "17:00", closes: "23:00", service: "Dinner" },
      { day: "sat", opens: "08:00", closes: "12:00", service: "Bakery counter" },
      { day: "sat", opens: "17:00", closes: "23:00", service: "Dinner" },
      { day: "sun", opens: "08:00", closes: "12:00", service: "Bakery counter" },
      { day: "sun", opens: "16:00", closes: "21:00", service: "Dinner" },
    ],
    exceptions: [
      { date: "2026-11-26", label: "Thanksgiving", closed: true },
      { date: "2026-12-24", label: "Christmas Eve: bakery counter only, for bread orders", closed: false, opens: "07:30", closes: "13:00" },
      { date: "2026-12-25", label: "Christmas Day", closed: true },
      { date: "2026-12-31", label: "New Year's Eve: hearth dinner and the bar open late", closed: false, opens: "18:00", closes: "00:30" },
      { date: "2027-02-20", label: "Closed for a private event", closed: true },
    ],
    map: { lat: 44.0732, lng: -69.6215 },
    privateDining: {
      room: "The Granary",
      seated: 40,
      standing: 70,
      description: "The mill's old grain store, one floor above the hearth, with wide pine boards, iron columns and windows over the millrace. Long tables, family-style dishes from the fire and a bar of its own.",
    },
  },
  {
    slug: "point",
    name: "Saltgrass Point",
    town: "Sandpiper Point",
    street: "2 Beach Road",
    postcode: "04571",
    phone: "(207) 555-0163",
    email: "point@saltgrass.example",
    tagline: "Chowder, fried clams and soft serve from a shingle shack on the dunes.",
    about: [
      "The Point is a weathered shingle shack at the end of Beach Road, where the dunes give way to the sand. You order at the window, take a number and find a seat inside or out on the deck, wind permitting.",
      "Juno Haldane runs a short menu and runs it well: haddock sandwiches on Mill buns, clam chowder, fried clams, a lobster roll that is mostly lobster, and soft serve made with milk from Ashby Creamery.",
      "In season the counter is open all day, every day. From November to April we keep winter hours, Thursday to Sunday, for the regulars, the dog walkers and anyone who likes chowder better when it is cold out.",
    ],
    hours: [
      { day: "thu", opens: "11:00", closes: "19:00", service: "Counter" },
      { day: "fri", opens: "11:00", closes: "19:00", service: "Counter" },
      { day: "sat", opens: "11:00", closes: "19:00", service: "Counter" },
      { day: "sun", opens: "11:00", closes: "17:00", service: "Counter" },
    ],
    exceptions: [
      { date: "2026-11-26", label: "Thanksgiving", closed: true },
      { date: "2026-12-24", label: "Christmas Eve: chowder to go until mid-afternoon", closed: false, opens: "11:00", closes: "15:00" },
      { date: "2026-12-25", label: "Christmas Day", closed: true },
      { date: "2027-01-01", label: "New Year's Day: open early for the Sandpiper Plunge", closed: false, opens: "09:00", closes: "16:00" },
      { date: "2027-01-07", label: "Winter break: closed Thursday, January 7 through Sunday, January 10", closed: true },
    ],
    map: { lat: 43.8571, lng: -69.3926 },
  },
];

export interface EventData {
  slug: string;
  title: string;
  date: string;
  time: string;
  location: "wharf" | "mill" | "point";
  price: number;
  seats: number;
  summary: string;
  body: string[];
  photo: "oysters" | "wine" | "cocktail" | "bread" | "private-dining" | "chef" | "crab" | "cheese-board" | "tart";
}

export const events: EventData[] = [
  {
    slug: "winter-oyster-night",
    title: "Winter Oyster Night",
    date: "2026-12-10",
    time: "18:30",
    location: "wharf",
    price: 85,
    seats: 40,
    summary: "Six cold-water oysters from three farms, shucked side by side so you can taste what the tide does.",
    body: [
      "Oysters are at their best when the water is coldest, so we wait for December. The raw bar will have Fallow Creek, Kittery Ledge and a small lot from a grower who asked us not to print her name, shucked to order and served side by side.",
      "After the oysters, Callum is cooking a short dinner around them: an oyster stew with Ashby Creamery cream, a roasted hake course and a pear tart from Sidony. Pell is pouring dry cider and a muscadet-style white from a winery two valleys over.",
      "Seats are at the raw bar and the window tables. Bring a sweater. The door opens onto the quay.",
    ],
    photo: "oysters",
  },
  {
    slug: "hearth-and-bread-class",
    title: "Hearth and Bread: a Morning at the Mill",
    date: "2027-01-17",
    time: "09:00",
    location: "mill",
    price: 120,
    seats: 12,
    summary: "A hands-on morning with the bakers, from levain to the hearth, with lunch and a loaf to take home.",
    body: [
      "The Mill's bakers start at four. You can start at nine. Over three hours you will mix, shape and bake a country loaf and a tray of focaccia in the wood-fired hearth, and learn how we feed the levain that has been going since 2018.",
      "We stop for lunch at the long table by the millrace: soup, cheese from Ashby Creamery and whatever came out of the oven. Everyone goes home with their own loaf, a jar of starter and written notes, so nobody has to remember the hydration math.",
      "No experience needed. Wear shoes you do not mind getting flour on.",
    ],
    photo: "bread",
  },
  {
    slug: "whisky-supper",
    title: "A Whisky Supper in the Granary",
    date: "2027-01-23",
    time: "19:00",
    location: "mill",
    price: 110,
    seats: 40,
    summary: "A Burns-style supper with five whiskies, a haggis we are rather proud of and a poem read with more enthusiasm than skill.",
    body: [
      "Every January we take over the Granary for a supper in the Burns tradition, held on the nearest Saturday so nobody has to explain it at work on Monday. Inés makes the haggis from Hollin Farm lamb, with neeps and tatties from the hearth.",
      "Pell has chosen five whiskies, from a light lowland style to a peated one that tastes like a wet dock, in a good way. Each comes with a short, unpompous introduction and a small plate to go with it.",
      "There will be a toast, a poem and a piper if the piper's car starts. Tables are long and shared.",
    ],
    photo: "cocktail",
  },
  {
    slug: "lunar-new-year-supper",
    title: "Lunar New Year Family-Style Supper",
    date: "2027-02-06",
    time: "18:00",
    location: "wharf",
    price: 75,
    seats: 60,
    summary: "A shared supper for the Year of the Goat, cooked with friends from Port Allery's kitchens and served at big round tables.",
    body: [
      "For the third year, Callum is handing the Wharf kitchen to a few cooks from around Port Allery for one night, and cooking alongside them. Expect a whole steamed fish, Jonah crab dumplings, long noodles for long life and greens from Hollin Farm's winter tunnels.",
      "Dishes come to the table on platters and keep coming. Round tables seat ten, so come with a group or come ready to meet one. Children are welcome and eat for half price.",
      "Part of each ticket goes to the Port Allery fishermen's relief fund.",
    ],
    photo: "private-dining",
  },
  {
    slug: "winemaker-dinner-larkspur-hollow",
    title: "Winemaker Dinner with Larkspur Hollow",
    date: "2027-03-11",
    time: "18:30",
    location: "mill",
    price: 135,
    seats: 40,
    summary: "Five courses from the hearth with the wines of Larkspur Hollow, a twelve-acre vineyard run by two sisters and a stubborn tractor.",
    body: [
      "Hanna and Rue Delacorte farm twelve acres of cold-hardy grapes on a slope that faces the wrong way, and make wines that are bright, low in alcohol and very good with fish. Pell has poured them at the Mill since 2020 and finally talked them into making the drive.",
      "Inés is cooking five courses from the hearth to go with six wines, including a skin-contact white the sisters only make in small amounts and a sparkling red that should not work and does.",
      "Hanna and Rue will talk briefly between courses and at length if asked.",
    ],
    photo: "wine",
  },
  {
    slug: "chefs-table-march",
    title: "The Chefs' Table",
    date: "2027-03-27",
    time: "19:00",
    location: "wharf",
    price: 165,
    seats: 8,
    summary: "Eight seats at a table in the Wharf kitchen, and a tasting menu cooked by Maren, Callum and Sidony in front of you.",
    body: [
      "A few times a year we set one table in the corner of the Wharf kitchen, close enough to the pass to feel the heat. Maren Osei-Lund cooks with Callum Breck, Sidony Rusk does the desserts, and the menu is decided that morning, once the boats are in.",
      "Expect around eight small courses, a pairing from Pell and a good deal of conversation. You will see how a busy Saturday service actually runs, including the parts we usually keep behind the door.",
      "Tell us about allergies when you book. The menu changes too much for us to promise anything else.",
    ],
    photo: "chef",
  },
  {
    slug: "point-chowder-cook-off",
    title: "The Point Chowder Cook-Off",
    date: "2027-04-24",
    time: "12:00",
    location: "point",
    price: 20,
    seats: 120,
    summary: "The Point opens for the season with eight chowders, one ballot each and a trophy made from a lobster buoy.",
    body: [
      "When the Point goes back to full hours in spring, we celebrate with a chowder cook-off on the deck. Eight teams compete: cooks from all three Saltgrass kitchens, two day-boat crews, the Sandpiper Point volunteer fire company and whoever wins the raffle for the last spot.",
      "Your ticket gets you a tasting cup of every chowder, a ballot and a Mill bun. The winner takes home the Buoy, a painted lobster buoy on a plank, and bragging rights until next April. Juno has not won yet and would like that to change.",
      "Soft serve is back on the same day. Dress for wind.",
    ],
    photo: "crab",
  },
];

export interface PressData {
  outlet: string;
  title: string;
  quote: string;
  date: string;
  url: string;
  location?: "wharf" | "mill" | "point";
}

export const press: PressData[] = [
  {
    outlet: "Calder Coast Monthly",
    title: "Where the boats come in: dinner at Saltgrass Wharf",
    quote: "The hake was caught that morning and tasted like it. The kitchen mostly gets out of its way, which is harder than it sounds.",
    date: "2024-06-14",
    url: "https://caldercoastmonthly.example/dining/saltgrass-wharf-review",
    location: "wharf",
  },
  {
    outlet: "Northeast Table",
    title: "The best bread on the coast is twenty minutes from it",
    quote: "Saltgrass Mill's country loaf has a crust that fights back and a crumb that is worth the fight. Buy two, because the first will not make it home.",
    date: "2024-10-02",
    url: "https://northeasttable.example/stories/saltgrass-mill-bakery",
    location: "mill",
  },
  {
    outlet: "Ashby Valley Courier",
    title: "An old mill grinds again, sort of",
    quote: "The millstones are decorative now, but the building is working harder than it has in a hundred years, and the hearth smoke smells better than flour dust.",
    date: "2025-01-21",
    url: "https://ashbyvalleycourier.example/news/2025/saltgrass-mill-anniversary",
    location: "mill",
  },
  {
    outlet: "The Harbor Ledger",
    title: "Fried clams, judged",
    quote: "We ate fried clams at nine shacks along the coast. The Point's were the lightest and the least greasy, and the tartar sauce has actual dill in it.",
    date: "2025-07-30",
    url: "https://harborledger.example/food/fried-clam-survey-2025",
    location: "point",
  },
  {
    outlet: "Tidewater Review",
    title: "Pell Okafor's quiet bar",
    quote: "The drinks at the Mill are precise without being fussy. The best one on the list is made with spruce tips and costs less than it should.",
    date: "2025-03-18",
    url: "https://tidewaterreview.example/drinks/saltgrass-mill-bar",
    location: "mill",
  },
  {
    outlet: "Northeast Table",
    title: "Ten years of Saltgrass",
    quote: "Maren Osei-Lund has spent a decade proving that a restaurant can cook only what is nearby and not make a sermon out of it.",
    date: "2024-11-08",
    url: "https://northeasttable.example/profiles/maren-osei-lund-ten-years",
  },
  {
    outlet: "Calder Coast Monthly",
    title: "Best of the Coast 2026: raw bars",
    quote: "Saltgrass Wharf's raw bar is not the biggest on the coast, but the shuckers know every grower by name and will tell you which oyster to skip today.",
    date: "2026-05-01",
    url: "https://caldercoastmonthly.example/best-of-the-coast-2026/raw-bars",
    location: "wharf",
  },
  {
    outlet: "Shoreline Weekend",
    title: "Off-season at Sandpiper Point",
    quote: "In January the Point is half empty, the windows steam up and the chowder comes with a Mill bun the size of a fist. It may be the best version of the place.",
    date: "2026-02-12",
    url: "https://shorelineweekend.example/trips/sandpiper-point-winter",
    location: "point",
  },
];

export const story: { title: string; intro: string; chapters: { heading: string; paragraphs: string[] }[]; quote: { text: string; by: string } } = {
  title: "Our story",
  intro: "Three restaurants, one bakery, and a rule we have kept since 2014: cook what the coast and the valley give us, and buy it from people we can call by name.",
  chapters: [
    {
      heading: "A net loft on Ropewalk Quay, 2014",
      paragraphs: [
        "Maren Osei-Lund had cooked in other people's kitchens for fifteen years when Teodor Vass, a friend who was good with numbers and bad at cooking, found an empty net loft on Ropewalk Quay. The rent was low because the roof leaked. They fixed the roof first, built a kitchen with secondhand equipment and opened Saltgrass in May 2014 with thirty-two seats and a menu written on a chalkboard.",
        "The plan was simple. Buy fish straight from the day boats tied up outside, cook it the same day and change the menu when the catch changed. Some nights that meant three dishes. The fishermen started eating at the bar after their boats were unloaded, which told us more than any review. By the third summer the Wharf had ninety seats, a raw bar and a waiting list.",
      ],
    },
    {
      heading: "The Mill and the bakery, 2018",
      paragraphs: [
        "By 2017 we were buying bread from three different bakers and were not happy with any of it. Teodor found the old grain mill on the Ashby river, empty since the 1930s, with a millrace still running underneath. It needed a new floor, new wiring and a lot of patience from the town of Millbrook. We opened in the fall of 2018 with a wood-fired hearth in the middle of the room.",
        "The bakery came first, really. Our bakers start at four every morning and make the bread for all three restaurants, plus whatever the counter sells before it runs out. Inés Atwater took over the hearth in 2019, and Pell Okafor built the bar into the reason half our guests make the drive. The levain we started that first winter is still going, fed twice a day.",
      ],
    },
    {
      heading: "A shack at Sandpiper Point",
      paragraphs: [
        "The shingle shack at the end of Beach Road had sold chowder and fried clams for as long as anyone in Port Allery could remember. When its owners retired in 2021, they asked whether we would keep it going rather than let someone pull it down. We said yes before we had looked at the numbers, which Teodor has mentioned more than once since.",
        "We changed very little. Juno Haldane runs a short counter menu: haddock sandwiches on Mill buns, chowder, fried clams, a lobster roll and soft serve made with Ashby Creamery milk. It is open all day in summer and Thursday to Sunday through the winter, when the regulars, the dog walkers and the people who like a cold beach come in to warm up.",
      ],
    },
    {
      heading: "How we cook and who we buy from",
      paragraphs: [
        "Our fish comes off the Port Allery day boats, mostly from three skippers who call the Wharf when they are an hour out so we know what is coming. Oysters come from Fallow Creek Oysters, two coves down. Vegetables, eggs and lamb come from Hollin Farm, up the Ashby valley, where the Hollin family plans part of their planting around our menus and tells us when we are being unreasonable.",
        "Milk, butter and cheese come from Ashby Creamery, which also supplies the soft serve at the Point. Nothing is flown in. That means no tomatoes in February and no apologies for it. Maren and the chefs de cuisine write the menus together each week, Sidony Rusk bakes the desserts for all three kitchens, and we try to cook food that is warm, generous and clear about where it came from.",
      ],
    },
  ],
  quote: {
    text: "We do not have a philosophy so much as a phone list. If the boats come in with hake, we cook hake.",
    by: "Maren Osei-Lund, executive chef",
  },
};

export const home: { headline: string; intro: string; promise: { title: string; text: string }[]; closing: string } = {
  headline: "Cooked on the Calder Coast, from the boats and the valley",
  intro: "Saltgrass Kitchen is three restaurants within twenty minutes of each other: dinner on the working waterfront at the Wharf, a wood-fired hearth and a bakery in an old mill on the Ashby, and a chowder shack on the dunes at Sandpiper Point.",
  promise: [
    { title: "From the day boats", text: "Our fish is landed in Port Allery the morning we cook it. When the catch changes, the menu does too." },
    { title: "From the valley", text: "Vegetables, lamb and eggs from Hollin Farm, milk and cheese from Ashby Creamery. Nothing is flown in." },
    { title: "From the Mill", text: "Every loaf and bun on every table is baked at the Mill that morning, starting at four." },
  ],
  closing: "Book a table, buy a loaf, or just come for chowder. We will be here, cooking whatever came in.",
};

export const privateDining: { intro: string; details: string[] } = {
  intro: "Two rooms for the dinners that matter, and one deck for the ones that should be informal: rehearsal dinners, birthdays, retirements, a team that finally hit its numbers.",
  details: [
    "The Loft at Saltgrass Wharf is the old net loft above the dining room, with its own staircase and a long window over the harbor. It seats twenty-four at one table or several, or forty standing for oysters and drinks.",
    "The Granary at Saltgrass Mill sits above the hearth, with wide pine boards, iron columns and its own bar. It seats forty at long tables, family style, or seventy standing. It suits a wedding supper well.",
    "Each menu is planned with the chef de cuisine about two weeks ahead, once we know what the boats and Hollin Farm are likely to have. Pell Okafor will suggest drinks to match, or work to a budget if you give us one.",
    "In season, Saltgrass Point can be booked for an evening on the deck: chowder, a clambake and soft serve, with the beach as the dining room. Write to us and we will send dates and prices.",
  ],
};

export const giftCards: { intro: string; details: string[] } = {
  intro: "A Saltgrass gift card is good for dinner at the Wharf, a loaf and a drink at the Mill, or a great many fried clams at the Point.",
  details: [
    "Digital cards arrive by email within a few minutes, which makes them a reliable last-minute present. Printed cards come in a letterpress envelope and can be mailed to you or picked up at any of the three restaurants.",
    "Choose any amount from $25. Cards never expire and can be used at all three locations, for food, drinks, events and classes, across as many visits as it takes.",
    "Lost a card or need to check a balance? Write to hello@saltgrass.example with the card number or the purchaser's name and we will sort it out.",
  ],
};

export const contact: { intro: string; general: string; press: string; jobs: string } = {
  intro: "For reservations, call the restaurant directly or book online. For everything else, write to us and a real person will answer, usually within a day.",
  general: "hello@saltgrass.example",
  press: "press@saltgrass.example",
  jobs: "jobs@saltgrass.example",
};

export const seasonalPromos: { headline: string; text: string; link: "/menus/winter-tasting" | "/events" | "/private-dining" | "/gift-cards"; linkText: string; photo: "tart" | "wine" | "private-dining" | "oysters" }[] = [
  {
    headline: "The winter tasting menu",
    text: "Six courses at the Wharf through March, built on scallops, roots from Hollin Farm's cellars and Sidony's brown butter pear tart.",
    link: "/menus/winter-tasting",
    linkText: "See the winter menu",
    photo: "tart",
  },
  {
    headline: "Winter suppers and classes",
    text: "Oyster night, a whisky supper in the Granary, a morning baking with the Mill's bakers and more, from December to April.",
    link: "/events",
    linkText: "See what's on",
    photo: "oysters",
  },
  {
    headline: "Book the Loft or the Granary",
    text: "Holiday dinners for twelve to forty, with a menu planned around what the boats and the farm will have that week.",
    link: "/private-dining",
    linkText: "Plan a private dinner",
    photo: "private-dining",
  },
  {
    headline: "A gift that never expires",
    text: "Saltgrass gift cards from $25, good at all three restaurants. Digital cards arrive in minutes, which we will not tell anyone.",
    link: "/gift-cards",
    linkText: "Buy a gift card",
    photo: "wine",
  },
];
