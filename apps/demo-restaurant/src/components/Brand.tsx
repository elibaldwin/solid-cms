import { editable } from "@cms/solid/edit";

/** The group's name and mark. */
export default function Brand(props: { tagline: string; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["salt-brand", props.class]}>
      <a href="/" class="salt-brand-link" aria-label="Saltgrass Kitchen, home">
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
          <rect width="48" height="48" rx="24" fill="currentColor" />
          <circle class="salt-brand-sun" cx="24" cy="19" r="7" />
          <path class="salt-brand-waves" d="M9 29c3 0 3-2 5-2s2 2 5 2 3-2 5-2 2 2 5 2 3-2 5-2 2 2 5 2M11 35c3 0 3-2 5-2s2 2 4 2 3-2 4-2 2 2 4 2 3-2 4-2 2 2 4 2" />
        </svg>
        <span>Saltgrass Kitchen</span>
      </a>
      <p class="salt-brand-tagline" data-cms-edit={editable("tagline")}>
        {props.tagline}
      </p>
    </div>
  );
}
