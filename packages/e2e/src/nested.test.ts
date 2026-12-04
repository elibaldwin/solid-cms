import { expect, test } from "bun:test";
import { describeNested, nestedControls } from "./nested";

test("NEST-1: a link or a control inside a link or a button is found in the HTML as sent, named by what holds it", () => {
  const html = `<main><a class="card wide" href="/a"><h3>Title</h3><p>Read <a href="/b">more</a>.</p></a>
    <a href="/c"><button type="button">Share</button><input type="hidden" name="x"><input name="q"></a>
    <button class="menu"><a href="/d">Open</a></button></main>`;
  expect(nestedControls(html)).toEqual([
    { outer: "a.card", inner: "a" },
    { outer: "a", inner: "button" },
    { outer: "a", inner: "input" },
    { outer: "button.menu", inner: "a" },
  ]);
  expect(describeNested(nestedControls(html + html))).toContain("a.card holds a (2)");
});

test("NEST-1: links side by side, a closed link, and tags inside scripts, styles, templates and comments aren't nested", () => {
  const html = `<a href="/a">One</a> <a href="/b" title="x > y">Two</a><button>Go</button>
    <a href="/c"><span>Text</span><img alt="" src="/i.png"></a>
    <script>document.write('<a href="/x"><a href="/y"></a></a>')</script><style>a > a { color: red }</style>
    <template><a href="/t"><a href="/u"></a></a></template><!-- <a href="/c"><a href="/d"></a></a> -->`;
  expect(nestedControls(html)).toEqual([]);
});
