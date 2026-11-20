import { createSignal } from "solid-js";

/** What a visitor has chosen so far on the way to a table. */
export interface Progress {
  location?: string;
  party?: number;
  date?: string;
  time?: string;
}

const KEY = "saltgrass-reservation";

/**
 * The reservation in progress, shared by the steps. Each step is its own page and island, so the choices live in
 * the browser's session storage between them, behind a signal for the step that shows them.
 */
const [progress, setProgress] = createSignal<Progress>({});

export const reservation = {
  progress,
  load() {
    try {
      setProgress(JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Progress);
    } catch {
      setProgress({});
    }
  },
  choose(change: Progress) {
    const next = { ...progress(), ...change };
    // A different restaurant or party size can make the chosen time wrong.
    if (change.location && change.location !== progress().location) delete next.time;
    if (change.party && change.party !== (progress().party ?? 2)) delete next.time;
    if (change.date && change.date !== progress().date) delete next.time;
    setProgress(next);
    sessionStorage.setItem(KEY, JSON.stringify(next));
  },
  clear() {
    setProgress({});
    sessionStorage.removeItem(KEY);
  },
};
