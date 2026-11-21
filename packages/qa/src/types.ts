/** What a comment is about. */
export const KINDS = ["bug", "ux", "idea", "question"] as const;
export const SEVERITIES = ["low", "medium", "high"] as const;
export type Kind = (typeof KINDS)[number];
export type Severity = (typeof SEVERITIES)[number];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The data-*, aria-* and role attributes on the picked element or one of its ancestors. */
export interface Marked {
  element: string;
  attributes: Record<string, string>;
}

export interface Picked {
  selector: string;
  text: string;
  box: Box;
  marks: Marked[];
  /** The selector of the iframe the element is in, when it is in one. */
  frame?: string;
}

export interface LogEntry {
  level: "error" | "warn" | "uncaught" | "rejection";
  message: string;
  at: string;
  frame?: boolean;
}

export interface Screen {
  name: string;
  params: Record<string, string>;
}

/** What the overlay captures with every comment. */
export interface Context {
  app: string;
  url: string;
  title: string;
  screen: Screen;
  element: Picked | null;
  viewport: { width: number; height: number; devicePixelRatio: number; scrollX: number; scrollY: number };
  /** `shown` is the scheme on screen (QAT-3); `colorScheme` is what the page declares, such as "light dark". */
    scheme: { shown?: "light" | "dark"; prefers: "light" | "dark"; colorScheme: string };
  userAgent: string;
  time: string;
  logs: LogEntry[];
}

export interface Revision {
  at: string;
  text: string;
  kind: Kind;
  severity?: Severity;
  flow: string | null;
}

export interface Comment {
  id: string;
  app: string;
  flow: string | null;
  kind: Kind;
  severity?: Severity;
  text: string;
  images: string[];
  context: Context;
  createdAt: string;
  updatedAt: string;
  history: Revision[];
}

export interface Flow {
  id: string;
  app: string;
  title: string;
  start: string;
  steps: string[];
}
