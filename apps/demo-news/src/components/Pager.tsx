import { Show } from "solid-js";

/** Newer and older links for a list that is read a page at a time. Other parameters of the address are kept. */
export default function Pager(props: { page: number; pages: number; params?: Record<string, string>; label: string }) {
  const to = (page: number) => {
    const query = new URLSearchParams({ ...props.params, page: String(page) });
    if (page === 1) query.delete("page");
    const text = query.toString();
    return text ? `?${text}` : "?";
  };
  return (
    <Show when={props.pages > 1}>
      <nav class="ledger-pager" aria-label={props.label}>
        <Show when={props.page > 1}>
          <a rel="prev" href={to(props.page - 1)}>Newer</a>
        </Show>
        <span>{`Page ${props.page} of ${props.pages}`}</span>
        <Show when={props.page < props.pages}>
          <a rel="next" href={to(props.page + 1)}>Older</a>
        </Show>
      </nav>
    </Show>
  );
}
