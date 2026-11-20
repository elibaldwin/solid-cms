import { createEffect, createSignal } from "solid-js";

/**
 * Whether this island has hydrated. What depends on the visitor (the time, what they chose on an earlier step, the
 * address) is shown from then on; before, the island shows what the server rendered, so hydration matches it.
 */
export function useHydrated(): () => boolean {
  const [ready, setReady] = createSignal(false);
  createEffect(
    () => true,
    () => {
      setReady(true);
    },
  );
  return ready;
}
