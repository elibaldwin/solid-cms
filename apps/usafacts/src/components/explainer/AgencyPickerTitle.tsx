import { useShell } from "../answer/shell";
import TitleBanner, { type PageBanner } from "../answer/TitleBanner";
import TitlePicker from "../answer/TitlePicker";
import { agencyGroups } from "./options";

/** An explainer's title (SHELL-3), its agency a picker of the other agencies the question is answered for (PICK-2). */
export default function AgencyPickerTitle(props: { pageBanner?: PageBanner; options?: unknown }) {
  const shell = useShell();
  return (
    <TitleBanner pageBanner={props.pageBanner}>
      <TitlePicker titleHtml={shell.titleHtml} title={shell.title} groups={agencyGroups(props.options)} label="Choose an agency" />
    </TitleBanner>
  );
}
