import { SECTION_PROPERTIES, STYLE_SECTIONS, schemeAttribute, sectionOf, variantOf, type Block, type CmsConfig, type ResolvedStyleRules, type StyleSection, type StyleValue } from "@cms/core";
import type { PreviewBridge } from "@cms/solid";
import { EmptyState, IconButton, Menu, Section, SegmentedControl, Select } from "@cms/ui";
import { Braces, ClipboardPaste, Copy, Ellipsis, Eraser } from "@cms/ui/icons";
import { For, Show, createEffect, createSignal, createStore } from "solid-js";
import type { Breakpoint } from "../viewport";
import { AllStyles } from "./AllStyles";
import { StyleProvider, type StyleContext } from "./context";
import { anySet, changesFor, conditionOf, overriddenAt, resolveStyle, type Scope } from "./model";
import { BackgroundSection, BorderSection, CustomSection, EffectsSection, LayoutSection, PositionSection, SizeSection, SpacingSection, TypographySection, VisibilitySection } from "./sections";

const TITLES: Record<StyleSection, string> = {
  layout: "Layout",
  size: "Size",
  spacing: "Spacing",
  position: "Position",
  typography: "Typography",
  background: "Background",
  border: "Border",
  effects: "Effects",
  visibility: "Visibility",
  custom: "Custom CSS",
};
/** The states the panel offers. "focus" is still compiled for content that has it, but new work uses focus-visible. */
const STATES = [
  { value: "", label: "Default" },
  { value: "hover", label: "Hover" },
  { value: "focus-visible", label: "Focus" },
  { value: "active", label: "Active" },
  // Not a state of the block but the visitor's color scheme: a value for dark, over the block's own (VIEW-7).
  { value: "dark", label: "Dark" },
] as const;
const OPEN_KEY = "cms-style-sections";
const DEFAULT_OPEN: StyleSection[] = ["layout", "size", "spacing", "typography"];
const EVERY_PROPERTY = [...new Set([...Object.values(SECTION_PROPERTIES).flat(), "width", "height"])];

const storedOpen = (): StyleSection[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "null") as unknown;
    return Array.isArray(stored) ? (stored as StyleSection[]) : DEFAULT_OPEN;
  } catch {
    return DEFAULT_OPEN;
  }
};

/**
 * A block's styles, in sections of dedicated controls. Everything is edited for one breakpoint, which is always
 * the one the preview is showing, and one state. Set, inherited and unset values look different, and each section
 * shows a dot when something in it is set here.
 */
