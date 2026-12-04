import { FRAGMENT, type Block, type PreviewScene } from "@cms/core";

// The made-up pages a fragment can be previewed in (PROTO-2): the site's grid and grey bars in its own tokens, with the
// header and footer the basic page draws around them. Nothing here is taken from the site's content.

type Value = { token: string } | { raw: string };
const token = (name: string): Value => ({ token: name });
const raw = (value: string): Value => ({ raw: value });

function sceneBlocks(name: string) {
  let count = 0;
  let cards = 0;
  const id = () => `scene-${name}-${++count}`;
  const box = (styles: Record<string, Value>, children?: Block[], own = id()): Block => ({ id: own, type: "Box", props: {}, styles: { "": styles }, ...(children ? { slots: { children } } : {}) });
  const bar = (width: string, height = "spacing.XS") => box({ width: raw(width), height: token(height), "background-color": token("palette.grey.100"), "border-radius": token("radius.xs") });
  const text = () => box({ display: raw("grid"), gap: token("spacing.base-L") }, [bar("45%", "spacing.S"), bar("100%"), bar("92%"), bar("60%")]);
  const card = () =>
    // Each card has an id of its own, so a test can name it: `scene-cards-card-1` and on.
    box({ display: raw("grid"), gap: token("spacing.XXS"), padding: token("spacing.S"), "border-radius": token("radius.md"), "background-color": token("palette.grey.20") }, [bar("100%", "spacing.dXXL"), text()], `scene-${name}-card-${++cards}`);
  const item = (desktop: string, children: Block[], styles?: Record<string, Value>): Block => ({
    id: id(),
    type: "GridItem",
    props: { mobile: { col: "1 / -1" }, tablet: { col: "span 4" }, desktop: { col: desktop } },
    ...(styles ? { styles: { "": styles } } : {}),
    slots: { children },
  });
  const grid = (children: Block[]): Block => ({ id: id(), type: "LayoutGrid", props: {}, slots: { children } });
  const space = (): Block => ({ id: id(), type: "Spacer", props: { size: "XL" } });
  const section = () => grid([item("1 / -1", [text()], { "margin-block-end": token("spacing.S") }), item("1 / 7", [text()]), item("7 / -1", [text()])]);
  const here = (): Block => ({ id: `scene-${name}-fragment`, type: FRAGMENT, props: {} });
  return { card, item, grid, space, section, here };
}

const cards = sceneBlocks("cards");
const sections = sceneBlocks("sections");
const banner = sceneBlocks("banner");
const page = { title: "A made-up page" };

export const scenes: PreviewScene[] = [
  {
    name: "cards",
    label: "Among cards",
    type: "basic-page",
    fields: page,
    blocks: [cards.space(), cards.grid([cards.item("span 4", [cards.card()]), cards.item("span 4", [cards.here()]), cards.item("span 4", [cards.card()])]), cards.space()],
  },
  {
    name: "sections",
    label: "Between sections",
    type: "basic-page",
    fields: page,
    blocks: [sections.space(), sections.section(), sections.space(), sections.here(), sections.space(), sections.section(), sections.space()],
  },
  {
    name: "banner",
    label: "As a banner",
    type: "basic-page",
    fields: page,
    blocks: [banner.here(), banner.space(), banner.section(), banner.space(), banner.section(), banner.space()],
  },
];
