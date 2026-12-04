import { createMemo, snapshot } from "solid-js";
import { useShell } from "../../../pages/answer-page/shell";
import TitleBanner, { type PageBanner } from "../../../pages/shared/TitleBanner";
import TitlePicker from "../picker/TitlePicker";
import { anyGroups, chooseLabel } from "../picker/options";

/** An explainer's title (SHELL-3), what it is about a picker of the other explainers of its question (PICK-2). */
export default function AnyPickerTitle(props: { pageBanner?: PageBanner; pickerType?: string; options?: unknown }) {
  const shell = useShell();
  // The other explainers can't be changed here: derived once from a plain copy (WIDE-1).
  const groups = createMemo(() => anyGroups(snapshot(props.options)));
  return (
    <TitleBanner pageBanner={props.pageBanner}>
      <TitlePicker titleHtml={shell.titleHtml} title={shell.title} groups={groups()} label={chooseLabel(props.pickerType)} />
    </TitleBanner>
  );
}
