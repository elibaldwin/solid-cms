import { tidyAddress, type CmsConfig } from "@cms/core";
import { Input } from "@cms/ui";
import { Show, createSignal } from "solid-js";

/**
 * A web address, tidied on paste and on leaving the field, never while typing (INPUT-7): the field then shows what is
 * kept. What can't be read isn't kept: the field says so, and holds what it held before.
 */
export function AddressInput(props: { config: CmsConfig; value: string; onChange: (value: string) => void; label?: string | undefined; id?: string | undefined; placeholder?: string | undefined }) {
  const [typed, setTyped] = createSignal<string | null>(null);
  const [problem, setProblem] = createSignal<string | null>(null);
  const shown = () => typed() ?? props.value;
  const settle = (text: string) => {
    const tidied = tidyAddress(text, props.config.site);
    if (!tidied.ok) {
      setTyped(text);
      setProblem(tidied.message);
      return;
    }
    setTyped(null);
    setProblem(null);
    if (tidied.value !== props.value) props.onChange(tidied.value);
  };
  return (
    <>
      <Input
        type="text"
        inputmode="url"
        id={props.id}
        aria-label={props.label}
        placeholder={props.placeholder}
        aria-invalid={problem() ? "true" : undefined}
        value={shown()}
        onInput={(event) => {
          const text = event.currentTarget.value;
          // A paste is entered whole, so it is tidied at once; what is typed waits until the field is left.
          if ((event as InputEvent).inputType === "insertFromPaste") return settle(text);
          setTyped(text);
          setProblem(null);
          if (tidyAddress(text, props.config.site).ok) props.onChange(text);
        }}
        onBlur={(event) => settle(event.currentTarget.value)}
      />
      <Show when={problem()}>{(message) => <p class="cms-field-error" role="alert">{message()}</p>}</Show>
    </>
  );
}
