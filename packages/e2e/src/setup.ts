import { rmSync } from "node:fs";
import { auditDir, clearAudit } from "./audit";
import { remoteRun } from "./config";

// Each run's audit starts empty (TEST-7), and so do its kept copies and its stand-in's list (CHART-8).
export default function setup(): void {
  const dir = auditDir();
  if (dir) clearAudit(dir);
  rmSync(remoteRun().dir, { recursive: true, force: true });
}
