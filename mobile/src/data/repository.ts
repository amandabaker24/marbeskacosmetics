import type { PlannerData } from "../domain/routines";

export interface PlannerRepository {
  read(): Promise<PlannerData>;
  update(mutate: (data: PlannerData) => void): Promise<PlannerData>;
}
