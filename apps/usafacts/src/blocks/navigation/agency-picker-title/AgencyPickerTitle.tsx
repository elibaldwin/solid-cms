import { createMemo, snapshot } from "solid-js";
import { useShell } from "../../../pages/answer-page/shell";
import TitleBanner, { type PageBanner } from "../../../pages/shared/TitleBanner";
import TitlePicker from "../picker/TitlePicker";
import { agencyGroups } from "../picker/options";

/** An explainer's title (SHELL-3), its agency a picker of the other agencies the question is answered for (PICK-2). */
export default function AgencyPickerTitle(props: { pageBanner?: PageBanner; options?: unknown }) {
  const shell = useShell();
  // The other explainers can't be changed here: derived once from a plain copy (WIDE-1).
  const groups = createMemo(() => agencyGroups(snapshot(props.options)));
  return (
    <TitleBanner pageBanner={props.pageBanner}>
      <TitlePicker titleHtml={shell.titleHtml} title={shell.title} groups={groups()} label="Choose an agency" />
    </TitleBanner>
  );
}
