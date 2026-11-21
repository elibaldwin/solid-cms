import { KINDS, SEVERITIES, type Box, type Comment, type Flow, type Kind, type Picked } from "../types";
import { api } from "./api";
import { capture, describe, screenOf, selectorOf } from "./context";
import { logs, record } from "./logs";
import { isMessage, type Message } from "./messages";
import { startPicking } from "./pick";
import { STYLE } from "./style";

type Child = Node | string | null | undefined | false;

/** Makes an element: on* props are listeners, props the element has are set as properties, the rest as attributes. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value as EventListener);
    else if (key in element) (element as unknown as Record<string, unknown>)[key] = value;
    else element.setAttribute(key, value === true ? "" : String(value));
  }
  element.append(...children.flat().filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
  return element;
}

const KIND_LABELS: Record<Kind, string> = { bug: "Bug", ux: "UX", idea: "Idea", question: "Question" };
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const POSITION_KEY = "qa:button";
const FLOW_KEY = "qa:flow";
const GOTO_KEY = "qa:goto";
// Events from the overlay's own controls stay in it, so the editor's shortcuts and click handlers never see them.
const ISOLATED = ["keydown", "keyup", "keypress", "beforeinput", "input", "paste", "copy", "cut", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "focusin", "focusout"];

type View = "form" | "comments" | "flows";
interface Draft {
  picked: Picked | null;
  element?: Element;
  text: string;
  kind: Kind;
  severity: string;
  flow: string;
  images: { file: File; url: string }[];
  editing?: Comment;
}
interface Tracked {
  element?: Element;
  frame?: HTMLIFrameElement;
  box?: Box;
  label: string;
}
interface Target {
  url: string;
  selector?: string;
  frame?: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const pathOf = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  } catch {
    return url;
  }
};
const base64 = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error ?? new Error("The image couldn't be read."));
    reader.readAsDataURL(file);
  });
const stored = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
};

export function mountOverlay(config: { app: string; round: number; nonce: string }) {
  const host = h("div", { "data-qa-overlay": "" });
  const shadow = host.attachShadow({ mode: "open" });
  const style = h("style", {}, STYLE);
  if (config.nonce) style.setAttribute("nonce", config.nonce);
  const root = h("div", { class: "root" });
  shadow.append(style, root);
  for (const type of ISOLATED) shadow.addEventListener(type, (event) => event.stopPropagation());

  const state = { open: false, view: "comments" as View, comments: [] as Comment[], flows: [] as Flow[], marks: {} as Record<string, boolean>, apps: {} as Record<string, string>, allFlows: false };
  let draft: Draft | null = null;
  let form: HTMLElement | null = null;
  let stopPicking: (() => void) | undefined;
  let tracked: Tracked | null = null;
  let toastTimer = 0;

  const act = (task: () => Promise<void>) => () => {
    task().catch((error: unknown) => toast(message(error)));
  };
  const outline = h("div", { class: "outline", hidden: true }, h("span"));
  const toastBox = h("div", { class: "toast", role: "status", hidden: true });
  const pickbar = h(
    "div",
    { class: "pickbar", hidden: true },
    h("span", {}, "Click an element to comment on it. Esc cancels."),
    h("button", { onclick: () => finishPick(null) }, "No element"),
    h("button", { onclick: cancelPick }, "Cancel"),
  );
  const badge = h("span", { class: "badge", hidden: true });
  const fab = h("button", { class: "fab", "aria-label": "QA comments", title: "QA comments (Alt+Shift+Q)" }, "QA", badge);
  const panel = h("div", { class: "panel right", role: "dialog", "aria-label": "QA comments", hidden: true });
  root.append(outline, pickbar, fab, panel, toastBox);

  function toast(text: string) {
    toastBox.textContent = text;
    toastBox.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toastBox.hidden = true), 3500);
  }

  // The button: dragged aside, it stays where it was left.
  let saved = stored<{ left: number; top: number }>(POSITION_KEY);
  const place = () => {
    const left = Math.min(Math.max(saved?.left ?? innerWidth - 56, 4), innerWidth - 44);
    const top = Math.min(Math.max(saved?.top ?? innerHeight - 56, 4), innerHeight - 44);
    fab.style.left = `${left}px`;
    fab.style.top = `${top}px`;
    panel.classList.toggle("left", left + 20 < innerWidth / 2);
    panel.classList.toggle("right", left + 20 >= innerWidth / 2);
  };
  let drag: { x: number; y: number; dx: number; dy: number; moved: boolean } | null = null;
  let dragged = false;
  fab.addEventListener("pointerdown", (event) => {
    const rect = fab.getBoundingClientRect();
    drag = { x: event.clientX, y: event.clientY, dx: event.clientX - rect.left, dy: event.clientY - rect.top, moved: false };
    fab.setPointerCapture(event.pointerId);
  });
  fab.addEventListener("pointermove", (event) => {
    if (!drag || (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4)) return;
    drag.moved = true;
    saved = { left: event.clientX - drag.dx, top: event.clientY - drag.dy };
    place();
  });
  fab.addEventListener("pointerup", () => {
    if (drag?.moved) {
      dragged = true;
      localStorage.setItem(POSITION_KEY, JSON.stringify(saved));
    }
    drag = null;
  });
  fab.addEventListener("click", () => {
    if (dragged) dragged = false;
    else toggle();
  });
  addEventListener("resize", place);

  // The outline is drawn in the shadow root, so the page's layout never moves.
  function show(target: Tracked) {
    tracked = target;
    follow();
  }
  function hideOutline() {
    tracked = null;
    outline.hidden = true;
  }
  function follow() {
    if (!tracked) return;
    let box: Box = tracked.box ?? { x: 0, y: 0, width: 0, height: 0 };
    if (tracked.element) {
      const rect = tracked.element.getBoundingClientRect();
      const frame = tracked.frame?.getBoundingClientRect();
      box = { x: rect.x + (frame?.x ?? 0) + (tracked.frame?.clientLeft ?? 0), y: rect.y + (frame?.y ?? 0) + (tracked.frame?.clientTop ?? 0), width: rect.width, height: rect.height };
    }
    Object.assign(outline.style, { left: `${box.x - 2}px`, top: `${box.y - 2}px`, width: `${box.width + 4}px`, height: `${box.height + 4}px` });
    outline.firstElementChild!.textContent = tracked.label;
    outline.hidden = false;
  }
  addEventListener("scroll", follow, { capture: true, passive: true });
  addEventListener("resize", follow);

  // Picking, in this window and in its same-origin frames, whose scripts report back.
  const ours = (event: Event) => event.composedPath().includes(host);
  const frames = () =>
    [...document.querySelectorAll("iframe")].filter((frame) => {
      try {
        return frame.contentWindow?.location.origin === location.origin;
      } catch {
        return false;
      }
    });
  const tellFrames = (data: Message) => {
    for (const frame of frames()) frame.contentWindow?.postMessage(data, location.origin);
  };
  function startPick() {
    if (stopPicking) return;
    hideOutline();
    pickbar.hidden = false;
    panel.hidden = true;
    stopPicking = startPicking({
      ignore: ours,
      onHover: (element) => (element ? show({ element, label: element.localName }) : hideOutline()),
      onPick: (element) => finishPick(element),
      onCancel: cancelPick,
    });
    tellFrames({ qa: "pick-start" });
  }
  function endPick() {
    stopPicking?.();
    stopPicking = undefined;
    pickbar.hidden = true;
    tellFrames({ qa: "pick-stop" });
    hideOutline();
  }
  function cancelPick() {
    endPick();
    if (draft && form) show(trackedOf(draft));
    render();
  }
  function finishPick(element: Element | null, picked?: Picked) {
    endPick();
    openForm({ picked: picked ?? (element ? describe(element) : null), element: element ?? undefined });
  }
  addEventListener("message", (event) => {
    if (event.origin !== location.origin || !isMessage(event.data)) return;
    const frame = frames().find((each) => each.contentWindow === event.source);
    if (!frame) return;
    const data = event.data;
    if (data.qa === "log") record({ ...data.entry, frame: true });
    if (!stopPicking) return;
    const offset = (box: Box): Box => {
      const rect = frame.getBoundingClientRect();
      return { x: Math.round(box.x + rect.x + frame.clientLeft), y: Math.round(box.y + rect.y + frame.clientTop), width: Math.round(box.width), height: Math.round(box.height) };
    };
    if (data.qa === "hover") {
      if (data.box) show({ box: offset(data.box), label: "in a frame" });
      else hideOutline();
    }
    if (data.qa === "pick") finishPick(null, { ...data.picked, box: offset(data.picked.box), frame: selectorOf(frame) });
    if (data.qa === "pick-cancel") cancelPick();
  });

  const trackedOf = (d: Draft): Tracked => (d.element ? { element: d.element, label: d.picked?.selector ?? "" } : { box: d.picked?.box ?? { x: 0, y: 0, width: 0, height: 0 }, label: d.picked?.selector ?? "" });

  // The comment form.
  const newDraft = (): Draft => ({ picked: null, text: "", kind: "bug", severity: "", flow: localStorage.getItem(FLOW_KEY) ?? "", images: [] });
  function openForm(change: Partial<Draft>, fresh = false) {
    if (fresh) discard();
    draft = { ...(draft ?? newDraft()), ...change };
    form = buildForm(draft);
    state.open = true;
    state.view = "form";
    render();
    if (draft.picked && !draft.editing) show(trackedOf(draft));
    requestAnimationFrame(() => form?.querySelector("textarea")?.focus());
  }
  function discard() {
    for (const image of draft?.images ?? []) URL.revokeObjectURL(image.url);
    draft = null;
    form = null;
    hideOutline();
  }
  function flowOptions(selected: string) {
    const option = (flow: Flow) => h("option", { value: flow.id, selected: flow.id === selected }, flow.title);
    const others = state.flows.filter((flow) => flow.app !== config.app);
    return [
      h("option", { value: "" }, "No flow"),
      ...state.flows.filter((flow) => flow.app === config.app).map(option),
      others.length > 0 && h("optgroup", { label: "Other apps" }, others.map(option)),
    ];
  }
  function buildForm(d: Draft): HTMLElement {
    const text = h("textarea", { "aria-label": "Comment", placeholder: "What did you notice?", value: d.text, oninput: () => (d.text = text.value) });
    const kinds = h(
      "div",
      { class: "kinds", role: "radiogroup", "aria-label": "Kind" },
      KINDS.map((kind) => h("label", {}, h("input", { type: "radio", name: "qa-kind", value: kind, checked: d.kind === kind, onchange: () => (d.kind = kind) }), KIND_LABELS[kind])),
    );
    const severity = h(
      "select",
      { "aria-label": "Severity", onchange: () => (d.severity = severity.value) },
      h("option", { value: "" }, "No severity"),
      SEVERITIES.map((level) => h("option", { value: level, selected: d.severity === level }, level[0]!.toUpperCase() + level.slice(1))),
    );
    const flow = h("select", { "aria-label": "Flow", onchange: () => (d.flow = flow.value) }, flowOptions(d.flow));
    flow.value = state.flows.some((each) => each.id === d.flow) ? d.flow : "";
    d.flow = flow.value;
    const thumbs = h("div", { class: "thumbs" });
    const renderThumbs = () =>
      thumbs.replaceChildren(
        ...(d.editing?.images ?? []).map((name) => h("div", { class: "thumb" }, h("img", { src: api.image(name), alt: name }))),
        ...d.images.map((image, i) =>
          h(
            "div",
            { class: "thumb" },
            h("img", { src: image.url, alt: image.file.name || `Image ${i + 1}` }),
            h("button", { "aria-label": "Remove the image", onclick: () => (URL.revokeObjectURL(image.url), d.images.splice(i, 1), renderThumbs()) }, "×"),
          ),
        ),
      );
    renderThumbs();
    const addFiles = (files: Iterable<File>) => {
      const images = [...files].filter((file) => IMAGE_TYPES.includes(file.type));
      d.images.push(...images.map((file) => ({ file, url: URL.createObjectURL(file) })));
      renderThumbs();
      return images.length;
    };
    const drop = h("div", { class: "drop", tabindex: 0, hidden: Boolean(d.editing) }, "Paste or drop images here");
    const save: HTMLButtonElement = h("button", { class: "primary", onclick: act(() => submit(d, save)) }, "Save");
    const element = d.picked
      ? h("div", { class: "row" }, h("span", { class: "muted" }, "Element"), h("code", {}, d.picked.selector), d.picked.frame && h("span", { class: "muted" }, "in a frame"))
      : h("div", { class: "muted" }, "No element: a note on the page as a whole.");
    const box = h(
      "div",
      { class: "body", "data-qa-form": "" },
      h("div", { class: "row" }, element, !d.editing && h("button", { class: "link", onclick: startPick }, d.picked ? "Pick again" : "Pick one")),
      text,
      h("div", { class: "row" }, kinds, severity),
      flow,
      !d.editing && drop,
      thumbs,
      h("div", { class: "row" }, save, h("button", { onclick: () => (discard(), (state.view = "comments"), render()) }, "Cancel")),
    );
    box.addEventListener("paste", (event) => {
      if (!d.editing && addFiles(event.clipboardData?.files ?? []) > 0) event.preventDefault();
    });
    box.addEventListener("dragover", (event) => {
      event.preventDefault();
      drop.classList.add("over");
    });
    box.addEventListener("dragleave", () => drop.classList.remove("over"));
    box.addEventListener("drop", (event) => {
      event.preventDefault();
      drop.classList.remove("over");
      if (!d.editing) addFiles(event.dataTransfer?.files ?? []);
    });
    return box;
  }
  async function submit(d: Draft, button: HTMLButtonElement) {
    if (!d.text.trim() && d.images.length === 0) return toast("Write something first.");
    button.disabled = true;
    try {
      const fields = { text: d.text.trim(), kind: d.kind, severity: d.severity || null, flow: d.flow || null };
      if (d.editing) await api.edit(d.editing.id, fields);
      else {
        const images = await Promise.all(d.images.map(async (image) => ({ type: image.file.type, data: await base64(image.file) })));
        await api.create({ app: config.app, ...fields, context: capture(config.app, d.picked, logs), images });
      }
      localStorage.setItem(FLOW_KEY, d.flow);
      const edited = Boolean(d.editing);
      discard();
      state.view = "comments";
      await refresh();
      toast(edited ? "Saved the edit." : "Saved.");
    } finally {
      button.disabled = false;
    }
  }

  // "Go there": the comment's page, and its element outlined once it is found.
  const samePage = (url: string) => {
    const target = new URL(url, location.href);
    return target.origin === location.origin && target.pathname === location.pathname && target.search === location.search;
  };
  function goThere(comment: Comment) {
    const target: Target = { url: comment.context.url, ...(comment.context.element ? { selector: comment.context.element.selector, ...(comment.context.element.frame ? { frame: comment.context.element.frame } : {}) } : {}) };
    if (samePage(target.url)) return reveal(target);
    sessionStorage.setItem(GOTO_KEY, JSON.stringify(target));
    location.assign(target.url);
    return Promise.resolve();
  }
  async function reveal(target: Target) {
    const selector = target.selector;
    if (!selector) return toast("That comment is about the page as a whole.");
    const find = (): Tracked | null => {
      try {
        if (!target.frame) {
          const element = document.querySelector(selector);
          return element ? { element, label: selector } : null;
        }
        const frame = document.querySelector(target.frame);
        const element = frame instanceof HTMLIFrameElement ? frame.contentDocument?.querySelector(selector) : null;
        return element && frame instanceof HTMLIFrameElement ? { element, frame, label: selector } : null;
      } catch {
        return null;
      }
    };
    // A screen of the editor renders after load, so the element gets a few seconds to appear.
    for (let waited = 0; waited <= 6000; waited += 250) {
      const found = find();
      if (found) {
        (found.frame ?? found.element)?.scrollIntoView({ block: "center" });
        if (found.frame) found.element?.scrollIntoView({ block: "center" });
        await sleep(300);
        show(found);
        toast("Here it is.");
        setTimeout(() => tracked === found && hideOutline(), 5000);
        return;
      }
      await sleep(250);
    }
    toast(`It isn't on this page now: ${selector}`);
  }

  // The panel.
  const flowTitle = (id: string | null) => (id ? (state.flows.find((flow) => flow.id === id)?.title ?? id) : "No flow");
  const mine = () => state.comments.filter((comment) => comment.app === config.app);
  function commentsView() {
    const comments = mine().reverse();
    if (comments.length === 0) return h("div", { class: "body" }, h("p", { class: "muted" }, `No comments on ${config.app} in round ${config.round} yet.`));
    return h(
      "div",
      { class: "body" },
      h(
        "ul",
        { class: "list" },
        comments.map((comment) => {
          let armed = false;
          const remove: HTMLButtonElement = h(
            "button",
            {
              class: "danger",
              onclick: act(async () => {
                if (!armed) {
                  armed = true;
                  remove.textContent = "Delete? Click again";
                  return;
                }
                await api.remove(comment.id);
                await refresh();
                toast("Deleted.");
              }),
            },
            "Delete",
          );
          return h(
            "li",
            { class: "item", "data-qa-comment": comment.id },
            h("div", { class: "row" }, h("span", { class: "tag" }, KIND_LABELS[comment.kind]), comment.severity && h("span", { class: "tag" }, comment.severity), h("span", { class: "muted" }, flowTitle(comment.flow))),
            h("p", {}, comment.text || "(no text)"),
            comment.images.length > 0 && h("div", { class: "thumbs" }, comment.images.map((name) => h("a", { class: "thumb", href: api.image(name), target: "_blank" }, h("img", { src: api.image(name), alt: name })))),
            h("div", { class: "muted" }, `${comment.context.screen?.name ?? ""} · ${pathOf(comment.context.url)}`),
            h(
              "div",
              { class: "row" },
              h("button", { onclick: act(() => goThere(comment)) }, "Go there"),
              h("button", { onclick: () => openForm({ editing: comment, picked: comment.context.element, text: comment.text, kind: comment.kind, severity: comment.severity ?? "", flow: comment.flow ?? "" }, true) }, "Edit"),
              remove,
            ),
          );
        }),
      ),
    );
  }
  function flowsView() {
    const own = state.flows.filter((flow) => flow.app === config.app);
    const all = state.allFlows || own.length === 0;
    const shown = all ? state.flows : own;
    return h(
      "div",
      { class: "body" },
      h("label", { class: "row" }, h("input", { type: "checkbox", checked: all, disabled: own.length === 0, onchange: () => ((state.allFlows = !state.allFlows), render()) }), "All apps"),
      shown.length === 0 && h("p", { class: "muted" }, "No flows in qa/flows.json yet."),
      h(
        "ul",
        { class: "list" },
        shown.map((flow) => {
          const count = state.comments.filter((comment) => comment.flow === flow.id).length;
          const origin = state.apps[flow.app];
          const done: HTMLInputElement = h("input", { type: "checkbox", checked: Boolean(state.marks[flow.id]), onchange: act(async () => ((state.marks = await api.mark(flow.id, done.checked)), render())) });
          return h(
            "li",
            { class: "item flow" },
            h("label", { class: "row" }, done, h("strong", {}, flow.title)),
            h("div", { class: "row muted" }, all && h("span", { class: "tag" }, flow.app), origin ? h("a", { href: origin + flow.start }, "Start") : h("span", {}, "not running in this round"), `· ${count} comment${count === 1 ? "" : "s"}`),
            h("ol", {}, flow.steps.map((line) => h("li", {}, line))),
          );
        }),
      ),
    );
  }
  function render() {
    const count = mine().length;
    badge.hidden = count === 0;
    badge.textContent = String(count);
    panel.hidden = !state.open || Boolean(stopPicking);
    if (panel.hidden) return;
    const own = state.flows.filter((flow) => flow.app === config.app);
    const tab = (view: View, label: string, onclick: () => void) => h("button", { "aria-pressed": String(state.view === view), onclick }, label);
    panel.replaceChildren(
      h(
        "div",
        { class: "head" },
        h("div", { class: "title" }, `QA · round ${config.round} · ${config.app} `, h("span", { class: "where" }, screenOf(location.pathname).name)),
        h("button", { "aria-label": "Close", onclick: toggle }, "×"),
      ),
      h(
        "div",
        { class: "tabs" },
        tab("form", "New comment", () => (state.view === "form" ? undefined : (discard(), startPick()))),
        tab("comments", `Comments (${count})`, () => ((state.view = "comments"), render())),
        tab("flows", `Flows (${own.filter((flow) => state.marks[flow.id]).length}/${own.length})`, () => ((state.view = "flows"), render())),
      ),
      state.view === "form" && form ? form : state.view === "flows" ? flowsView() : commentsView(),
    );
  }
  async function refresh() {
    const [apps, flows, marks, comments] = await Promise.all([api.apps(), api.flows(), api.marks(), api.comments()]);
    Object.assign(state, { apps: apps.apps, flows, marks, comments });
    render();
  }
  function toggle() {
    if (stopPicking) cancelPick();
    state.open = !state.open;
    render();
    if (state.open) act(refresh)();
  }

  // Alt+Shift+Q, by its physical key: it is none of the editor's.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "KeyQ" || !event.altKey || !event.shiftKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      toggle();
    },
    true,
  );

  // A modal dialog is drawn in the top layer and makes the rest of the page inert: while one is open, the overlay
  // lives inside it, so it is drawn above it and can be used (QAT-1). It goes back to the root when the dialog closes.
  const home = (): Element => [...document.querySelectorAll("dialog")].filter((dialog) => dialog.matches(":modal")).at(-1) ?? document.documentElement;
  const rehome = () => {
    const into = home();
    if (host.parentElement !== into) into.append(host);
  };
  const mount = () => {
    rehome();
    new MutationObserver(rehome).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    place();
    act(refresh)();
    const pending = sessionStorage.getItem(GOTO_KEY);
    sessionStorage.removeItem(GOTO_KEY);
    if (pending) {
      const target = JSON.parse(pending) as Target;
      if (samePage(target.url)) act(() => reveal(target))();
    }
    // The editor routes with pushState, so the URL is watched rather than waited for; the host is put back if a render removed it.
    let href = location.href;
    setInterval(() => {
      rehome();
      if (location.href === href) return;
      href = location.href;
      if (state.view !== "form") render();
    }, 500);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
