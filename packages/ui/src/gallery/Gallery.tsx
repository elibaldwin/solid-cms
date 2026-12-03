import type { JSX } from "@solidjs/web";
import { For, Show, createSignal, onSettled } from "solid-js";
import { AlignCenter, AlignLeft, AlignRight, Box, Copy, FileText, Image, Inbox, LayoutGrid, Monitor, Moon, Plus, Search, Settings, Smartphone, Sun, Tablet, Trash2, Type } from "lucide";
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  ColorPicker,
  ColorSwatch,
  Combobox,
  ContextMenu,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  FixedValue,
  Icon,
  IconButton,
  IconLink,
  Input,
  Kbd,
  Menu,
  MultiSelect,
  MultiSelectList,
  NumberInput,
  Pager,
  Panel,
  Popover,
  Section,
  SegmentedControl,
  Select,
  SelectionBar,
  Skeleton,
  Slider,
  Spinner,
  Tabs,
  Textarea,
  LineTextarea,
  ToastProvider,
  Toggle,
  Tree,
  applyTheme,
  fullText,
  tooltip,
  useToast,
  type MenuItem,
  type TableColumn,
  type ThemePreference,
  type TreeNode,
} from "../index";
import "./gallery.css";

function Group(props: { id: string; title: string; note?: string; children: JSX.Element }) {
  return (
    <section class="cms-gallery-group" id={`gallery-${props.id}`} aria-labelledby={`gallery-${props.id}-title`}>
      <header>
        <h2 class="cms-h2" id={`gallery-${props.id}-title`}>
          {props.title}
        </h2>
        <Show when={props.note}>
          <p class="cms-muted">{props.note}</p>
        </Show>
      </header>
      <div class="cms-gallery-body">{props.children}</div>
    </section>
  );
}

function Row(props: { label: string; children: JSX.Element }) {
  return (
    <div class="cms-gallery-row">
      <span class="cms-caps">{props.label}</span>
      <div class="cms-gallery-items">{props.children}</div>
    </div>
  );
}

/** Rows for the table's specimen. */
interface SampleRow {
  id: string;
  title: string;
  address: string;
  status: string;
  changed: string;
}
const SAMPLE_ROWS: SampleRow[] = Array.from({ length: 12 }, (_, index) => ({
  id: `row-${index}`,
  title: ["Autumn collection", "How are public schools funded in each state?", "About us", "Spring sale", "Contact"][index % 5]!,
  address: ["/autumn", "/answers/how-are-public-schools-funded/state/alabama", "/about", "/sale", "/contact"][index % 5]!,
  status: index % 3 === 0 ? "Draft" : "Published",
  changed: `${(index % 28) + 1} Nov`,
}));
const SAMPLE_COLUMNS: TableColumn<SampleRow>[] = [
  { id: "title", header: "Title", sortable: true, fill: true, cell: (row) => <span class="cms-truncate cms-table-primary">{row.title}</span> },
  { id: "address", header: "Address", sortable: true, capped: true, cellClass: "cms-mono cms-muted", cell: (row) => <span class="cms-truncate">{row.address}</span> },
  { id: "changed", header: "Last changed", sortable: true, cell: (row) => row.changed },
  { id: "status", header: "Status", sortable: true, cell: (row) => <Badge tone={row.status === "Draft" ? "neutral" : "success"}>{row.status}</Badge> },
];
const COLUMN_OPTIONS = ["Title", "Address", "Type", "Status", "Last changed", "Published on", "Author", "Topic", "Question", "Location"].map((label) => ({ value: label.toLowerCase().replaceAll(" ", "-"), label }));

const menuItems = (log: (text: string) => void): MenuItem[] => [
  { label: "Duplicate", icon: Copy, shortcut: "⌘D", onSelect: () => log("Duplicate") },
  { label: "Wrap in Section", icon: Box, onSelect: () => log("Wrap") },
  { label: "Show outlines", checked: true, onSelect: () => log("Outlines") },
  { label: "Paste", disabled: true, shortcut: "⌘V", onSelect: () => log("Paste") },
  { separator: true },
  { label: "Delete", icon: Trash2, danger: true, shortcut: "⌫", onSelect: () => log("Delete") },
];

