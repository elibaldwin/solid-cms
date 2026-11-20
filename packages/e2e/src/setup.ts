import { auditDir, clearAudit } from "./audit";

// Each run's audit starts empty (TEST-7).
export default function setup(): void {
  const dir = auditDir();
  if (dir) clearAudit(dir);
}
