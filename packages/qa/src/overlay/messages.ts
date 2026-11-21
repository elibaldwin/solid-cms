import type { Box, LogEntry, Picked } from "../types";

/** What the top window and a frame's script say to each other. */
export type Message =
  | { qa: "pick-start" }
  | { qa: "pick-stop" }
  | { qa: "hover"; box: Box | null }
  | { qa: "pick"; picked: Picked }
  | { qa: "pick-cancel" }
  | { qa: "log"; entry: LogEntry };

export const isMessage = (data: unknown): data is Message => typeof data === "object" && data !== null && typeof (data as { qa?: unknown }).qa === "string";
