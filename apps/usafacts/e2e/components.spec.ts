import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outline, test } from "@cms/e2e";

// The answer page's interactive parts work with no script at all (COMP-2): the browser runs none here.
test.describe.configure({ mode: "serial" });
test.use({ javaScriptEnabled: false });

test("PICK-1, COMP-2, MATCH-8: a table's tabs and See all work with no script, a press anywhere on a row opens it to its details, and a row naming another place, by any of its names, links to its page", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/reef/coral-point");
  const most = page.getByRole("table", { name: "Fish counted, by place: Most" });
  const fewest = page.getByRole("table", { name: "Fish counted, by place: Fewest" });
  await expect(page.getByText("Counted in spring")).toBeVisible();
  await expect(most.getByRole("row")).toHaveText([/Place\s*Fish/, /Kelp\sCove.*1,200/, /Coral\sPoint\s*900/]);
  await expect(most.getByRole("row", { name: /Shell Isle/ })).toBeHidden();
  await expect(fewest).toBeHidden();

  await page.getByText("See all (3)").click();
  await expect(most.getByRole("row", { name: /Shell Isle/ })).toBeVisible();
  await page.getByText("See less").click();
  await expect(most.getByRole("row", { name: /Shell Isle/ })).toBeHidden();

  await expect(page.getByText("Counted from boats")).toBeHidden();
  const opens = most.locator("tr:has(.uf-table-caret)");
  const right = async () => ({ x: (await opens.boundingBox())!.width - 8, y: 8 });
  await opens.click({ position: await right() });
  await expect(page.getByText("Counted from boats")).toBeVisible();
  await opens.click({ position: await right() });
  await expect(page.getByText("Counted from boats")).toBeHidden();

  await expect(most.getByRole("link", { name: "Kelp Cove" })).toHaveAttribute("href", "/answers/reef/kelp-cove");
  await expect(most.getByRole("link", { name: "Shell Isle" })).toHaveCount(0);

  await page.getByText("Fewest", { exact: true }).click();
  await expect(fewest).toBeVisible();
  await expect(most).toBeHidden();
  await expect(page.getByText("Counted in spring")).toBeHidden();
  await expect(fewest.getByRole("row")).toHaveText([/Sand\sFlats\s*40/, /Kelp\sHarbor\s*60/]);
  // IMP-7: a place merged into Kelp Cove by the import is still named by its old name.
  await expect(fewest.getByRole("link", { name: "Kelp Harbor" })).toHaveAttribute("href", "/answers/reef/kelp-cove");
});

