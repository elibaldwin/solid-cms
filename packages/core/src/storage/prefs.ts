import type { Db } from "../db/types";
import { PREFS } from "../schema/names";

/** What each editor user has chosen for themselves, by key: the theme, saved viewports and so on. */
export interface Preferences {
  get(userId: string): Promise<Record<string, unknown>>;
  /** Stores a value. `undefined` removes the key. */
  set(userId: string, key: string, value: unknown): Promise<void>;
}

export function createPreferences(db: Db): Preferences {
  return {
    async get(userId) {
      const { rows } = await db.query<{ key: string; value: unknown }>(`select key, value from ${PREFS} where user_id = $1`, [userId]);
      return Object.fromEntries(rows.map((row) => [row.key, row.value]));
    },
    async set(userId, key, value) {
      if (value === undefined) {
        await db.query(`delete from ${PREFS} where user_id = $1 and key = $2`, [userId, key]);
        return;
      }
      await db.query(`insert into ${PREFS} (user_id, key, value) values ($1, $2, $3::jsonb) on conflict (user_id, key) do update set value = excluded.value`, [
        userId,
        key,
        JSON.stringify(value),
      ]);
    },
  };
}
