import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { emptyPlanner, type PlannerData } from "../domain/routines";
import type { PlannerRepository } from "./repository";

const collections = ["segments", "overrides", "orders", "completions", "products"] as const;
type Collection = typeof collections[number];

async function readState(db: SQLiteDatabase): Promise<PlannerData> {
  const preferences = await db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE id = 1");
  const data = emptyPlanner();
  if (preferences) data.preferences = JSON.parse(preferences.value);
  const survey = await db.getFirstAsync<{ value: string }>("SELECT value FROM skin_survey WHERE id = 1");
  if (survey) data.skinSurvey = JSON.parse(survey.value);
  for (const table of collections) {
    const rows = await db.getAllAsync<{ value: string }>(`SELECT value FROM ${table}`);
    data[table] = rows.map(row => JSON.parse(row.value));
  }
  return data;
}

async function saveCollection(db: SQLiteDatabase, table: Collection, before: PlannerData[Collection], after: PlannerData[Collection]) {
  const previous = new Map(before.map(item => [item.id, JSON.stringify(item)]));
  for (const item of after) {
    const value = JSON.stringify(item);
    if (previous.get(item.id) !== value) {
      await db.runAsync(`INSERT OR REPLACE INTO ${table} (id, value) VALUES (?, ?)`, item.id, value);
    }
    previous.delete(item.id);
  }
  for (const id of previous.keys()) await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
}

async function saveState(db: SQLiteDatabase, before: PlannerData, after: PlannerData) {
  for (const table of collections) await saveCollection(db, table, before[table], after[table]);
  if (JSON.stringify(before.skinSurvey) !== JSON.stringify(after.skinSurvey)) {
    if (after.skinSurvey) await db.runAsync("INSERT OR REPLACE INTO skin_survey (id, value) VALUES (1, ?)", JSON.stringify(after.skinSurvey));
    else await db.runAsync("DELETE FROM skin_survey WHERE id = 1");
  }
  const preferences = JSON.stringify(after.preferences);
  if (JSON.stringify(before.preferences) !== preferences) {
    await db.runAsync("INSERT OR REPLACE INTO preferences (id, value) VALUES (1, ?)", preferences);
  }
}

export async function openPlanner(): Promise<PlannerRepository> {
  const db = await openDatabaseAsync("marbeska.db");
  try {
    await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON;");
    await db.withExclusiveTransactionAsync(async tx => {
      const version = await tx.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
      const current = version?.user_version ?? 0;
      if (current === 0) {
        await tx.execAsync(`
          CREATE TABLE preferences (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT NOT NULL);
          ${collections.map(name => `CREATE TABLE ${name} (id TEXT PRIMARY KEY, value TEXT NOT NULL);`).join("\n")}
        `);
        const sample = emptyPlanner(true);
        await tx.runAsync("INSERT INTO preferences VALUES (1, ?)", JSON.stringify(sample.preferences));
        await saveCollection(tx, "products", [], sample.products);
      }
      if (current < 2) {
        await tx.execAsync(`
          CREATE TABLE skin_survey (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT NOT NULL);
          PRAGMA user_version = 2;
        `);
      }
    });
  } catch (error) {
    await db.closeAsync();
    throw error;
  }

  return {
    read: () => readState(db),
    async update(mutate) {
      let result: PlannerData | undefined;
      await db.withExclusiveTransactionAsync(async tx => {
        await tx.execAsync("PRAGMA secure_delete = ON");
        const before = await readState(tx);
        const after: PlannerData = JSON.parse(JSON.stringify(before));
        mutate(after);
        await saveState(tx, before, after);
        result = after;
      });
      if (!result) throw new Error("Routine changes were not saved.");
      return result;
    },
  };
}
