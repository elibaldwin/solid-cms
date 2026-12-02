import type { RichTextValue } from "@cms/solid/richtext";

type Node = RichTextValue["content"][number];
const HIGHLIGHT = { type: "highlight", attrs: { token: "highlight.default" } };

/** LEGACY-3, as live's basic-card.tsx: the description with the first place the words appear marked as a highlight, unless they are marked already. */
export function highlightWords(doc: RichTextValue | undefined, words: string | undefined): RichTextValue | undefined {
  const phrase = words?.trim();
  if (!doc || !phrase) return doc;
  let done = false;
  const visit = (nodes: Node[]): Node[] =>
    nodes.flatMap((node) => {
      if (done) return [node];
      if (node.content) return [{ ...node, content: visit(node.content) }];
      const at = node.text?.indexOf(phrase) ?? -1;
      if (at < 0) return [node];
      done = true;
      if (node.marks?.some((mark) => mark.type === "highlight" || mark.type === "highlightTheme")) return [node];
      const text = node.text!;
      return [
        ...(at > 0 ? [{ ...node, text: text.slice(0, at) }] : []),
        { ...node, text: phrase, marks: [...(node.marks ?? []), HIGHLIGHT] },
        ...(at + phrase.length < text.length ? [{ ...node, text: text.slice(at + phrase.length) }] : []),
      ];
    });
  return { ...doc, content: visit(doc.content) };
}

