import { blockStylesCss, type Block } from "@cms/core";
import config from "../cms.config";
import { expect, test } from "bun:test";
import { liveWrapperStyles } from "../src/design/wrapper";

const raw = (value: string) => ({ raw: value });
const block = (type: string, styles: Block["styles"]): Block => ({ id: "b", type, props: {}, styles });

test("MATCH-4: a stored flex on a component live wraps sizes its root as the wrapper's one item, and keeps the root's own display", () => {
  const styles = { "": { display: raw("flex"), "margin-bottom": raw("3rem") }, md: { display: raw("none") } };
  expect(liveWrapperStyles(block("RichText", styles))).toEqual({ "": { "margin-bottom": raw("3rem"), width: raw("fit-content") }, md: { display: raw("none") } });
});

test("MATCH-4: hidden at a narrower width, a rich text shown by a stored flex is a block again, its own display", () => {
  const styles = { "": { display: raw("none") }, lg: { display: raw("flex") } };
  expect(liveWrapperStyles(block("RichText", styles))).toEqual({ "": { display: raw("none") }, lg: { display: raw("block"), width: raw("fit-content") } });
  expect(liveWrapperStyles(block("CollapsibleSection", styles))).toBe(styles);
});

test("MATCH-4: a stored column that stretches on a component live wraps fills the width, which for the root is nothing; another alignment, or a component not yet measured, is left as stored", () => {
  const column = { "": { display: raw("flex"), "flex-direction": raw("column"), "align-items": raw("stretch"), "margin-top": raw("20px") } };
  expect(liveWrapperStyles(block("Columns", column))).toEqual({ "": { "margin-top": raw("20px") } });
  const centred = { "": { display: raw("flex"), "flex-direction": raw("column"), "align-items": raw("center") } };
  expect(liveWrapperStyles(block("Columns", centred))).toBe(centred);
  expect(liveWrapperStyles(block("RichText", column))).toBe(column);
});

test("MATCH-4: a component whose live markup never takes its stored styles draws none of them", () => {
  expect(liveWrapperStyles(block("LogoContainer", { "": { "padding-top": raw("2rem") } }))).toBeUndefined();
});

test("MATCH-4: what live doesn't wrap, a stored direction, or what live draws on the wrapper's box is left as stored", () => {
  const flex = { "": { display: raw("flex") } };
  expect(liveWrapperStyles(block("Spacer", flex))).toBe(flex);
  expect(liveWrapperStyles(block("Box", flex))).toBe(flex);
  const directed = { "": { display: raw("flex"), "flex-direction": raw("row") } };
  expect(liveWrapperStyles(block("RichText", directed))).toBe(directed);
  const bordered = { "": { display: raw("flex"), "border-top": raw("1px solid #DEDED8"), "padding-top": raw("48px") } };
  expect(liveWrapperStyles(block("RichText", bordered))).toBe(bordered);
  const noBorder = { "": { display: raw("flex"), "border-style": raw("none") } };
  expect(liveWrapperStyles(block("BigNumber", noBorder))).toEqual({ "": { "border-style": raw("none"), width: raw("fit-content") } });
});

test("MATCH-4: a stored block display on a component live wraps is the wrapper's, and the root keeps its own; a block that also hides is left as stored", () => {
  expect(liveWrapperStyles(block("ArticleListing", { "": { display: raw("block"), "margin-top": raw("1rem") } }))).toEqual({ "": { "margin-top": raw("1rem") } });
  const hidden = { "": { display: raw("none") }, md: { display: raw("block") } };
  expect(liveWrapperStyles(block("ArticleListing", hidden))).toBe(hidden);
});

test("FID-20: a block the import hides for a width's range hides there as a stored display: none does, so its flex is left as stored", () => {
  const hidden = { "": { "-cms-hidden": raw("true") }, md: { "-cms-hidden": raw("true") }, lg: { display: raw("flex") } };
  expect(liveWrapperStyles(block("CollapsibleSection", hidden))).toEqual(hidden);
  const text = { "": { "-cms-hidden": raw("true") }, lg: { display: raw("flex") } };
  expect(liveWrapperStyles(block("RichText", text))).toEqual({ "": { "-cms-hidden": raw("true") }, lg: { display: raw("block"), width: raw("fit-content") } });
});

test("CSS-1: View all styles shows a block's styles as stored, and as this site writes them, which differ where live's wrapper takes them", () => {
  const callout: Block = { id: "co", type: "Callout", props: {}, styles: { "": { padding: { raw: "32px" } } } };
  expect(blockStylesCss(config, callout).own).toBe(".c-co{padding:32px}");
  expect(blockStylesCss(config, callout, { emitted: true }).own).toBe("");
});

test("STORED-1: a stored column on columns live wraps leaves the columns their own row, and keeps the padding, background and corners the wrapper drew", () => {
  const styles = {
    "": { display: raw("flex"), "flex-direction": raw("column"), "padding-top": raw("1rem"), "padding-bottom": raw("1.25rem"), "background-color": { token: "palette.grey.20" }, "border-radius": raw("12px") },
    md: { "padding-bottom": raw("1rem") },
  };
  expect(liveWrapperStyles(block("Columns", styles))).toEqual({
    "": { "padding-top": raw("1rem"), "padding-bottom": raw("1.25rem"), "background-color": { token: "palette.grey.20" }, "border-radius": raw("12px") },
    md: { "padding-bottom": raw("1rem") },
  });
  const row = { "": { display: raw("flex"), "padding-top": raw("20px") } };
  expect(liveWrapperStyles(block("RichText", row))).toBe(row);
});
