/** One page of every page type, with the interactive components each uses. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: [] },
  { type: "location", path: "/locations/wharf", id: "location-wharf", interactive: ["OpenNow", "Gallery"] },
  { type: "menu", path: "/menus/wharf-dinner", id: "menu-wharf-dinner", interactive: ["MenuBoard"] },
  { type: "event", path: "/events/winter-oyster-night", id: "event-winter-oyster-night", interactive: [] },
  { type: "our story", path: "/our-story", id: "page-story", interactive: [] },
  { type: "reservation step", path: "/reserve/time", id: "page-reserve-time", interactive: ["Reservation"] },
  { type: "contact", path: "/contact", id: "page-contact", interactive: [] },
] as const;

export const schemes = ["light", "dark"] as const;

export const islands = ["OpenNow", "MenuBoard", "Gallery", "Reservation"] as const;
