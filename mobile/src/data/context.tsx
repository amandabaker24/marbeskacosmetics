import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { PlannerData } from "../domain/routines";
import type { PlannerRepository } from "./repository";
import { openPlanner } from "./sqlite";

type Planner = {
  data: PlannerData;
  getSnapshot: () => PlannerData;
  save: (mutate: (data: PlannerData) => void) => Promise<void>;
};
const Context = createContext<Planner | null>(null);
let opening: Promise<PlannerRepository> | undefined;

export function PlannerProvider({ children, loading }: { children: ReactNode; loading: (error: boolean, retry: () => void) => ReactNode }) {
  const [data, setData] = useState<PlannerData>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const repository = useRef<PlannerRepository | null>(null);
  const snapshot = useRef<PlannerData | null>(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    opening ??= openPlanner().catch(error => {
      opening = undefined;
      throw error;
    });
    opening.then(async db => {
      const state = await db.read();
      if (active) {
        repository.current = db;
        snapshot.current = state;
        setData(state);
      }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);

  const getSnapshot = useCallback(() => {
    if (!snapshot.current) throw new Error("The planner is still loading.");
    return snapshot.current;
  }, []);

  const save = useCallback((mutate: (state: PlannerData) => void) => {
    const task = queue.current.then(async () => {
      if (!repository.current) throw new Error("The planner is still loading.");
      const state = await repository.current.update(mutate);
      snapshot.current = state;
      setData(state);
    });
    queue.current = task.catch(() => {});
    return task;
  }, []);

  if (!data) return loading(error, () => { setError(false); setAttempt(value => value + 1); });
  return <Context.Provider value={{ data, getSnapshot, save }}>{children}</Context.Provider>;
}

export function usePlanner() {
  const planner = useContext(Context);
  if (!planner) throw new Error("Planner provider is missing.");
  return planner;
}
