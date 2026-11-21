/** One page of every page type, with the interactive components each uses. The scheme switch is in the header, on every page. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: ["SchemeToggle"] },
  { type: "location", path: "/locations/wharf", id: "location-wharf", interactive: ["OpenNow", "Gallery", "SchemeToggle"] },
  { type: "menu", path: "/menus/wharf-dinner", id: "menu-wharf-dinner", interactive: ["MenuBoard", "SchemeToggle"] },
  { type: "event", path: "/events/winter-oyster-night", id: "event-winter-oyster-night", interactive: ["SchemeToggle"] },
  { type: "our story", path: "/our-story", id: "page-story", interactive: ["SchemeToggle"] },
  { type: "reservation step", path: "/reserve/time", id: "page-reserve-time", interactive: ["Reservation", "SchemeToggle"] },
  { type: "contact", path: "/contact", id: "page-contact", interactive: ["SchemeToggle"] },
] as const;

export const schemes = ["light", "dark"] as const;

/** More published pages the specs visit, and the ones QA round 1 commented on: the site checks read these too. */
export const visits = ["/menus/mill-dinner", "/reserve", "/private-dining", "/events", "/press"] as const;

export const islands = ["OpenNow", "MenuBoard", "Gallery", "Reservation", "SchemeToggle"] as const;
