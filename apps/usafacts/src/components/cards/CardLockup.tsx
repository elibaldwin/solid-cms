import type { JSX } from "@solidjs/web";

/** Cards side by side: one column on a phone, two from md up, and the columns the block asks for from lg up. The block's
 *  own styles are on a box around the grid, as live's, so a min-height there doesn't stretch the rows. */
export default function CardLockup(props: { desktopColumns?: string; children?: JSX.Element; id?: string; class?: string }) {
  const columns = () => (["1", "2", "3", "4", "5", "6"].includes(props.desktopColumns?.trim() ?? "") ? props.desktopColumns!.trim() : "4");
  return (
    <div id={props.id} class={["uf-card-lockup-block", props.class]}>
      <div class="uf-card-lockup" data-columns={columns()}>
        {props.children}
      </div>
    </div>
  );
}
