import { Button, Dialog, Field, Input, Menu, SegmentedControl, type IconNode, type MenuItem } from "@cms/ui";
import { ChevronDown, Monitor, Moon, Smartphone, Sun, SunMoon, Tablet } from "@cms/ui/icons";
import { createSignal } from "solid-js";
import type { Session } from "./session";
import { samePreset, type Preset, type Scheme } from "./viewport";

const deviceIcons: Record<string, IconNode> = { Desktop: Monitor, Tablet, Mobile: Smartphone };
const sizeOf = (preset: { width: number; height?: number | undefined }) => `${preset.width} × ${preset.height ?? "auto"}`;

/** The canvas bar's sizes for the preview (BAR-2): a device, or any other declared or saved size. */
export function DeviceControls(props: { session: Session; presets: readonly Preset[]; onSavePreset: (name: string) => void; onRemovePreset: (preset: Preset) => void }) {
  const state = () => props.session.state;
  const [naming, setNaming] = createSignal(false);
  const [name, setName] = createSignal("");
  const devices = () => props.presets.filter((preset) => preset.source === "default");
  const current = () => props.presets.find((preset) => samePreset(preset, state().viewport));
  const choose = (preset: Preset) => props.session.setViewport({ width: preset.width, height: preset.height ?? null });
  const sizes = (): MenuItem[] => {
    const mine = props.presets.filter((preset) => preset.source === "user");
    return [
      ...props.presets.map((preset) => ({ label: preset.name, shortcut: sizeOf(preset), checked: preset === current(), onSelect: () => choose(preset) })),
      { separator: true as const },
      { label: "Save this size…", disabled: current() !== undefined, onSelect: () => (setName(""), setNaming(true)) },
      ...mine.map((preset) => ({ label: `Remove “${preset.name}”`, onSelect: () => props.onRemovePreset(preset) })),
    ];
  };
  const save = () => {
    if (!name().trim()) return;
    props.onSavePreset(name().trim());
    setNaming(false);
  };

  return (
    <>
      <SegmentedControl
        label="Device"
        size="sm"
        value={devices().find((preset) => preset === current())?.name}
        onChange={(chosen) => choose(devices().find((preset) => preset.name === chosen)!)}
        options={devices().map((preset) => ({ value: preset.name, label: `${preset.name} · ${sizeOf(preset)}`, icon: deviceIcons[preset.name] ?? Monitor }))}
      />
      <Menu
        label="Preview sizes"
        placement="bottom"
        items={sizes()}
        trigger={(trigger) => (
          <Button size="sm" variant="ghost" class="cms-viewport-size" iconEnd={ChevronDown} aria-label={`Preview size: ${current()?.name ?? "custom"}, ${sizeOf({ width: state().viewport.width, height: state().viewport.height ?? undefined })}`} {...trigger}>
            {current()?.name ?? "Custom"}
          </Button>
        )}
      />
      <Dialog
        open={naming()}
        onClose={() => setNaming(false)}
        title="Save this size"
        description={`${sizeOf({ width: state().viewport.width, height: state().viewport.height ?? undefined })} will be listed with your preview sizes.`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setNaming(false)}>Cancel</Button>
            <Button variant="primary" disabled={!name().trim()} onClick={save}>
              Save size
            </Button>
          </>
        }
      >
        <Field label="Name">
          <Input value={name()} placeholder="Small laptop" onInput={(event) => setName(event.currentTarget.value)} onKeyDown={(event) => event.key === "Enter" && save()} />
        </Field>
      </Dialog>
    </>
  );
}

/** The color scheme the site is drawn in, in the preview. It doesn't touch the editor's own theme. */
export function SchemeControl(props: { session: Session; onScheme: (scheme: Scheme) => void }) {
  return (
    <SegmentedControl
      label="Preview color scheme"
      size="sm"
      value={props.session.state.scheme}
      onChange={(scheme) => props.onScheme(scheme)}
      options={[
        { value: "system", label: "Preview in the system's color scheme", icon: SunMoon },
        { value: "light", label: "Preview in light", icon: Sun },
        { value: "dark", label: "Preview in dark", icon: Moon },
      ]}
    />
  );
}
