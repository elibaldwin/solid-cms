const SIZES = new Set(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"]);

/** Space between blocks, on the site's spacing scale: XL and XXL are larger from md up. */
export default function Spacer(props: { size?: string }) {
  const size = () => (SIZES.has(props.size ?? "") ? props.size! : "XL").replace(" ", "-");
  return <div class="uf-spacer" data-size={size()} />;
}
