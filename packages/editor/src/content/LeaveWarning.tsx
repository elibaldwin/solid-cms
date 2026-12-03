import { createSignal, onSettled } from "solid-js";
import { useEnv } from "../shell/env";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Asks before leaving what holds changes nothing has saved (SAFE-13, SAFE-14): the shell's links, the back link, the
 * palette and Back wait for an answer, and closing the tab gets the browser's own warning.
 */
export function LeaveWarning(props: { unsaved: () => boolean; children: string }) {
  const env = useEnv();
  const [answer, setAnswer] = createSignal<((leave: boolean) => void) | null>(null);
  const leaveGuard = () => (props.unsaved() ? new Promise<boolean>((resolve) => setAnswer(() => resolve)) : true);
  onSettled(() => {
    const unguard = env.router.beforeLeave(leaveGuard);
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!props.unsaved()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      unguard();
      window.removeEventListener("beforeunload", onUnload);
    };
  });
  const answered = (leave: boolean) => {
    const resolve = answer();
    setAnswer(null);
    resolve?.(leave);
  };
  return (
    <ConfirmDialog open={answer() !== null} title="You have unsaved changes" confirm="Leave without saving" onConfirm={() => answered(true)} onClose={() => answered(false)}>
      <p>{props.children}</p>
    </ConfirmDialog>
  );
}
