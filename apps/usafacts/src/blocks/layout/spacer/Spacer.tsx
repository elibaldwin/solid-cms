const SIZES = new Set(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"]);

/** Space between blocks, on the site's spacing scale: XL and XXL are larger from md up. */
export default function Spacer(props: { size?: string; id?: string; class?: string }) {
  const size = () => (SIZES.has(props.size ?? "") ? props.size! : "XL").replace(" ", "-");
  return <div id={props.id} class={["uf-spacer", props.class]} data-size={size()} />;
}
