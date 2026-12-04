import LocationPicker from "../picker/LocationPicker";
import { useShell } from "../../../pages/answer-page/shell";
import TitleBanner, { type PageBanner } from "../../../pages/shared/TitleBanner";

/** An answer page's title (SHELL-2), in its banner when it has one. The location picker in the title is PICK-1's. */
export default function GeoPickerTitle(props: { pageBanner?: PageBanner; siblings?: unknown; top?: unknown; id?: string; class?: string }) {
  const shell = useShell();
  return (
    <TitleBanner pageBanner={props.pageBanner} id={props.id} class={props.class}>
      <LocationPicker titleHtml={shell.titleHtml} title={shell.title} siblings={props.siblings} top={props.top} />
    </TitleBanner>
  );
}