const tree: TreeNode[] = [
  { id: "hero", label: "Hero", icon: Image },
  {
    id: "section",
    label: "Section",
    icon: Box,
    children: [
      { id: "heading", label: "Heading", icon: Type },
      {
        id: "grid",
        label: "Grid",
        icon: LayoutGrid,
        detail: "3 columns",
        children: [
          { id: "card-1", label: "Product card", icon: FileText },
          { id: "card-2", label: "Product card", icon: FileText },
        ],
      },
    ],
  },
  { id: "footer", label: "Rich text", icon: Type },
];

const colorTokens = [
  { value: "color.brand", label: "brand", swatch: "#1f4e5f" },
  { value: "color.text", label: "text", swatch: "#111827", swatchDark: "#f3f4f6" },
  { value: "color.muted", label: "muted", swatch: "#6b7280", swatchDark: "#9ca3af" },
  { value: "color.surface", label: "surface", swatch: "#f3f0e8", swatchDark: "#1c1917" },
];

const ramp = ["0", "25", "50", "100", "150", "200", "300", "400", "500", "600", "700", "800", "850", "900", "950"];
const semantic = ["bg", "surface", "surface-raised", "surface-sunken", "control", "border", "border-strong", "text", "text-muted", "text-subtle", "accent", "accent-subtle", "danger", "success", "warning", "fragment"];
const spaces = ["0-5", "1", "1-5", "2", "3", "4", "5", "6", "8", "10", "12"];
const radii = ["xs", "sm", "md", "lg", "xl", "full"];
const shadows = ["sm", "md", "lg"];
const sizes = ["xs", "sm", "md", "lg", "xl", "2xl"];

function Toasts() {
  const toast = useToast();
  return (
    <>
      <Button onClick={() => toast.show({ title: "Draft saved" })}>Neutral</Button>
      <Button onClick={() => toast.show({ title: "Published", description: "The page is live at /about.", tone: "success" })}>Success</Button>
      <Button onClick={() => toast.show({ title: "Block deleted", action: { label: "Undo", onSelect: () => {} } })}>With action</Button>
      <Button onClick={() => toast.show({ title: "Couldn't save", description: "Someone else saved this page since you opened it.", tone: "danger" })}>Error</Button>
    </>
  );
}

