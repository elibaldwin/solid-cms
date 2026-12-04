import { rmSync } from "node:fs";
import { auditDir, conflicts, readRecords } from "./audit";
import { remoteRun } from "./config";

/** TEST-7: fails the run when specs that run side by side change an entry another of them changes or reads. */
export default function teardown(): void {
  rmSync(remoteRun().dir, { recursive: true, force: true });
  const dir = auditDir();
  if (!dir) return;
  const found = conflicts(readRecords(dir));
  if (found.length === 0) return;
  const message = `Specs that run at the same time share entries (TEST-7). Give each its own, or make it a story:\n  ${found.join("\n  ")}`;
  if (process.env.CMS_E2E_AUDIT_REPORT) console.log(message);
  else throw new Error(message);
}
