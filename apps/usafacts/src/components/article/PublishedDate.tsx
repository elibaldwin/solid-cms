import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Match, Switch } from "solid-js";
import { Icon } from "../../icons/Icon";
import { part } from "../../fidelity";

const short = (date: unknown): string | undefined => {
  if (typeof date !== "string" && typeof date !== "number") return undefined;
  const at = new Date(date);
  return Number.isNaN(at.getTime()) ? undefined : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at);
};

/** "Published Jun 23, 2025", or "Updated …" once the two dates differ by a day or more, as the site writes them. */
export function publishedText(published: unknown, updated: unknown): string {
  const [first, last] = [short(published), short(updated)];
  if (first && last) return first === last ? `Published ${first}` : `Updated ${last}`;
  if (first) return `Published ${first}`;
  return last ? `Updated ${last}` : "Published";
}

interface Node {
  text?: string;
  content?: Node[];
}
const textOf = (node: Node | undefined): string => (node?.text ?? "") + (node?.content ?? []).map(textOf).join("");

/** The byline a format shows (SHELL-4): analyst notes and the viz lab name their writer, brand content only a written byline. */
export function bylineOf(format: string, byline: RichTextValue | undefined, author: { name?: string; surname?: string } | undefined): "byline" | "author" | undefined {
  const written = textOf(byline as Node | undefined).trim() !== "";
  if (format === "analyst-notes-page" || format === "viz-lab-page") return written ? "byline" : author?.name ? "author" : undefined;
  if (format === "brand-content-page") return written ? "byline" : undefined;
  return undefined;
}

/** The date an article was published or updated, and who wrote it, beside the article from lg up. */
export default function PublishedDate(props: { published?: unknown; updated?: unknown; format: string; byline?: RichTextValue; author?: { name?: string; surname?: string } }) {
  const by = () => bylineOf(props.format, props.byline, props.author);
  return (
    <div class="uf-published">
      <span class="uf-published-icon" aria-hidden="true">
        <Icon name="published" />
      </span>
      <div class="uf-published-text body-sm">
        <span class="uf-published-date">{publishedText(props.published, props.updated)}</span>
        <span class="uf-published-by" {...part("byline")}>
          <Switch
            fallback={
              <>
                by the <a href="/editorial-guidelines">USAFacts team</a>
              </>
            }
          >
            <Match when={by() === "byline"}>
              by{" "}
              <span class="uf-byline" data-cms-edit={editable("byline")}>
                <RichText doc={props.byline} />
              </span>
            </Match>
            <Match when={by() === "author"}>
              by {props.author?.name}
              {props.author?.surname ? ` ${props.author.surname[0]}.` : ""}
            </Match>
            <Match when={props.format === "viz-lab-page"}>
              by <a href="/the-viz-lab">The Viz Lab</a>
            </Match>
          </Switch>
        </span>
      </div>
    </div>
  );
}
