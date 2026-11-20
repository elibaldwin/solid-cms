import { editable } from "@cms/solid/edit";

/** The shop's name and mark. */
export default function Brand(props: { tagline: string; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["fern-brand", props.class]}>
      <a href="/" class="fern-brand-link" aria-label="Fernhill Supply, home">
        <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="currentColor" />
          <path class="fern-brand-hill" d="M10 36 L20 18 L26 28 L30 22 L38 36 Z" />
          <circle class="fern-brand-sun" cx="33" cy="14" r="3.5" />
        </svg>
        <span>Fernhill Supply</span>
      </a>
      <p class="fern-brand-tagline" data-cms-edit={editable("tagline")}>
        {props.tagline}
      </p>
    </div>
  );
}
