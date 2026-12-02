import type { AnyField, Block, CmsConfig, CmsPlugin, Op } from "@cms/core";
import type { Component } from "solid-js";

/** What a custom field input receives: the value, a setter, and the field's validation state. */
export interface FieldInputProps {
  config: CmsConfig;
  field: AnyField;
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  /** The validation problem with the current value, if there is one. */
  issue: string | undefined;
}

export interface FieldInputExtension {
  /** Replace the default input for every field of this kind... */
  kind?: string;
  /** ...or only for the fields this accepts. */
  match?: (field: AnyField, label: string) => boolean;
  component: Component<FieldInputProps>;
}

/** What panels and toolbar actions can see and do in the page editor. */
export interface EditorContext {
  config: CmsConfig;
  /** The page's content type and its own fields. */
  type: string;
  fields: Record<string, unknown>;
  blocks: Block[];
  selected: Block | undefined;
  /** Applies an edit. It goes through the same history and preview sync as the editor's own edits. */
  dispatch: (op: Op) => void;
}

export interface PanelExtension {
  id: string;
  title: string;
  component: Component<EditorContext>;
}

/**
 * An action on one of the page's fields (ABOUT-5): drawn beside that field, saying what it will do. A value already
 * in the field is replaced only once the person agrees.
 */
export interface ActionExtension {
  id: string;
  label: string;
  /** The page field it fills. */
  field: string;
  /** What it will do, in a sentence. */
  description: string;
  /** The value it puts in the field; undefined when it has none to give. */
  value: (context: EditorContext) => unknown;
}

/** A plugin's contribution to the editor. Keep components behind `lazy`, so the config stays light. */
export interface EditorExtensions {
  inputs?: readonly FieldInputExtension[];
  panels?: readonly PanelExtension[];
  actions?: readonly ActionExtension[];
}

/** A plugin that may extend the editor. The default is for plugins that register no components of their own. */
export type EditorPlugin<Impl = never> = CmsPlugin<Impl, EditorExtensions>;

/** Every plugin's editor extensions, in plugin order. */
export function extensionsOf(config: CmsConfig): Required<EditorExtensions> {
  const all = config.plugins.map((plugin) => (plugin.editor ?? {}) as EditorExtensions);
  return {
    inputs: all.flatMap((extension) => extension.inputs ?? []),
    panels: all.flatMap((extension) => extension.panels ?? []),
    actions: all.flatMap((extension) => extension.actions ?? []),
  };
}
