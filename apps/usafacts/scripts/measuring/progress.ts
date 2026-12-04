// "bun run progress": the long run going now (the fidelity run, the sweep, the import, the redirect finder, verify),
// as a bar with its times, or "nothing running".
import { current } from "@cms/e2e/progress";

console.log(current());
