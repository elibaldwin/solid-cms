// ANIM-4: a surface's motion compared as what each side declares, read through the Web Animations API as it opens and
// as it closes: for the surface and for what lies behind it, each move or fade, where it comes from (or goes to), how
// long it takes and its easing. Live's are CSS animations (its Tailwind keyframes) and transitions (its SEO modal);
// ours are transitions; the API reads both alike. The rest of the tool measures with motion settled or switched off.

/** One move or fade: of the surface or of what lies behind it, its pose away from rest, its length and easing. */
export interface MotionRead {
  part: "surface" | "behind";
  kind: "move" | "fade";
  /** The pose away from rest: where it comes from as it opens, where it goes as it closes ("x -100%", "y 140px", "0"). */
  away: string;
  duration: number;
  easing: string;
}

/**
 * Keeps the animations running now (or starting within a few frames), with their targets, for `classifyMotion`.
 * Run in the page right after the press.
 */
export async function captureMotion(): Promise<number> {
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const running = () => document.getAnimations().filter((animation) => animation.playState === "running" && (animation.effect as KeyframeEffect | null)?.target);
  for (let tries = 0; tries < 10 && running().length === 0; tries++) await frame();
  await frame();
  const kept = running();
  (window as unknown as { fidMotion: Animation[] }).fidMotion = kept;
  return kept.length;
}

/** What was kept, as moves and fades of the surface marked `selector` and of what lies behind it. */
export function classifyMotion(args: { selector: string; closing: boolean }): MotionRead[] {
  const surface = document.querySelector(args.selector);
  const kept = (window as unknown as { fidMotion?: Animation[] }).fidMotion ?? [];
  if (!surface) return [];
  const zero = (value: string) => (/^-?0(px|%)?$/.test(value.trim()) ? "0" : value.trim());
  // A move's pose, from a translate or a transform: across, down, both, or none.
  const pose = (value: string): string => {
    const text = value.trim();
    if (!text || text === "none") return "none";
    let x = "0";
    let y = "0";
    const translate = /^(-?[\d.]+(?:px|%)?)(?:\s+(-?[\d.]+(?:px|%)?))?$/.exec(text);
    if (translate) {
      x = translate[1]!;
      y = translate[2] ?? "0";
    } else {
      for (const part of text.matchAll(/translate([XY]?)\(([^)]*)\)/g)) {
        const values = part[2]!.split(",").map((each) => each.trim());
        if (part[1] === "X") x = values[0]!;
        else if (part[1] === "Y") y = values[0]!;
        else [x, y = "0"] = values as [string, string?];
      }
      const matrix = /^matrix\(([^)]*)\)$/.exec(text);
      if (matrix) {
        const values = matrix[1]!.split(",").map((each) => each.trim());
        x = `${values[4]}px`;
        y = `${values[5]}px`;
      }
    }
    const [across, down] = [zero(x), zero(y)];
    if (across === "0" && down === "0") return "none";
    return [across !== "0" ? `x ${across}` : "", down !== "0" ? `y ${down}` : ""].filter(Boolean).join(" ");
  };
  const out: MotionRead[] = [];
  for (const animation of kept) {
    const effect = animation.effect as KeyframeEffect;
    const target = effect.target as Element;
    if (!target.isConnected) continue;
    const timing = effect.getTiming();
    if (timing.iterations === Infinity) continue;
    const covers = (() => {
      const box = target.getBoundingClientRect();
      return getComputedStyle(target).position === "fixed" && box.width >= innerWidth - 1 && box.height >= innerHeight - 1;
    })();
    const part = effect.pseudoElement === "::backdrop" ? "behind" : target === surface || target.contains(surface) || surface.contains(target) ? (covers && !target.contains(surface) ? "behind" : "surface") : covers ? "behind" : null;
    if (!part) continue;
    const frames = effect.getKeyframes();
    const resolve = (value: unknown) => String(value ?? "").replace(/var\((--[\w-]+)\)/g, (_, name: string) => getComputedStyle(target).getPropertyValue(name).trim());
    const props = (animation as CSSTransition).transitionProperty ? [(animation as CSSTransition).transitionProperty] : Object.keys(frames[0] ?? {}).filter((key) => key === "transform" || key === "translate" || key === "opacity");
    const easing = timing.easing !== "linear" ? String(timing.easing) : String(frames[0]?.easing ?? "linear");
    for (const prop of props) {
      if (prop !== "transform" && prop !== "translate" && prop !== "opacity") continue;
      const at = resolve((args.closing ? frames.at(-1) : frames[0])?.[prop as keyof ComputedKeyframe]);
      const rest = resolve((args.closing ? frames[0] : frames.at(-1))?.[prop as keyof ComputedKeyframe]);
      if (at === rest) continue;
      out.push({ part, kind: prop === "opacity" ? "fade" : "move", away: prop === "opacity" ? zero(at) : pose(at), duration: Math.round(Number(timing.duration)), easing });
    }
  }
  const seen = new Set<string>();
  return out
    .filter((each) => {
      const key = JSON.stringify(each);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => `${a.part}${a.kind}`.localeCompare(`${b.part}${b.kind}`));
}

/** A side's motion, written out: "surface move from y 100%, 300 ms ease-out; behind fade from 0, 300 ms ease-out". */
export const motionText = (reads: readonly MotionRead[] | undefined, closing: boolean) =>
  !reads ? "not measured" : reads.length === 0 ? "none" : reads.map((each) => `${each.part} ${each.kind} ${closing ? "to" : "from"} ${each.away}, ${each.duration} ms ${each.easing}`).join("; ");
