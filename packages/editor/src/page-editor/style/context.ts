import type { BlockStyles, CmsConfig, StyleValue } from "@cms/core";
import { createContext, useContext } from "solid-js";
import type { Resolved, Scope } from "./model";

/** What every control in the style panel works with: the block's styles for the scope being edited. */
export interface StyleContext {
  config: CmsConfig;
  scope: () => Scope;
  /** The block's styles, every condition. */
  styles: () => BlockStyles | undefined;
  /** What a property is here: set, inherited or unset. */
  resolve: (property: string) => Resolved;
  /** The wider breakpoint whose value for the property hides this one's at the preview's width (BP-3). */
  overriddenAt: (property: string) => string | undefined;
  /** Edits another breakpoint instead. */
  editAt: (breakpoint: string) => void;
  /** What the property computes to in the preview right now. Shown, muted, where nothing is set. */
  computed: (property: string) => string;
  /** Sets a property for the scope, or with null resets it. One undo step. */
  set: (property: string, value: StyleValue | null) => void;
  /** Sets and resets several at once, as one undo step. Another condition than the scope's can be named. */
  setMany: (changes: Record<string, StyleValue | null>, condition?: string) => void;
  /** Whether this user may enter raw values, or only choose tokens. */
  rawAllowed: () => boolean;
  /** Whether a property is being entered as a token or as a raw value, and the switch between the two. */
  mode: (property: string) => "token" | "raw";
  setMode: (property: string, mode: "token" | "raw") => void;
}

const Context = createContext<StyleContext>();
export const StyleProvider = Context;
export const useStyle = () => useContext(Context);
