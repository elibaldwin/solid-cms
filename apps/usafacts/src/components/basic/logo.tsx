/** The site's mark, a waving flag drawn in lines, in the current color. */
export function Logo(props: { class?: string }) {
  return (
    <svg class={props.class} viewBox="0 0 80 52" aria-hidden="true">
      <path d="M6 14c10-8 20-8 30-2s20 6 30-2v24c-10 8-20 8-30 2s-20-6-30 2z M6 14v34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}