/** Every @cms/ui component in every state. Plugin authors read it; the visual regression tests photograph it. */
export default function Gallery(props: { theme?: ThemePreference; onTheme?: (theme: ThemePreference) => void }) {
  const [ownTheme, setOwnTheme] = createSignal<ThemePreference>("light");
  const theme = () => props.theme ?? ownTheme();
  const setTheme = (next: ThemePreference) => {
    setOwnTheme(next);
    if (props.onTheme) props.onTheme(next);
    else applyTheme(next);
  };
  onSettled(() => {
    document.documentElement.classList.add("cms-document");
    if (!props.onTheme) applyTheme(theme());
  });

  const [text, setText] = createSignal("Autumn collection");
  const [choice, setChoice] = createSignal("published");
  const [width, setWidth] = createSignal<number | undefined>(320);
  const [unit, setUnit] = createSignal("px");
  const [token, setToken] = createSignal<string | undefined>("color.brand");
  const [family, setFamily] = createSignal<string | undefined>("Inter");
  const [summary, setSummary] = createSignal("A long summary wraps onto the next line instead of being cut off at the edge of the box, so it can be read whole.");
  const [shape, setShape] = createSignal<string | undefined>("circle");
  const [checked, setChecked] = createSignal(true);
  const [on, setOn] = createSignal(true);
  const [tablets, setTablets] = createSignal(true);
  const [level, setLevel] = createSignal(40);
  const [align, setAlign] = createSignal("left");
  const [device, setDevice] = createSignal("desktop");
  const [color, setColor] = createSignal("#2f5fe0");
  const [dialog, setDialog] = createSignal(false);
  const [roomy, setRoomy] = createSignal(false);
  const [tab, setTab] = createSignal("content");
  const [selected, setSelected] = createSignal<string | null>("heading");
  const [panel, setPanel] = createSignal(260);
  const [last, setLast] = createSignal("Nothing chosen yet");
  const [tableSort, setTableSort] = createSignal<{ column: string; direction: "asc" | "desc" } | undefined>({ column: "title", direction: "asc" });
  const [tableWidths, setTableWidths] = createSignal<Record<string, number>>({});
  const [tablePage, setTablePage] = createSignal(1);
  const [tableSize, setTableSize] = createSignal(25);
  const [picked, setPicked] = createSignal<string[]>(["row-1"]);
  const [shownColumns, setShownColumns] = createSignal(["title", "address", "status", "last-changed"]);
  const [kinds, setKinds] = createSignal(["image"]);
  const sortedRows = () => {
    const sort = tableSort();
    if (!sort) return SAMPLE_ROWS;
    const key = sort.column as keyof SampleRow;
    return [...SAMPLE_ROWS].sort((a, b) => a[key].localeCompare(b[key]) * (sort.direction === "asc" ? 1 : -1));
  };

  return (
    <ToastProvider>
      <div class="cms-ui cms-gallery">
        <header class="cms-gallery-header">
          <div>
            <h1 class="cms-h1">@cms/ui</h1>
            <p class="cms-muted">The editor's design system: tokens and components, in every state.</p>
          </div>
          <SegmentedControl
            label="Theme"
            value={theme()}
            onChange={setTheme}
            options={[
              { value: "light", label: "Light", icon: Sun },
              { value: "dark", label: "Dark", icon: Moon },
              { value: "system", label: "Match system", icon: Monitor },
            ]}
          />
        </header>

        <Group id="buttons" title="Button and IconButton">
          <Row label="Variants">
            <Button variant="primary">Publish</Button>
            <Button>Save draft</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="danger">Delete</Button>
          </Row>
          <Row label="Disabled">
            <Button variant="primary" disabled>
              Publish
            </Button>
            <Button disabled>Save draft</Button>
            <Button variant="ghost" disabled>
              Cancel
            </Button>
            <Button variant="danger" disabled>
              Delete
            </Button>
          </Row>
          <Row label="Icons, sizes, states">
            <Button icon={Plus}>Add block</Button>
            <Button size="sm" icon={Plus}>
              Add
            </Button>
            <Button size="sm" variant="primary">
              Small
            </Button>
            <Button loading>Saving</Button>
            <Button variant="ghost" pressed>
              Pressed
            </Button>
          </Row>
          <Row label="Icon buttons">
            <IconButton icon={Settings} label="Settings" />
            <IconButton icon={Copy} label="Duplicate" shortcut="⌘D" />
            <IconButton icon={Trash2} label="Delete" variant="secondary" />
            <IconButton icon={LayoutGrid} label="Grid view" pressed />
            <IconButton icon={Settings} label="Settings" size="sm" />
            <IconLink label="Open the design notes in a new tab" href="#" newTab />
            <IconButton icon={Trash2} label="Delete" disabled />
          </Row>
        </Group>

        <Group id="inputs" title="Input, Textarea, Select, NumberInput, Combobox, FixedValue">
          <div class="cms-gallery-grid">
            <Field label="Title" help="Shown in the browser tab.">
              <Input value={text()} onInput={(event) => setText(event.currentTarget.value)} />
            </Field>
            <Field label="Search">
              <Input type="search" placeholder="Search pages" leading={<Icon icon={Search} size="sm" />} />
            </Field>
            <Field label="Slug" error="A page with this path already exists." required>
              <Input value="/about" />
            </Field>
            <Field label="Path">
              <Input value="/locked" disabled />
            </Field>
            <FixedValue label="Pyrite ID" value="4821" note="Set when the entry was made." />
            <Field label="Status">
              <Select
                value={choice()}
                onChange={(event) => setChoice(event.currentTarget.value)}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published" },
                  { value: "archived", label: "Archived", disabled: true },
                ]}
              />
            </Field>
            <Field label="Status" error="Choose a status.">
              <Select options={[{ value: "", label: "Choose…" }]} />
            </Field>
            <Field label="Width">
              <NumberInput value={width()} onChange={setWidth} leading="W" unit={unit()} units={["px", "rem", "%"]} onUnitChange={setUnit} min={0} />
            </Field>
            <Field label="Opacity">
              <NumberInput value={80} onChange={() => {}} unit="%" min={0} max={100} disabled />
            </Field>
            <Field label="Color token">
              <Combobox value={token()} onChange={setToken} options={colorTokens} placeholder="Choose a token" />
            </Field>
            <Field label="Shape">
              <Combobox
                value={shape()}
                onChange={setShape}
                options={[
                  ["circle", '<circle cx="8" cy="8" r="7"/>'],
                  ["square", '<rect x="1" y="1" width="14" height="14"/>'],
                  ["triangle", '<path d="M8 1 15 15H1z"/>'],
                ].map(([name, shape]) => ({ value: name!, label: name!, picture: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${shape}</svg>`)}` }))}
                placeholder="Choose a shape"
              />
            </Field>
            <Field label="Font family" help="Type any family that isn't listed.">
              <Combobox
                value={family()}
                onChange={setFamily}
                allowCustom
                options={["Inter", "Georgia", "Source Serif", "IBM Plex Mono"].map((name) => ({ value: name, label: name }))}
              />
            </Field>
            <Field label="Description" class="cms-gallery-wide">
              <Textarea rows="2" placeholder="One or two sentences for search results." />
            </Field>
            <Field label="Summary, one line that wraps" class="cms-gallery-wide">
              <LineTextarea value={summary()} onInput={setSummary} />
            </Field>
          </div>
          <Row label="Inline layout">
            <div class="cms-gallery-narrow">
              <Field label="Columns" layout="inline">
                <NumberInput value={3} onChange={() => {}} min={1} max={12} />
              </Field>
              <Field label="Gap" layout="inline">
                <Select options={[{ value: "4", label: "space/4" }]} size="sm" />
              </Field>
              <Field label="Maximum width of the content" layout="inline" help="Leave it empty to fill the column.">
                <Input value="" placeholder="none" />
              </Field>
            </div>
          </Row>
        </Group>

        <Group id="choices" title="Checkbox, Toggle, Slider, SegmentedControl">
          <Row label="Checkbox">
            <Checkbox checked={checked()} onChange={(event) => setChecked(event.currentTarget.checked)}>
              Show price
            </Checkbox>
            <Checkbox>Open in a new tab</Checkbox>
            <Checkbox indeterminate>Some selected</Checkbox>
            <Checkbox checked disabled>
              Locked on
            </Checkbox>
            <Checkbox disabled>Locked off</Checkbox>
          </Row>
          <Row label="In a field">
            <div class="cms-gallery-narrow">
              <Field label="Hide from search engines" layout="check" help="Left out of the sitemap, and search engines are asked not to list it.">
                <Checkbox />
              </Field>
              <Field label="Show on tablets and every screen narrower than a tablet" layout="check" help="Off hides it below the tablet breakpoint.">
                <Toggle checked={tablets()} onChange={setTablets} />
              </Field>
            </div>
          </Row>
          <Row label="Toggle">
            <Toggle checked={on()} onChange={setOn} aria-label="Visible on mobile" />
            <Toggle checked={false} onChange={() => {}} aria-label="Off" />
            <Toggle checked onChange={() => {}} aria-label="Disabled on" disabled />
            <Toggle checked={false} onChange={() => {}} aria-label="Disabled off" disabled />
          </Row>
          <Row label="Slider">
            <div class="cms-gallery-narrow">
              <Slider value={level()} onInput={(event) => setLevel(event.currentTarget.valueAsNumber)} aria-label="Opacity" />
              <Slider value={60} aria-label="Disabled" disabled />
            </div>
          </Row>
          <Row label="Segmented">
            <SegmentedControl
              label="Text align"
              value={align()}
              onChange={setAlign}
              options={[
                { value: "left", label: "Left", icon: AlignLeft },
                { value: "center", label: "Center", icon: AlignCenter },
                { value: "right", label: "Right", icon: AlignRight },
              ]}
            />
            <SegmentedControl
              label="Device"
              value={device()}
              onChange={setDevice}
              options={[
                { value: "desktop", label: "Desktop", icon: Monitor },
                { value: "tablet", label: "Tablet", icon: Tablet },
                { value: "mobile", label: "Mobile", icon: Smartphone },
              ]}
            />
            <SegmentedControl
              label="Display"
              size="sm"
              value="flex"
              onChange={() => {}}
              options={[
                { value: "block", label: "Block" },
                { value: "flex", label: "Flex" },
                { value: "grid", label: "Grid" },
                { value: "none", label: "None", disabled: true },
              ]}
            />
          </Row>
        </Group>

        <Group id="color" title="ColorSwatch and ColorPicker">
          <Row label="Swatches">
            <ColorSwatch color="#2f5fe0" label="Accent" />
            <ColorSwatch color="#ffffff" dark="#111827" label="Surface, light and dark" />
            <ColorSwatch color="#2f5fe066" label="Translucent accent" />
            <ColorSwatch color={undefined} label="No color" />
            <ColorSwatch color="#1b7a48" size="lg" label="Large" />
            <ColorSwatch color="#c4302b" size="lg" shape="circle" label="Circle" />
          </Row>
          <Row label="Picker">
            <ColorPicker
              value={color()}
              onChange={setColor}
              swatches={[
                { label: "brand", color: "#1f4e5f" },
                { label: "text", color: "#111827" },
                { label: "muted", color: "#6b7280" },
                { label: "surface", color: "#f3f0e8" },
              ]}
            />
            <Popover
              label="Background color"
              trigger={(trigger) => (
                <Button {...trigger}>
                  <ColorSwatch color={color()} />
                  <span class="cms-mono">{color()}</span>
                </Button>
              )}
            >
              <ColorPicker value={color()} onChange={setColor} />
            </Popover>
          </Row>
        </Group>

        <Group id="overlays" title="Popover, Tooltip, Menu, ContextMenu, Dialog, Toast">
          <Row label="Popover">
            <Popover label="Page settings" trigger={(trigger) => <Button {...trigger}>Open popover</Button>}>
              {(close) => (
                <div class="cms-gallery-stack">
                  <Field label="Page title">
                    <Input value="About us" />
                  </Field>
                  <Button variant="primary" onClick={close}>
                    Done
                  </Button>
                </div>
              )}
            </Popover>
            <button type="button" class="cms-button" data-variant="secondary" ref={tooltip(() => "A tooltip names what an icon does", { shortcut: () => "⌘K" })}>
              Hover or focus me
            </button>
          </Row>
          <Row label="Cut text">
            <span class="cms-truncate cms-gallery-cut" tabindex={0} ref={fullText()}>
              Adult College jobs fair to bring 38 employers under one roof
            </span>
          </Row>
          <Row label="Menu">
            <Menu label="Block actions" items={menuItems(setLast)} trigger={(trigger) => <Button {...trigger}>Open menu</Button>} />
            <ContextMenu label="Block actions" items={() => menuItems(setLast)}>
              <div class="cms-gallery-target" tabindex={0}>
                Right-click here
              </div>
            </ContextMenu>
            <span class="cms-muted" data-testid="gallery-last">
              {last()}
            </span>
          </Row>
          <Row label="Dialog">
            <Button onClick={() => setDialog(true)}>Open dialog</Button>
            <Dialog
              open={dialog()}
              onClose={() => setDialog(false)}
              title="Delete this page?"
              description="It is referenced by 3 other entries, which will lose their link to it."
              size="sm"
              footer={
                <>
                  <Button onClick={() => setDialog(false)}>Cancel</Button>
                  <Button variant="danger" onClick={() => setDialog(false)}>
                    Delete page
                  </Button>
                </>
              }
            >
              <Checkbox>Also delete its redirects</Checkbox>
            </Dialog>
          </Row>
          <Row label="Dialog with room">
            <Button onClick={() => setRoomy(true)}>Open a dialog with room</Button>
            <Dialog open={roomy()} onClose={() => setRoomy(false)} title="Choose a page" size="xl">
              <DataTable label="Pages to choose from" columns={SAMPLE_COLUMNS} rows={SAMPLE_ROWS} rowKey={(row) => row.id} footer={<Pager page={1} size={25} total={SAMPLE_ROWS.length} onPage={() => {}} />} />
            </Dialog>
          </Row>
          <Row label="Toast">
            <Toasts />
          </Row>
        </Group>

        <Group id="structure" title="Tabs, Section, Tree, Panel">
          <div class="cms-gallery-columns">
            <div class="cms-gallery-card">
              <Tabs
                label="Inspector"
                value={tab()}
                onChange={setTab}
                fill
                tabs={[
                  { value: "content", label: "Content" },
                  { value: "style", label: "Style", badge: "3" },
                  { value: "page", label: "Page" },
                ]}
              >
                <Show
                  when={tab() === "style"}
                  fallback={
                    <div class="cms-gallery-pad cms-muted">
                      The <strong>{tab()}</strong> tab's content.
                    </div>
                  }
                >
                  <Section title="Layout" indicator indicatorLabel="Set at this breakpoint">
                    <Field label="Direction" layout="inline">
                      <SegmentedControl label="Direction" size="sm" fill value="row" onChange={() => {}} options={[{ value: "row", label: "Row" }, { value: "column", label: "Column" }]} />
                    </Field>
                    <Field label="Gap" layout="inline">
                      <NumberInput value={16} onChange={() => {}} unit="px" size="sm" />
                    </Field>
                  </Section>
                  <Section title="Typography" defaultOpen={false}>
                    <p class="cms-muted">Closed by default.</p>
                  </Section>
                  <Section title="Effects" actions={<IconButton icon={Plus} label="Add effect" size="sm" />}>
                    <EmptyState size="sm" title="No effects" description="Add a shadow or a filter." />
                  </Section>
                </Show>
              </Tabs>
            </div>
            <div class="cms-gallery-card">
              <Tree
                label="Outline"
                nodes={tree}
                selected={selected()}
                onSelect={(node) => setSelected(node.id)}
                trailing={(node) => <IconButton icon={Trash2} label={`Delete ${node.label}`} size="sm" />}
              />
            </div>
            <div class="cms-gallery-card cms-gallery-split">
              <Panel side="left" label="Demo panel" size={panel()} onResize={setPanel} min={160} max={360}>
                <div class="cms-gallery-pad">
                  <p class="cms-h3">Resizable panel</p>
                  <p class="cms-muted">Drag the edge, or focus it and use the arrow keys. {panel()}px wide.</p>
                </div>
              </Panel>
              <div class="cms-gallery-pad cms-muted">Canvas</div>
            </div>
          </div>
        </Group>

        <Group
          id="table"
          title="DataTable, Pager, SelectionBar"
          note="The one table every list uses (TABLE-1). Its headings sort; their edges are dragged, or moved with the arrow keys, to change a width. Rows scroll under the headings while the pager stays. Ticking a row puts the selection's bar in the tools' place, so nothing moves."
        >
          <div class="cms-gallery-table">
            <SelectionBar
              count={picked().length}
              hidden={picked().filter((id) => !sortedRows().some((row) => row.id === id)).length}
              label="Selected rows"
              onClear={() => setPicked([])}
              tools={
                <>
                  <Input type="search" aria-label="Search the specimen" placeholder="Search" leading={<Icon icon={Search} size="sm" />} />
                  <Button variant="ghost">Save search</Button>
                </>
              }
            >
              <Button size="sm" variant="primary">
                Publish…
              </Button>
              <Button size="sm" variant="danger">
                Delete…
              </Button>
            </SelectionBar>
            <DataTable
              label="Specimen pages"
              layoutKey="gallery"
              columns={SAMPLE_COLUMNS}
              rows={sortedRows()}
              rowKey={(row) => row.id}
              sort={tableSort()}
              onSort={(column) => {
                const now = tableSort();
                setTableSort(now?.column !== column ? { column, direction: "asc" } : now.direction === "asc" ? { column, direction: "desc" } : undefined);
              }}
              widths={tableWidths()}
              onResize={(column, width) => {
                const { [column]: _, ...rest } = tableWidths();
                setTableWidths(width === undefined ? rest : { ...rest, [column]: width });
              }}
              selection={{
                has: (id) => picked().includes(id),
                toggle: (row) => setPicked(picked().includes(row.id) ? picked().filter((id) => id !== row.id) : [...picked(), row.id]),
                page: (on) => setPicked(on ? SAMPLE_ROWS.map((row) => row.id) : []),
                rowLabel: (row) => row.title,
                pageLabel: "Select every row shown",
              }}
              footer={<Pager page={tablePage()} size={tableSize()} total={240} onPage={setTablePage} onSize={(size) => (setTableSize(size), setTablePage(1))} />}
            />
          </div>
        </Group>

        <Group id="multiselect" title="MultiSelect" note="Choosing several from a list (SEL-4): it stays open while ticking, searches when the list is long, and works from the keyboard. Columns also reorder: drag a ticked one by its grip, or Alt and an arrow key.">
          <Row label="Columns">
            <MultiSelect label="Columns" reorder options={COLUMN_OPTIONS} value={shownColumns()} onChange={setShownColumns} />
            <span class="cms-muted">{shownColumns().join(", ")}</span>
          </Row>
          <Row label="In a filter">
            <div class="cms-gallery-narrow cms-gallery-card">
              <MultiSelectList
                label="Kind of file"
                options={[
                  { value: "image", label: "Image" },
                  { value: "video", label: "Video" },
                  { value: "document", label: "Document" },
                ]}
                value={kinds()}
                onChange={setKinds}
              />
            </div>
          </Row>
        </Group>

        <Group id="feedback" title="Badge, Kbd, Spinner, Skeleton, EmptyState, Callout">
          <Row label="Badge">
            <Badge>Draft</Badge>
            <Badge tone="accent">Scheduled</Badge>
            <Badge tone="success">Published</Badge>
            <Badge tone="warning">Unsaved changes</Badge>
            <Badge tone="danger">3 errors</Badge>
          </Row>
          <Row label="Kbd, Spinner">
            <span>
              <Kbd>⌘</Kbd> <Kbd>K</Kbd>
            </span>
            <Kbd>Esc</Kbd>
            <Spinner />
            <Spinner size="sm" label="Saving" />
          </Row>
          <Row label="Skeleton">
            <div class="cms-gallery-narrow">
              <Skeleton lines={3} />
            </div>
            <Skeleton shape="circle" />
            <div class="cms-gallery-narrow">
              <Skeleton shape="block" />
            </div>
          </Row>
          <div class="cms-gallery-columns">
            <div class="cms-gallery-card">
              <EmptyState icon={Inbox} title="No pages yet" description="Pages you create appear here. Start from a blank page or a template.">
                <Button variant="primary" icon={Plus}>
                  New page
                </Button>
              </EmptyState>
            </div>
            <div class="cms-gallery-stack">
              <Callout title="This page has draft changes">Publishing replaces what visitors see.</Callout>
              <Callout tone="success" title="Published">
                Live at /about since 10:42.
              </Callout>
              <Callout tone="warning" title="Scheduled to unpublish">
                On 1 December at 09:00.
              </Callout>
              <Callout tone="danger" title="2 problems stop this from publishing" role="alert">
                The title is required. The hero image points at an unpublished asset.
              </Callout>
            </div>
          </div>
        </Group>

        <Group id="tokens" title="Tokens" note="Custom properties, light by default with dark values. Components use nothing else.">
          <Row label="Gray">
            <For each={ramp}>{(step) => <span class="cms-gallery-chip" style={{ background: `var(--cms-gray-${step})` }} ref={tooltip(() => `--cms-gray-${step}`)} />}</For>
          </Row>
          <Row label="Semantic">
            <For each={semantic}>{(name) => <span class="cms-gallery-chip" style={{ background: `var(--cms-${name})` }} ref={tooltip(() => `--cms-${name}`)} />}</For>
          </Row>
          <Row label="Spacing">
            <For each={spaces}>{(step) => <span class="cms-gallery-space" style={{ width: `var(--cms-space-${step})` }} ref={tooltip(() => `--cms-space-${step}`)} />}</For>
          </Row>
          <Row label="Type">
            <For each={sizes}>{(size) => <span style={{ "font-size": `var(--cms-text-${size})`, "line-height": "var(--cms-leading-xl)" }}>{size}</span>}</For>
          </Row>
          <Row label="Radius">
            <For each={radii}>{(name) => <span class="cms-gallery-radius" style={{ "border-radius": `var(--cms-radius-${name})` }}>{name}</span>}</For>
          </Row>
          <Row label="Shadow">
            <For each={shadows}>{(name) => <span class="cms-gallery-shadow" style={{ "box-shadow": `var(--cms-shadow-${name})` }}>{name}</span>}</For>
          </Row>
        </Group>
      </div>
    </ToastProvider>
  );
}
