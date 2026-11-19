import { Badge } from "@cms/ui";

/** Where an entry stands: never published, published, or published with newer changes saved as a draft. */
export function PublicationBadge(props: { published: boolean; draft: boolean; unpublishedLabel?: string; class?: string }) {
  return (
    <Badge tone={props.published ? (props.draft ? "warning" : "success") : "neutral"} class={props.class}>
      {props.published ? (props.draft ? "Published, with draft changes" : "Published") : (props.unpublishedLabel ?? "Draft")}
    </Badge>
  );
}
