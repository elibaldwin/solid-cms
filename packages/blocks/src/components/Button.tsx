import { editable } from "@cms/solid/edit";

/** A link that looks like a button, or like a link. */
export default function Button(props: { label: string; to?: { href: string | null }; variant?: string; newTab?: boolean; class?: string; id?: string }) {
  return (
    <a
      id={props.id} class={["cms-button", props.class]}
      data-variant={props.variant && props.variant !== "primary" ? props.variant : undefined}
      href={props.to?.href ?? undefined}
      target={props.newTab ? "_blank" : undefined}
      rel={props.newTab ? "noopener" : undefined}
    >
      <span data-cms-edit={editable("label")}>{props.label}</span>
    </a>
  );
}
