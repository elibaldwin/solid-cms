// What the draft is sized by (INFRA-4). Each number names where it was measured or decided; FINDINGS is docs/FINDINGS.md.

/** A replica: 1 vCPU and 2 GiB. A process draws on one thread and past its knee holds 1.0 to 1.4 GB (FINDINGS' "v10 — M86", "Memory under load"; "v10 — M87", "Peak memory under overload"). */
export const REPLICA = { cpu: 1, memory: "2Gi" } as const;

/** The draw limit's defaults (DECISIONS 0235; FINDINGS' "v10 — M87", "Calibration"): 4 drawn at once, 16 waiting, 500 ms. */
export const ADMISSION = { drawLimit: 4, queue: 16, waitMs: 500 } as const;

/**
 * Container Apps adds a replica when requests in hand pass this, per replica: past the 4 being drawn, half the queue, so
 * a replica is added before its readers are refused (FINDINGS' "v10 — M87").
 */
export const SCALE_AT_REQUESTS = ADMISSION.drawLimit + ADMISSION.queue / 2;

/** SHIP-2's grace and bound, 10 s each (DECISIONS 0236); the platform waits longer before it kills. */
export const STOPPING = { graceMs: 10_000, drainMs: 10_000, terminationSeconds: 30 } as const;

/** ADMIT-3's checks (DECISIONS 0235), on the port the image serves (SHIP-1). */
export const PROBES = { port: 3000, live: "/_cms/live", ready: "/_cms/ready" } as const;

/**
 * Prod's replicas. With no CDN, 3x the newsletter's peak minute took 2.37 cores measured here, 14 replicas of 0.35 cores
 * if an Azure vCPU does half an M3 core's work (FINDINGS' "v10 — M86", "What it comes to"); at 1 vCPU kept under 70%,
 * that is 7. One is always up, as a reader's first page shouldn't wait for a start.
 */
export const PROD_REPLICAS = { min: 1, max: 8 } as const;

/**
 * A process's connections: its pool (CMS_DB_POOL), the page statement's pool (half of it) and one that listens for
 * changes. M86 counted 15 for the pools and saw 16 open at most in its ramp (FINDINGS' "v10 — M86", "The database" and
 * the ramp's Connections column).
 */
export const connectionsPerProcess = (pool: number) => pool + Math.max(1, Math.ceil(pool / 2)) + 1;

/**
 * The databases' tiers (FINDINGS' "v10 — M86", "The database"): B2s, 2 burstable vCores, carries steady state and
 * election night's sustained hours at 3x without a CDN; B1ms, 1 vCore, carries steady state, which is all non-prod sees.
 * Their max_connections are Azure's defaults for the SKU: B1ms's 50 as M86 read it; B2s's 429 is Azure's documented
 * default, not read for M86, so it is checked on the server ("show max_connections") before prod relies on it. The
 * draft keeps 15 back for Azure's own connections and an admin's.
 */
export const DATABASES = {
  prod: { sku: "Standard_B2s", tier: "Burstable", vCores: 2, storageGB: 32, backupDays: 14, maxConnections: 429, pool: 10 },
  // A pool of 2 so dev, qa and a few branches share B1ms's 50: non-prod has a few readers at a time.
  nonprod: { sku: "Standard_B1ms", tier: "Burstable", vCores: 1, storageGB: 32, backupDays: 7, maxConnections: 50, pool: 2 },
  reserved: 15,
} as const;

/** How long logs are kept, in days. */
export const LOG_DAYS = 30;
