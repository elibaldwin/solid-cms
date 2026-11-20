import { editable } from "@cms/solid/edit";
import Logo from "./Logo";

/** The paper's name and mark, on every page. */
export default function Masthead(props: { tagline: string; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["ledger-masthead", props.class]}>
      <a class="ledger-brand" href="/" aria-label="The Harbor Ledger, front page">
        <Logo />
        <span class="ledger-brand-name">The Harbor Ledger</span>
      </a>
      <p class="ledger-tagline" data-cms-edit={editable("tagline")}>{props.tagline}</p>
    </div>
  );
}
