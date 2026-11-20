import type { Db } from "../db/types";
import { ENTRIES, SCHEDULE } from "./names";

export type ScheduledAction = "publish" | "unpublish";

/** A publish or unpublish waiting for its time. */
export interface Scheduled {
  id: string;
  entry: string;
  type: string;
  action: ScheduledAction;
  /** ISO 8601, UTC. */
  at: string;
  createdBy: string | null;
  /** Set when it came due and couldn't be done; it then waits to be removed. */
  error: string | null;
}

export interface ScheduleApi {
  /** Publishes or unpublishes the entry at `at`. Needs the right to publish it. Returns the schedule item's id. */
  schedule(id: string, action: ScheduledAction, at: string | Date): Promise<string>;
  /** Takes a scheduled change off the list before it happens. */
  unschedule(scheduleId: string): Promise<void>;
  /** What is scheduled, soonest first: for one entry, or for all. */
  scheduled(options?: { entry?: string }): Promise<Scheduled[]>;
}

interface Row {
  id: string;
  entry: string;
  type: string;
  action: ScheduledAction;
  at: Date | string;
  created_by: string | null;
  error: string | null;
}
const toScheduled = (row: Row): Scheduled => ({ id: row.id, entry: row.entry, type: row.type, action: row.action, at: new Date(row.at).toISOString(), createdBy: row.created_by, error: row.error });
const SELECT = `select s.id, s.entry_id as entry, e.type, s.action, s.at, s.created_by, s.error from ${SCHEDULE} s join ${ENTRIES} e on e.id = s.entry_id`;

/** The table behind scheduled publishing. Access rules and the actions themselves are the Cms's. */
export function createScheduleStore(db: Db) {
  return {
    async add(entry: string, action: ScheduledAction, at: Date, user: string | null): Promise<string> {
      if (action !== "publish" && action !== "unpublish") throw new Error(`Can't schedule "${String(action)}".`);
      if (Number.isNaN(at.getTime())) throw new Error("A scheduled change needs a valid time.");
      const id = `sched-${crypto.randomUUID()}`;
      await db.query(`insert into ${SCHEDULE} (id, entry_id, action, at, created_by) values ($1, $2, $3, $4, $5)`, [id, entry, action, at.toISOString(), user]);
      return id;
    },
    async get(id: string): Promise<Scheduled | null> {
      const { rows } = await db.query<Row>(`${SELECT} where s.id = $1`, [id]);
      return rows[0] ? toScheduled(rows[0]) : null;
    },
    async remove(id: string): Promise<void> {
      await db.query(`delete from ${SCHEDULE} where id = $1`, [id]);
    },
    async list(entry?: string): Promise<Scheduled[]> {
      const { rows } = await db.query<Row>(`${SELECT} ${entry ? "where s.entry_id = $1" : ""} order by s.at, s.id`, entry ? [entry] : []);
      return rows.map(toScheduled);
    },
    /** What has come due and hasn't failed, soonest first. */
    async due(now: Date): Promise<Scheduled[]> {
      const { rows } = await db.query<Row>(`${SELECT} where s.at <= $1 and s.error is null order by s.at, s.id`, [now.toISOString()]);
      return rows.map(toScheduled);
    },
    async fail(id: string, error: string): Promise<void> {
      await db.query(`update ${SCHEDULE} set error = $2 where id = $1`, [id, error]);
    },
  };
}
