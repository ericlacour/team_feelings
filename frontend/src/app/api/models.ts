/** Types des échanges REST, conformes aux schémas de `contract/schemas`. */

export interface Team {
  readonly teamId: string;
  readonly name: string;
  readonly scale: number;
}

export interface MyFeeling {
  readonly note: number;
  readonly scale: number;
  readonly updatedAt: string;
}

export interface CurrentSprint {
  readonly sprintId: number;
  readonly label: string;
  readonly comment: string;
  readonly closed: boolean;
  readonly myFeeling: MyFeeling | null;
}

export interface TeamState extends Team {
  readonly sprint: CurrentSprint | null;
}

export interface SprintSummary {
  readonly sprintId: number;
  readonly label: string;
  readonly current: boolean;
  readonly closed: boolean;
}

export interface OpenedSprint {
  readonly sprintId: number;
  readonly label: string;
  /** Libellé du sprint clos au passage, ou `null`. */
  readonly closed: string | null;
}

export interface ClosedSprint {
  readonly label: string;
  readonly votes: number;
}

export interface SprintComment {
  readonly label: string;
  readonly comment: string;
}

export interface Feeling {
  readonly pseudo: string;
  readonly note: number;
  readonly scale: number;
  readonly updatedAt: string;
}

/** Résultats d'un sprint : jamais l'association pseudo → note. */
export interface SprintResults {
  readonly sprintId: number;
  readonly label: string;
  readonly scale: number;
  readonly closed: boolean;
  readonly votes: number;
  readonly average: number | null;
  readonly distribution: readonly number[] | null;
  readonly voters: readonly string[];
  readonly convertedCount: number;
  readonly masked: boolean;
  readonly missing: number;
  readonly previous: { readonly label: string; readonly average: number | null } | null;
}
