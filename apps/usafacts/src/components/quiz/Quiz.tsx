import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { createSignal, For, onSettled, Show } from "solid-js";

type Node = { type: string; text?: string; content?: Node[]; marks?: { type: string }[] };

const hasText = (node: Node | undefined): boolean => Boolean(node?.text?.trim() || node?.content?.some(hasText));

/** The stored message with "The correct value is …" at the end of its last paragraph, as the live site writes it. */
function withAnswer(doc: RichTextValue, answer: string): RichTextValue {
  const content = [...(doc.content as Node[])];
  const tail: Node[] = [{ type: "text", text: " The correct value is " }, { type: "text", text: answer, marks: [{ type: "bold" }] }, { type: "text", text: "." }];
  const last = content.at(-1);
  if (last?.type === "paragraph") content[content.length - 1] = { ...last, content: [...(last.content ?? []), ...tail] };
  else content.push({ type: "paragraph", content: tail });
  return { content } as RichTextValue;
}

/**
 * A question with its options (QUIET-3): answering says whether the answer is right, from the stored answer, and
 * sends nothing. The chart of how others answered, which the live site asks its analytics service for, is left out.
 */
export default function Quiz(props: { question?: RichTextValue; options?: string[]; answer?: string; successText?: RichTextValue; errorText?: RichTextValue; id?: string; class?: string }) {
  const [result, setResult] = createSignal<"right" | "wrong">();
  // As live: Submit waits for an answer.
  const [chosen, setChosen] = createSignal(false);
  let form: HTMLFormElement | undefined;
  // An answer picked before the script ran counts once it does.
  onSettled(() => {
    if (form?.querySelector("input[name=answer]:checked")) setChosen(true);
  });
  return (
    <div id={props.id} class={["uf-quiz", props.class]}>
      <a class="uf-quiz-link body-sm" href="/weekly-fact-quiz">
        Quiz
      </a>
      <div class="uf-quiz-question display-3 uf-rich-text" data-cms-edit={editable("question")}>
        <RichText doc={props.question} />
      </div>
      <Show when={!result()}>
        <form
          ref={form}
          class="uf-quiz-form"
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault();
            const chosen = new FormData(event.currentTarget).get("answer");
            if (typeof chosen === "string") setResult(chosen === props.answer ? "right" : "wrong");
          }}
        >
          <fieldset>
            <legend class="uf-visually-hidden">Choose an answer</legend>
            <For each={props.options ?? []}>
              {(option) => (
                <label class="uf-quiz-option body-md">
                  <input type="radio" name="answer" value={option} required onChange={() => setChosen(true)} />
                  <span>{option}</span>
                </label>
              )}
            </For>
          </fieldset>
          <button type="submit" class="uf-btn uf-quiz-submit body-sm" data-size="small" disabled={!chosen()}>
            Submit
          </button>
        </form>
      </Show>
      <div class="uf-quiz-result uf-rich-text" role="status">
        <Show when={result()}>
          <Show
            when={result() === "right"}
            fallback={
              <Show
                when={hasText(props.errorText as Node | undefined)}
                fallback={
                  <p>
                    Oops, better dig into the data. The correct value is <strong>{props.answer}</strong>.
                  </p>
                }
              >
                <div data-cms-edit={editable("errorText")}>
                  <RichText doc={withAnswer(props.errorText!, props.answer ?? "")} />
                </div>
              </Show>
            }
          >
            <Show when={hasText(props.successText as Node | undefined)} fallback={<p>Nice work, that's right!</p>}>
              <div data-cms-edit={editable("successText")}>
                <RichText doc={props.successText} />
              </div>
            </Show>
          </Show>
        </Show>
      </div>
    </div>
  );
}
