import { Button } from "@cms/ui";
import { Show, createSignal } from "solid-js";
import type { ActionExtension, EditorContext } from "../extensions";

const words = (value: unknown) => (typeof value === "string" ? value.trim() : value === undefined || value === null ? "" : JSON.stringify(value));

/** ABOUT-5: a plugin's action beside the field it fills. It says what it does, and asks before replacing a value. */
export function FieldAction(props: { action: ActionExtension; context: EditorContext }) {
  const [asking, setAsking] = createSignal<unknown>(undefined);
  const put = (value: unknown) => {
    setAsking(undefined);
    props.context.dispatch({ type: "setField", path: [props.action.field], value });
  };
  const run = () => {
    const next = props.action.value(props.context);
    const now = props.context.fields[props.action.field];
    if (words(next) === "" || words(next) === words(now)) return;
    if (words(now) === "") return put(next);
    setAsking(() => next);
  };
  return (
    <div class="cms-field-action">
      <Show
        when={asking() !== undefined}
        fallback={
          <>
            <Button size="sm" variant="secondary" onClick={run}>
              {props.action.label}
            </Button>
            <span class="cms-muted">{props.action.description}</span>
          </>
        }
      >
        <p role="alert">
          Replace “{words(props.context.fields[props.action.field])}” with “{words(asking())}”?
        </p>
        <Button size="sm" variant="primary" onClick={() => put(asking())}>
          Replace
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setAsking(undefined)}>
          Keep it
        </Button>
      </Show>
    </div>
  );
}
