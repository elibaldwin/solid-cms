import { useShell } from "../answer/shell";
import TitleBanner, { type PageBanner } from "../answer/TitleBanner";
import TitlePicker from "../answer/TitlePicker";
import { anyGroups, chooseLabel } from "./options";

/** An explainer's title (SHELL-3), what it is about a picker of the other explainers of its question (PICK-2). */
export default function AnyPickerTitle(props: { pageBanner?: PageBanner; pickerType?: string; options?: unknown }) {
  const shell = useShell();
  return (
    <TitleBanner pageBanner={props.pageBanner}>
      <TitlePicker titleHtml={shell.titleHtml} title={shell.title} groups={anyGroups(props.options)} label={chooseLabel(props.pickerType)} />
    </TitleBanner>
  );
}