export function StylePanel(props: {
  config: CmsConfig;
  block: Block;
  /** The breakpoint being edited. Choosing one wider than the preview widens it. */
  breakpoint: string;
  breakpoints: readonly Breakpoint[];
  onBreakpoint: (breakpoint: string) => void;
  /** What the block is called, for the dialog of all its styles. */
  label: string;
  /** The preview's width, which decides the breakpoints in force. */
  width: number;
  /** The breakpoint left when the preview was narrowed under it. */
  left?: string | null;
  /** What this user may style on this block. */
  rules: ResolvedStyleRules;
  bridge: PreviewBridge | undefined;
  /** Changes when the preview's size or scheme does, so computed values are read again. */
  viewKey: string;
  onChange: (condition: string, values: Record<string, StyleValue | null>) => void;
  /** Chooses one of the component's variants. Undefined is its first, the default. */
  onVariant: (variant: string | undefined) => void;
  /** Copying, pasting and clearing whole sets of styles. */
  actions: { copy: () => void; paste: () => void; canPaste: boolean; clear: () => void };
}) {
  const [state, setState] = createSignal("");
  const [modes, setModes] = createStore<Record<string, "token" | "raw">>({});
  const [computed, setComputed] = createSignal<Record<string, string>>({});
  const [open, setOpen] = createSignal<StyleSection[]>(storedOpen());
  const [showAll, setShowAll] = createSignal(false);
  const scope = (): Scope => ({
    breakpoint: props.breakpoint,
    state: state(),
    breakpoints: props.breakpoints.map((breakpoint) => breakpoint.name),
    inForce: props.breakpoints.filter((breakpoint) => breakpoint.min <= props.width).map((breakpoint) => breakpoint.name),
  });
  const condition = () => conditionOf(props.breakpoint, state());

  // Computed values come from the preview once it has drawn the change: one frame after anything they depend on.
  createEffect(
    () => [props.bridge, props.block.id, JSON.stringify(props.block.styles ?? {}), props.block.variant, props.viewKey] as const,
    ([bridge, id]) => {
      const handle = requestAnimationFrame(() => requestAnimationFrame(() => setComputed(bridge?.computedStyle(id, EVERY_PROPERTY) ?? {})));
      return () => cancelAnimationFrame(handle);
    },
  );

  const context: StyleContext = {
    get config() {
      return props.config;
    },
    scope,
    styles: () => props.block.styles,
    resolve: (property) => resolveStyle(props.block.styles, scope(), property),
    overriddenAt: (property) => overriddenAt(props.block.styles, scope(), property),
    editAt: (breakpoint) => props.onBreakpoint(breakpoint),
    computed: (property) => computed()[property] ?? "",
    set: (property, value) => props.onChange(condition(), changesFor(props.block.styles?.[condition()], property, value)),
    setMany: (changes, where) => props.onChange(where ?? condition(), changes),
    rawAllowed: () => props.rules.raw,
    mode(property) {
      if (!props.rules.raw) return "token";
      const chosen = modes[property];
      if (chosen) return chosen;
      const resolved = resolveStyle(props.block.styles, scope(), property);
      return resolved.status !== "unset" && "raw" in resolved.value ? "raw" : "token";
    },
    setMode: (property, mode) =>
      setModes((draft) => {
        draft[property] = mode;
      }),
  };

  const variants = () =>
    Object.entries(props.config.components.get(props.block.type)?.variants ?? {}).map(([name, variant]) => ({ value: name, label: variant.label ?? name[0]!.toUpperCase() + name.slice(1).replace(/-/g, " ") }));
  const chooseVariant = (name: string) => props.onVariant(name === variants()[0]?.value ? undefined : name);
  const currentVariant = () => variantOf(props.config.components.get(props.block.type), props.block) ?? "";
  const toggle = (section: StyleSection, isOpen: boolean) => {
    const next = isOpen ? [...open(), section] : open().filter((name) => name !== section);
    setOpen(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify(next));
  };
  const hasValues = (section: StyleSection) => {
    if (section === "visibility") return props.breakpoints.some((breakpoint) => SECTION_PROPERTIES.visibility[0]! in (props.block.styles?.[breakpoint.name] ?? {})) || SECTION_PROPERTIES.visibility[0]! in (props.block.styles?.[""] ?? {});
    if (section === "custom") return Object.keys(props.block.styles?.[condition()] ?? {}).some((property) => sectionOf(property) === "custom");
    return anySet(props.block.styles, scope(), SECTION_PROPERTIES[section]);
  };
  const sections = () => STYLE_SECTIONS.filter((section) => props.rules.sections.has(section));
  const ranges = () => {
    const all = [{ name: "", min: 0 }, ...props.breakpoints];
    return all.map((breakpoint, index) => {
      const next = all[index + 1];
      const span = next ? (breakpoint.min ? `${breakpoint.min}px to ${next.min - 1}px` : `up to ${next.min - 1}px`) : breakpoint.min ? `${breakpoint.min}px and up` : "every width";
      return { name: breakpoint.name, label: `${breakpoint.name || "Base"}, ${span}` };
    });
  };
  /** A property typed into Custom CSS that has a control of its own: open that section and point at the control. */
  const reveal = (property: string) => {
    const section = sectionOf(property);
    if (!open().includes(section)) toggle(section, true);
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(`.cms-style [data-property="${CSS.escape(property)}"]`);
      row?.scrollIntoView({ block: "center" });
      row?.querySelector<HTMLElement>("input, button, select")?.focus();
      row?.setAttribute("data-flash", "");
      setTimeout(() => row?.removeAttribute("data-flash"), 1200);
    });
  };

  return (
    <StyleProvider value={context}>
      <section class="cms-style" aria-label="Styles">
        <Show when={variants().length > 0}>
          <div class="cms-style-variant">
            <span class="cms-style-label">Variant</span>
            <Show
              when={variants().length <= 4}
              fallback={<Select size="sm" aria-label="Variant" value={currentVariant()} onChange={(event) => chooseVariant(event.currentTarget.value)} options={variants()} />}
            >
              <SegmentedControl size="sm" fill label="Variant" value={currentVariant()} onChange={chooseVariant} options={variants()} />
            </Show>
            <p class="cms-style-scope-note cms-muted">Styles set below override the variant on this block only.</p>
          </div>
        </Show>
        <div class="cms-style-scope">
          <div class="cms-style-scope-row">
            <span class="cms-style-label">Breakpoint</span>
            <Select
              size="sm"
              aria-label="Breakpoint"
              value={props.breakpoint}
              onChange={(event) => props.onBreakpoint(event.currentTarget.value)}
              options={[{ value: "", label: "Base · every width" }, ...props.breakpoints.map((breakpoint) => ({ value: breakpoint.name, label: `${breakpoint.name} · ${breakpoint.min}px and up` }))]}
            />
            <Menu
              label="Style actions"
              placement="bottom-end"
              items={[
                { label: "View all styles", icon: Braces, onSelect: () => setShowAll(true) },
                { separator: true },
                { label: "Copy styles", icon: Copy, onSelect: () => props.actions.copy() },
                { label: "Paste styles", icon: ClipboardPaste, disabled: !props.actions.canPaste, onSelect: () => props.actions.paste() },
                { separator: true },
                { label: `Clear styles at ${props.breakpoint || "the base"}`, icon: Eraser, danger: true, onSelect: () => props.actions.clear() },
              ]}
              trigger={(trigger) => <IconButton size="sm" icon={Ellipsis} label="Style actions" {...trigger} />}
            />
          </div>
          <SegmentedControl size="sm" fill label="State" value={state()} onChange={setState} options={STATES.filter((option) => option.value !== "dark" || schemeAttribute(props.config)).map((option) => ({ ...option }))} />
          <Show when={props.left}>
            {(left) => (
              <p class="cms-style-scope-note" role="status">
                Back to Base: the preview is narrower than {left()}.
              </p>
            )}
          </Show>
          <p class="cms-style-scope-note cms-muted">
            Applies {props.breakpoint ? `from ${props.breakpoints.find((breakpoint) => breakpoint.name === props.breakpoint)?.min}px up` : "at every width"}
            {state() === "dark"
              ? ", when the visitor's color scheme is dark. Preview in dark to see it"
              : state()
                ? `, while the block is in its ${STATES.find((option) => option.value === state())?.label.toLowerCase()} state`
                : ""}
            .
          </p>
        </div>
        <Show when={sections().length > 0} fallback={<EmptyState size="sm" title="Nothing to style here" description="This block's styles can't be changed on this page." />}>
          <For each={sections()}>
            {(section) => (
              <Section
                title={TITLES[section]}
                open={open().includes(section)}
                onOpenChange={(isOpen) => toggle(section, isOpen)}
                indicator={hasValues(section)}
                indicatorLabel={section === "visibility" ? "Hidden at some width" : "Set for this breakpoint and state"}
              >
                {section === "layout" ? (
                  <LayoutSection />
                ) : section === "size" ? (
                  <SizeSection />
                ) : section === "spacing" ? (
                  <SpacingSection />
                ) : section === "position" ? (
                  <PositionSection />
                ) : section === "typography" ? (
                  <TypographySection />
                ) : section === "background" ? (
                  <BackgroundSection />
                ) : section === "border" ? (
                  <BorderSection />
                ) : section === "effects" ? (
                  <EffectsSection />
                ) : section === "visibility" ? (
                  <VisibilitySection ranges={ranges()} />
                ) : (
                  <CustomSection onDedicated={reveal} sectionTitle={(property) => TITLES[sectionOf(property)]} />
                )}
              </Section>
            )}
          </For>
        </Show>
      </section>
      <AllStyles config={props.config} block={props.block} label={props.label} open={showAll()} onClose={() => setShowAll(false)} />
    </StyleProvider>
  );
}
