import { editable } from "@cms/solid/edit";
import { Match, Switch } from "solid-js";
import { publicHref } from "../../links";
import { ButtonIcon, knownIcon, lookOf } from "./look";

/** A path on this site, where a download link can name the file it saves. */
const onThisSite = (url: string | undefined) => Boolean(url && url.startsWith("/") && !url.startsWith("//"));

/**
 * A link drawn as a button, in every look the content uses: the older styles, and fill and color. A download names
 * its file for a path on this site; elsewhere it opens the link, as browsers do. Its clicks aren't tracked (QUIET-2).
 */
export default function Button(props: {
  title?: string;
  url?: string;
  size?: string;
  color?: string;
  fill?: boolean;
  iconPosition?: string;
  iconName?: string;
  linkType?: string;
  downloadFileName?: string;
  fullWidth?: boolean;
  openInNewWindow?: boolean;
  style?: string;
  id?: string;
  class?: string;
}) {
  const icon = () => (props.iconPosition && props.iconPosition !== "None" && knownIcon(props.iconName) ? props.iconPosition : undefined);
  const download = () => (props.linkType === "Download" && onThisSite(publicHref(props.url)) ? (props.downloadFileName?.replace(/^.*\//, "") ?? "") : undefined);
  return (
    <a
      id={props.id}
      class={["uf-btn", props.class]}
      data-look={lookOf(props)}
      data-size={props.size === "Small" ? "small" : undefined}
      data-full={props.fullWidth ? "" : undefined}
      data-icon={icon() === "Alone" ? "alone" : undefined}
      href={publicHref(props.url)}
      target={props.openInNewWindow ? "_blank" : undefined}
      rel={props.openInNewWindow ? "noopener" : undefined}
      download={download()}
    >
      <Switch fallback={<span data-cms-edit={editable("title")}>{props.title}</span>}>
        <Match when={icon() === "Alone"}>
          <ButtonIcon name={props.iconName} />
          <span class="uf-visually-hidden">{props.title}</span>
        </Match>
        <Match when={icon() === "Left"}>
          <ButtonIcon name={props.iconName} />
          <span data-cms-edit={editable("title")}>{props.title}</span>
        </Match>
        <Match when={icon() === "Right"}>
          <span data-cms-edit={editable("title")}>{props.title}</span>
          <ButtonIcon name={props.iconName} />
        </Match>
      </Switch>
    </a>
  );
}
