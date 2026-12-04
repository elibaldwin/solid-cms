import { isEditing } from "@cms/solid/edit";
import { createMemo, Show } from "solid-js";
import { PageCards, type PageCard } from "../page-cards";

interface Question {
  defaultAnswerPage?: (PageCard & { readingTime?: number }) | null;
}

/**
 * The answers to the questions most recently asked in the chosen categories (REL-2): each question's default answer
 * page, from the query in the page's statement. The live site's "Load more" isn't drawn.
 */
export default function RecentlyAskedQuestions(props: { questions?: unknown; id?: string }) {
  const cards = createMemo(() =>
    (((props.questions as { items?: Question[] } | undefined)?.items ?? []) as Question[]).flatMap((question) => {
      const page = question.defaultAnswerPage;
      return page?.title && page.path ? [{ ...page, type: "answer-page" }] : [];
    }),
  );
  return (
    <Show
      when={cards().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">
            Choose a category to list its recently asked questions.
          </p>
        </Show>
      }
    >
      <section id={props.id} class="uf-index">
        <PageCards cards={cards()} tile="Standard" />
      </section>
    </Show>
  );
}
