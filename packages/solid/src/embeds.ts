import type { Block } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { createContext, useContext } from "solid-js";

/** Renders a block that is embedded in rich text. */
export type EmbedRenderer = (block: Block) => JSX.Element;

// The default is null, not undefined: reading a context that has neither a provider nor a default throws.
export const EmbedContext = createContext<EmbedRenderer | null>(null);
export const useEmbed = (): EmbedRenderer | null => useContext(EmbedContext);