test("QUIET-3, COMP-2: the A/B test draws its control only, the chat entry sends nothing, and the dropdown list opens with no script", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/reef/coral-point");
  await expect(page.getByText("The control's words.")).toBeVisible();
  await expect(page.getByText("The variant's words.")).toHaveCount(0);

  const answer = page.getByText("Divers count them along a line.");
  await expect(answer).toBeHidden();
  await page.getByText("How are fish counted?").click();
  await expect(answer).toBeVisible();

  const chat = page.locator(".uf-pcm");
  await expect(chat.getByRole("textbox", { name: "Ask the data" })).toHaveValue("How many fish live here?");
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await chat.getByRole("button").click({ force: true });
  await chat.getByRole("textbox").click();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  expect(requests).toEqual([]);
  await expect(page).toHaveURL(/\/answers\/reef\/coral-point$/);
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });
  test("AUTHOR-1: a drawn component's text is typed in place on the canvas", async ({ page }, testInfo) => {
    execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    const frame = await openEditor(page, `c${"6".padStart(31, "0")}`, { fresh: true });
    const question = frame.getByText("How are fish counted?");
    await question.click();
    await expect(question).toHaveAttribute("contenteditable", "plaintext-only");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("How are fish counted each day?");
    await page.keyboard.press("Enter");
    await expect(frame.getByText("How are fish counted each day?")).toBeVisible();
    await expect(frame.getByText("Divers count them along a line.")).toBeVisible();

    const chat = frame.locator(".uf-pcm-title");
    await chat.click();
    await expect(chat).toHaveAttribute("contenteditable", "plaintext-only");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Ask the reef");
    await page.keyboard.press("Enter");
    await expect(chat).toHaveText("Ask the reef");
  });

  test("SAME-3, QUIET-3: the preview draws an A/B test's control only, as the page does, and its variant while a block inside it is selected", async ({ page }, testInfo) => {
    execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    const frame = await openEditor(page, `c${"6".padStart(31, "0")}`, { fresh: true });
    await expect(frame.getByText("The control's words.")).toBeVisible();
    await expect(frame.getByText("The variant's words.")).toBeHidden();
    await expect(frame.getByText(/A\/B tests are off/)).toBeHidden();
    // The control's text, then the variant's.
    const texts = outline(page).getByRole("treeitem", { name: "Rich text", exact: true });
    await texts.nth(1).click();
    await expect(frame.getByText("The variant's words.")).toBeVisible();
    await texts.nth(0).click();
    await expect(frame.getByText("The variant's words.")).toBeHidden();
  });

  test("AUTHOR-2: in the editor, a table's rows past its first ones are drawn once See all is opened", async ({ page }, testInfo) => {
    execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    const frame = await openEditor(page, `c${"6".padStart(31, "0")}`, { fresh: true });
    const most = frame.getByRole("table", { name: "Fish counted, by place: Most" });
    await expect(most.getByRole("row", { name: /Coral Point/ })).toBeVisible();
    await expect(most.getByRole("row", { name: /Shell Isle/ })).toHaveCount(0);
    await frame.getByText("See all (3)").click();
    await expect(most.getByRole("row", { name: /Shell Isle/ })).toBeVisible();
  });

  test("NOTES-2: with the caret at the end of a noted phrase, it is drawn between the last letter and the note's icon, from either side", async ({ page }, testInfo) => {
    execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    const frame = await openEditor(page, `c${"7".padStart(31, "0")}`, { fresh: true });
    await frame.getByText("The fish rest on the").click();
    const editor = frame.locator("[contenteditable=true]");
    await expect(editor).toHaveCount(1);
    const icon = (await frame.locator(".cms-annotation-open").boundingBox())!;
    // Where the caret is drawn, against the icon's left edge, which is where the noted words end.
    const caret = () =>
      editor.evaluate((root) => {
        const range = getSelection()!.getRangeAt(0);
        const at = range.getClientRects()[0] ?? range.getBoundingClientRect();
        return Math.abs(Math.round(at.x - root.querySelector(".cms-annotation-open")!.getBoundingClientRect().left));
      });
    // Placed by a click just past the icon, by the arrow keys, and by the editor after a letter is taken out.
    await page.mouse.click(icon.x + icon.width + 1, icon.y + icon.height / 2);
    await expect.poll(caret).toBe(0);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await expect.poll(caret).toBe(0);
    // Arriving from the right: past the icon and the space after it, and back. Read at once, as a person sees it.
    await page.keyboard.press("ArrowRight");
    await expect.poll(caret).toBeGreaterThan(0);
    await page.keyboard.press("ArrowLeft");
    expect(await caret()).toBe(0);
    // And on from there, in both directions.
    await page.keyboard.press("ArrowLeft");
    await expect.poll(caret).toBeGreaterThan(0);
    await page.keyboard.press("ArrowRight");
    await expect.poll(caret).toBe(0);
    await page.keyboard.type("s");
    await expect(editor).toHaveText("The fish rest on the reef shelfs at night");
    await page.keyboard.press("Backspace");
    await expect(editor).toHaveText("The fish rest on the reef shelf at night");
    await expect.poll(caret).toBe(0);
  });
});

test("TLINK-1: a linked name of two words is underlined to its last word in the link's line, also in a row that opens and under the pointer", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/components-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/reef/coral-point");
  const line = (name: string) =>
    page.getByRole("link", { name, exact: true }).evaluate((link) => {
      const last = link.querySelector(".uf-table-last")!;
      const [own, word] = [getComputedStyle(link), getComputedStyle(last)];
      const pick = (style: CSSStyleDeclaration) => [style.textDecorationLine, style.textDecorationColor, style.textDecorationThickness, style.textUnderlineOffset].join(" ");
      return { link: pick(own), word: pick(word), text: last.textContent };
    });
  const opens = await line("Kelp Cove");
  expect(opens.text).toBe("Cove");
  expect(opens.word).toBe(opens.link);
  expect(opens.link).toMatch(/^underline /);
  await page.getByText("Fewest", { exact: true }).click();
  const plain = page.getByRole("link", { name: "Kelp Harbor", exact: true });
  await plain.hover();
  const hovered = await line("Kelp Harbor");
  expect(hovered.word).toBe(hovered.link);
  expect(hovered.text).toBe("Harbor");
});
