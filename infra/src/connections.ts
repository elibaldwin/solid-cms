import { connectionsPerProcess, DATABASES } from "./sizing";

export interface ConnectionBudget {
  /** The processes that may run at once on the server, with their pool sizes. */
  processes: { what: string; count: number; pool: number }[];
  maxConnections: number;
}

export interface ConnectionCheck {
  needed: number;
  available: number;
  fits: boolean;
  message: string;
}

/** INFRA-4: whether every process that may run at once fits the server's connections, with Azure's reserve kept. */
export function checkConnections(budget: ConnectionBudget): ConnectionCheck {
  const needed = budget.processes.reduce((sum, each) => sum + each.count * connectionsPerProcess(each.pool), 0);
  const available = budget.maxConnections - DATABASES.reserved;
  const terms = budget.processes.map((each) => `${each.count} × ${connectionsPerProcess(each.pool)} (${each.what})`).join(" + ");
  return { needed, available, fits: needed <= available, message: `${terms} = ${needed} connections, of the ${available} the server allows.` };
}

/** Stops the program when the budget doesn't fit, so a preview fails before anything is made. */
export function requireConnections(server: string, budget: ConnectionBudget): ConnectionCheck {
  const check = checkConnections(budget);
  if (!check.fits) throw new Error(`${server}'s connections don't fit: ${check.message} Use a smaller CMS_DB_POOL, fewer replicas, or a tier with more connections.`);
  return check;
}

/**
 * One deploy runs at a time in an environment (the workflow's concurrency group), so at most one app's replicas are
 * doubled while its new revision starts beside the old one, and one deploy step (migrate, upload or the backfill) runs.
 */
export const prodBudget = (maxReplicas: number, pool: number): ConnectionBudget => ({
  maxConnections: DATABASES.prod.maxConnections,
  processes: [
    { what: "the site's replicas", count: maxReplicas, pool },
    { what: "a new revision's, beside them during a deploy", count: maxReplicas, pool },
    { what: "a deploy step", count: 1, pool },
  ],
});

export const nonprodBudget = (branches: number, pool: number): ConnectionBudget => ({
  maxConnections: DATABASES.nonprod.maxConnections,
  processes: [
    { what: "dev and qa, one replica each", count: 2, pool },
    { what: "a new revision's, during a deploy", count: 1, pool },
    { what: "a deploy step", count: 1, pool },
    { what: "branches, one replica each", count: branches, pool },
  ],
});

/** How many branches non-prod's server has room for. */
export function branchLimit(pool: number): number {
  let branches = 0;
  while (checkConnections(nonprodBudget(branches + 1, pool)).fits) branches += 1;
  return branches;
}
