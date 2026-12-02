/**
 * A value that can't be changed here, read as text under its label (LOCK-1): no input and no disabled look, and a line
 * that says why.
 */
export function FixedValue(props: { label: string; value: string | undefined; note: string }) {
  return (
    <div class="cms-field cms-fixed" data-layout="stack">
      <span class="cms-field-label">{props.label}</span>
      <p class="cms-fixed-value" data-empty={props.value ? undefined : ""}>
        {props.value || "Not set"}
      </p>
      <p class="cms-field-help">{props.note}</p>
    </div>
  );
}
