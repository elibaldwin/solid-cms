import { STYLE_STATES, breakpointsOf, type Block, type CmsConfig, type StyleValue } from "@cms/core";
import { For, Show, createSignal } from "solid-js";

/** Properties offered when adding a declaration. Any other property can be typed in. */
const COMMON = [
  "color", "background-color", "padding", "margin", "gap", "font-size", "font-weight", "text-align",
  "border-radius", "border", "max-width", "width", "display",
];

/** Which token group suits a property, by the property's name. */
function tokenGroup(property: string): string | undefined {
  if (property.includes("color")) return "color";
  if (/^(padding|margin|gap|inset|top|right|bottom|left)/.test(property)) return "spacing";
  if (property === "font-size") return "text";
  if (property.includes("radius")) return "radius";
  if (property.includes("shadow")) return "shadow";
  return undefined;
}

function tokensFor(config: CmsConfig, property: string): string[] {
  const names = Object.keys(config.tokens).filter((name) => !name.startsWith("breakpoint."));
  const group = tokenGroup(property);
  const matching = group ? names.filter((name) => name.startsWith(`${group}.`)) : [];
  return matching.length > 0 ? matching : names;
}

/**
 * Per-block CSS: a breakpoint and state switcher, then the declarations for that condition.
 * Each value is either a design token, stored by name, or a raw CSS value.
 */
export function StylePanel(props: {
  config: CmsConfig;
  block: Block;
  breakpoint: string;
  onBreakpoint: (breakpoint: string) => void;
  onChange: (condition: string, property: string, value: StyleValue | undefined) => void;
}) {
  const [state, setState] = createSignal("");
  const [adding, setAdding] = createSignal("");
  const condition = () => `${props.breakpoint}${state() ? `:${state()}` : ""}`;
  const declarations = () => Object.entries(props.block.styles?.[condition()] ?? {});
  const set = (property: string, value: StyleValue | undefined) => props.onChange(condition(), property, value);

  const add = () => {
    const property = adding().trim();
    if (!property) return;
    const [first] = tokenGroup(property) ? tokensFor(props.config, property) : [];
    set(property, first ? { token: first } : { raw: "initial" });
    setAdding("");
  };

  return (
    <section aria-label="Styles">
      <h2>Styles</h2>
      <label class="cms-field">
        <span>Breakpoint</span>
        <select value={props.breakpoint} onChange={(event) => props.onBreakpoint(event.currentTarget.value)}>
          <option value="">Base</option>
          <For each={breakpointsOf(props.config)}>
            {(breakpoint) => (
              <option value={breakpoint.name}>
                {breakpoint.name} (≥ {breakpoint.minWidth})
              </option>
            )}
          </For>
        </select>
      </label>
      <label class="cms-field">
        <span>State</span>
        <select value={state()} onChange={(event) => setState(event.currentTarget.value)}>
          <option value="">Default</option>
          <For each={STYLE_STATES}>{(name) => <option value={name}>:{name}</option>}</For>
        </select>
      </label>

      <For each={declarations()}>
        {([property, value]) => (
          <fieldset class="cms-declaration">
            <legend>{property}</legend>
            <select
              aria-label={`${property} source`}
              value={"token" in value ? "token" : "raw"}
              onChange={(event) =>
                set(property, event.currentTarget.value === "token" ? { token: tokensFor(props.config, property)[0] ?? "" } : { raw: "initial" })
              }
            >
              <option value="token">Token</option>
              <option value="raw">Raw</option>
            </select>
            <Show
              when={"token" in value ? value : undefined}
              fallback={
                <input
                  type="text"
                  aria-label={`${property} value`}
                  value={"raw" in value ? value.raw : ""}
                  onInput={(event) => set(property, { raw: event.currentTarget.value })}
                />
              }
            >
              {(token) => (
                <select aria-label={`${property} token`} value={token().token} onChange={(event) => set(property, { token: event.currentTarget.value })}>
                  <For each={tokensFor(props.config, property)}>{(name) => <option value={name}>{name}</option>}</For>
                </select>
              )}
            </Show>
            <button type="button" aria-label={`Remove ${property}`} onClick={() => set(property, undefined)}>
              ×
            </button>
          </fieldset>
        )}
      </For>

      <div class="cms-add">
        <input
          type="text"
          list="cms-css-properties"
          aria-label="New style property"
          placeholder="Add a property"
          value={adding()}
          onInput={(event) => setAdding(event.currentTarget.value)}
          onKeyDown={(event) => event.key === "Enter" && add()}
        />
        <datalist id="cms-css-properties">
          <For each={COMMON}>{(property) => <option value={property} />}</For>
        </datalist>
        <button type="button" onClick={add}>
          Add
        </button>
      </div>
    </section>
  );
}
