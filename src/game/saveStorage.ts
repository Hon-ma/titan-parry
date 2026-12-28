import { MAP_NODE_DOSSIERS } from './bossDossierData';
import {
  createStarterEquipmentState,
  PersistedEquipmentState,
  sanitizeEquipmentState,
} from './equipmentData';
import { BossRank, BossRecord } from './types';

export const RECORDS_STORAGE_KEY = 'titan_parry_records';
export const ENTERED_BRANCHES_STORAGE_KEY = 'titan_parry_entered_branches';
export const EQUIPMENT_STORAGE_KEY = 'titan_parry_equipment_v1';
export const SAVE_BACKUP_STORAGE_KEY = 'titan_parry_save_backup_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface NormalSaveData {
  records: Record<string, BossRecord>;
  enteredBranchNodes: number[];
  equipment: PersistedEquipmentState;
}

interface SaveBackupPayload {
  version: 1;
  updatedAt: number;
  records: Record<string, BossRecord>;
  enteredBranchNodes: number[];
  equipment: PersistedEquipmentState;
}

const VALID_RANKS = new Set<string>(['S', 'A', 'B', 'C']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeParseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function normalizeRecords(raw: unknown): Record<string, BossRecord> | null {
  if (!isPlainObject(raw)) return null;
  const out: Record<string, BossRecord> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!isPlainObject(val)) continue;
    const cleared = Boolean(val.cleared);
    const time =
      typeof val.time === 'number' && Number.isFinite(val.time) && val.time >= 0 ? val.time : 0;
    const rank: BossRank =
      typeof val.rank === 'string' && VALID_RANKS.has(val.rank) ? (val.rank as BossRank) : 'B';

    const rec: BossRecord = {
      cleared,
      time,
      rank,
    };

    if (typeof val.attempts === 'number' && Number.isFinite(val.attempts) && val.attempts >= 0) {
      rec.attempts = Math.floor(val.attempts);
    }
    if (typeof val.encountered === 'boolean') {
      rec.encountered = val.encountered;
    }
    if (
      typeof val.bestFlasksLeft === 'number' &&
      Number.isFinite(val.bestFlasksLeft) &&
      val.bestFlasksLeft >= 0
    ) {
      rec.bestFlasksLeft = Math.floor(val.bestFlasksLeft);
    }
    if (
      typeof val.bestParries === 'number' &&
      Number.isFinite(val.bestParries) &&
      val.bestParries >= 0
    ) {
      rec.bestParries = Math.floor(val.bestParries);
    }
    if (typeof val.noDamageCleared === 'boolean') {
      rec.noDamageCleared = val.noDamageCleared;
    }
    if (
      typeof val.bestScore === 'number' &&
      Number.isFinite(val.bestScore) &&
      val.bestScore >= 0
    ) {
      rec.bestScore = Math.floor(val.bestScore);
    }

    if (rec.cleared) {
      rec.encountered = true;
      if (rec.attempts === undefined || rec.attempts < 4) {
        rec.attempts = 4;
      }
    }

    out[key] = rec;
  }
  return out;
}

export function normalizeEnteredBranches(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  const set = new Set<number>();
  for (const n of raw) {
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0) {
      set.add(Math.floor(n));
    }
  }
  return Array.from(set);
}

export function normalizeEquipmentState(raw: unknown): PersistedEquipmentState | null {
  if (!isPlainObject(raw)) return null;
  const hasKnownKey =
    'equipped' in raw ||
    'ownedIds' in raw ||
    'upgradeLevels' in raw ||
    'evolvedIds' in raw ||
    'materials' in raw ||
    'rarePity' in raw;
  if (!hasKnownKey) return null;
  return sanitizeEquipmentState(raw);
}

export function cloneRecords(records: Record<string, BossRecord>): Record<string, BossRecord> {
  const out: Record<string, BossRecord> = {};
  for (const [k, v] of Object.entries(records)) {
    out[k] = { ...v };
  }
  return out;
}

export function cloneEquipmentState(state: PersistedEquipmentState): PersistedEquipmentState {
  return sanitizeEquipmentState(state);
}

