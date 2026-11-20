import { Show } from "solid-js";

/** A file as a component receives it from `f.file()`. */
interface FileValue {
  url: string;
  filename?: string;
  remote?: boolean;
}

/** A link to a file, from the library or another host, named by its label or else the file's own name. */
export default function Download(props: { file?: FileValue; label?: string; id?: string; class?: string }) {
  return (
    <Show when={props.file}>
      {(file) => (
        <p id={props.id} class={props.class}>
          <a href={file().url} download={file().remote ? undefined : (file().filename ?? "")} data-remote={file().remote ? "" : undefined}>
            {props.label || file().filename || "Download"}
          </a>
        </p>
      )}
    </Show>
  );
}
