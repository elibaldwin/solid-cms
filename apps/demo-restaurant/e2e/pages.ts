/** One page of every page type, with the interactive components each uses. The header, with its scheme switch, is an island on every page. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: ["Header"] },
  { type: "location", path: "/locations/wharf", id: "location-wharf", interactive: ["OpenNow", "Gallery", "Header"] },
  { type: "menu", path: "/menus/wharf-dinner", id: "menu-wharf-dinner", interactive: ["MenuBoard", "Header"] },
  { type: "event", path: "/events/winter-oyster-night", id: "event-winter-oyster-night", interactive: ["Header"] },
  { type: "our story", path: "/our-story", id: "page-story", interactive: ["Header"] },
  { type: "reservation step", path: "/reserve/time", id: "page-reserve-time", interactive: ["Reservation", "Header"] },
  { type: "contact", path: "/contact", id: "page-contact", interactive: ["Header"] },
] as const;

export const schemes = ["light", "dark"] as const;

/** More published pages the specs visit, and the ones QA round 1 commented on: the site checks read these too. */
export const visits = ["/menus/mill-dinner", "/reserve", "/private-dining", "/events", "/press"] as const;

export const islands = ["OpenNow", "MenuBoard", "Gallery", "Reservation", "Header"] as const;