function safeGetItem(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(storage: StorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function inferBranchNodes(
  baseBranches: number[],
  records: Record<string, BossRecord>
): number[] {
  const set = new Set<number>(baseBranches);
  for (const d of MAP_NODE_DOSSIERS) {
    if (
      d.isBranch &&
      d.bossId &&
      (records[d.bossId]?.cleared || (records[d.bossId]?.attempts ?? 0) > 0)
    ) {
      set.add(d.nodeIndex);
    }
  }
  return Array.from(set);
}

export function loadNormalSaveData(storage: StorageLike | null): NormalSaveData {
  const fallback: NormalSaveData = {
    records: {},
    enteredBranchNodes: [],
    equipment: createStarterEquipmentState(),
  };
  if (!storage) return fallback;

  const primaryRecords = normalizeRecords(
    safeParseJson(safeGetItem(storage, RECORDS_STORAGE_KEY))
  );
  const primaryBranches = normalizeEnteredBranches(
    safeParseJson(safeGetItem(storage, ENTERED_BRANCHES_STORAGE_KEY))
  );
  const primaryEquipment = normalizeEquipmentState(
    safeParseJson(safeGetItem(storage, EQUIPMENT_STORAGE_KEY))
  );

  const backupRaw = safeParseJson(safeGetItem(storage, SAVE_BACKUP_STORAGE_KEY));
  const backupObj = isPlainObject(backupRaw) ? backupRaw : null;
  const backupRecords = backupObj ? normalizeRecords(backupObj.records) : null;
  const backupBranches = backupObj ? normalizeEnteredBranches(backupObj.enteredBranchNodes) : null;
  const backupEquipment = backupObj ? normalizeEquipmentState(backupObj.equipment) : null;

  let records: Record<string, BossRecord>;
  let shouldRepairRecords = false;
  if (
    primaryRecords !== null &&
    (Object.keys(primaryRecords).length > 0 ||
      !backupRecords ||
      Object.keys(backupRecords).length === 0)
  ) {
    records = primaryRecords;
  } else if (backupRecords !== null) {
    records = backupRecords;
    shouldRepairRecords = true;
  } else {
    records = {};
  }

  let baseBranches: number[];
  let shouldRepairBranches = false;
  if (
    primaryBranches !== null &&
    (primaryBranches.length > 0 || !backupBranches || backupBranches.length === 0)
  ) {
    baseBranches = primaryBranches;
  } else if (backupBranches !== null) {
    baseBranches = backupBranches;
    shouldRepairBranches = true;
  } else {
    baseBranches = [];
  }

  let equipment: PersistedEquipmentState;
  let shouldRepairEquipment = false;
  if (primaryEquipment !== null) {
    equipment = primaryEquipment;
  } else if (backupEquipment !== null) {
    equipment = backupEquipment;
    shouldRepairEquipment = true;
  } else {
    equipment = createStarterEquipmentState();
  }

  const enteredBranchNodes = inferBranchNodes(baseBranches, records);

  const hasAnyExistingData =
    primaryRecords !== null ||
    primaryBranches !== null ||
    primaryEquipment !== null ||
    backupObj !== null;

  if (shouldRepairRecords) {
    safeSetItem(storage, RECORDS_STORAGE_KEY, JSON.stringify(records));
  }
  if (shouldRepairBranches) {
    safeSetItem(storage, ENTERED_BRANCHES_STORAGE_KEY, JSON.stringify(enteredBranchNodes));
  }
  if (shouldRepairEquipment) {
    safeSetItem(storage, EQUIPMENT_STORAGE_KEY, JSON.stringify(equipment));
  }
  if (
    hasAnyExistingData &&
    (backupObj === null || backupRecords === null || backupBranches === null || backupEquipment === null)
  ) {
    const payload: SaveBackupPayload = {
      version: 1,
      updatedAt: Date.now(),
      records,
      enteredBranchNodes,
      equipment,
    };
    safeSetItem(storage, SAVE_BACKUP_STORAGE_KEY, JSON.stringify(payload));
  }

  return {
    records,
    enteredBranchNodes,
    equipment,
  };
}

export function saveNormalSaveData(storage: StorageLike | null, data: NormalSaveData): void {
  if (!storage) return;
  const records = cloneRecords(data.records);
  const enteredBranchNodes = Array.from(
    new Set(data.enteredBranchNodes.filter((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0))
  );
  const equipment = cloneEquipmentState(data.equipment);

  safeSetItem(storage, RECORDS_STORAGE_KEY, JSON.stringify(records));
  safeSetItem(storage, ENTERED_BRANCHES_STORAGE_KEY, JSON.stringify(enteredBranchNodes));
  safeSetItem(storage, EQUIPMENT_STORAGE_KEY, JSON.stringify(equipment));

  const payload: SaveBackupPayload = {
    version: 1,
    updatedAt: Date.now(),
    records,
    enteredBranchNodes,
    equipment,
  };
  safeSetItem(storage, SAVE_BACKUP_STORAGE_KEY, JSON.stringify(payload));
}
