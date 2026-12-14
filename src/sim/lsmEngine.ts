export interface LsmEntry {
  key: string;
  value: string | null;
  timestamp: number;
  tombstone: boolean;
}

export interface SSTable {
  id: string;
  createdAt: number;
  entries: LsmEntry[];
  bloomKeys: string[];
}

export interface LsmState {
  commitLog: LsmEntry[];
  memtable: LsmEntry[];
  memtableCapacity: number;
  sstables: SSTable[];
  clock: number;
  nextSstableId: number;
  stats: {
    writes: number;
    flushes: number;
    compactions: number;
  };
}

export interface LsmWriteResult {
  state: LsmState;
  entry: LsmEntry;
  autoFlushed: boolean;
  flushedTableId: string | null;
}

export interface LsmCompactionResult {
  state: LsmState;
  mergedTables: number;
  reclaimedVersions: number;
  purgedTombstones: number;
}

export interface LsmReadStep {
  location: 'memtable' | 'sstable';
  targetId: string;
  bloomFilterHit: boolean;
  diskScanned: boolean;
  foundEntry: LsmEntry | null;
  note: string;
}

export interface LsmReadTrace {
  key: string;
  steps: LsmReadStep[];
  result: {
    status: 'found' | 'deleted' | 'not_found';
    entry: LsmEntry | null;
  };
  diskReadsSavedByBloom: number;
}

export function createInitialLsmState(memtableCapacity = 4): LsmState {
  return {
    commitLog: [],
    memtable: [],
    memtableCapacity,
    sstables: [],
    clock: 0,
    nextSstableId: 1,
    stats: {
      writes: 0,
      flushes: 0,
      compactions: 0,
    },
  };
}

function upsertSortedMemtable(memtable: LsmEntry[], entry: LsmEntry): LsmEntry[] {
  const filtered = memtable.filter((e) => e.key !== entry.key);
  return [...filtered, entry].sort((a, b) => a.key.localeCompare(b.key));
}

export function flushMemtable(state: LsmState): { state: LsmState; flushedTableId: string | null } {
  if (state.memtable.length === 0) {
    return { state, flushedTableId: null };
  }

  const tableId = `SSTable-${state.nextSstableId}`;
  const newTable: SSTable = {
    id: tableId,
    createdAt: state.clock,
    entries: [...state.memtable],
    bloomKeys: state.memtable.map((e) => e.key),
  };

  return {
    flushedTableId: tableId,
    state: {
      ...state,
      commitLog: [], // Flushed segment is recycled
      memtable: [],
      sstables: [newTable, ...state.sstables], // Newest SSTable first
      nextSstableId: state.nextSstableId + 1,
      stats: {
        ...state.stats,
        flushes: state.stats.flushes + 1,
      },
    },
  };
}

export function writeLsmRow(
  state: LsmState,
  key: string,
  value: string,
  tombstone = false
): LsmWriteResult {
  const cleanKey = key.trim() || 'k1';
  const nextClock = state.clock + 1;
  const entry: LsmEntry = {
    key: cleanKey,
    value: tombstone ? null : value,
    timestamp: nextClock,
    tombstone,
  };

  const nextMemtable = upsertSortedMemtable(state.memtable, entry);
  let nextState: LsmState = {
    ...state,
    clock: nextClock,
    commitLog: [...state.commitLog, entry],
    memtable: nextMemtable,
    stats: {
      ...state.stats,
      writes: state.stats.writes + 1,
    },
  };

  let autoFlushed = false;
  let flushedTableId: string | null = null;
  if (nextState.memtable.length >= nextState.memtableCapacity) {
    const flushed = flushMemtable(nextState);
    nextState = flushed.state;
    flushedTableId = flushed.flushedTableId;
    autoFlushed = true;
  }

  return {
    state: nextState,
    entry,
    autoFlushed,
    flushedTableId,
  };
}

export function deleteLsmRow(state: LsmState, key: string): LsmWriteResult {
  return writeLsmRow(state, key, '', true);
}

/**
 * Merges all SSTables into a single clean SSTable: keeps newest timestamp per key and purges tombstones.
 */
export function compactSSTables(state: LsmState): LsmCompactionResult {
  if (state.sstables.length === 0) {
    return { state, mergedTables: 0, reclaimedVersions: 0, purgedTombstones: 0 };
  }

  const latestByKey = new Map<string, LsmEntry>();
  let totalRawEntries = 0;

  for (const table of state.sstables) {
    for (const entry of table.entries) {
      totalRawEntries++;
      const existing = latestByKey.get(entry.key);
      if (!existing || entry.timestamp > existing.timestamp) {
        latestByKey.set(entry.key, entry);
      }
    }
  }

  let purgedTombstones = 0;
  const surviving: LsmEntry[] = [];
  for (const entry of latestByKey.values()) {
    if (entry.tombstone) {
      purgedTombstones++;
    } else {
      surviving.push(entry);
    }
  }

  surviving.sort((a, b) => a.key.localeCompare(b.key));
  const reclaimedVersions = totalRawEntries - latestByKey.size;

  const compactedId = `SSTable-${state.nextSstableId} (Compacted)`;
  const compactedTables: SSTable[] =
    surviving.length > 0
      ? [
          {
            id: compactedId,
            createdAt: state.clock,
            entries: surviving,
            bloomKeys: surviving.map((e) => e.key),
          },
        ]
      : [];

  return {
    mergedTables: state.sstables.length,
    reclaimedVersions,
    purgedTombstones,
    state: {
      ...state,
      sstables: compactedTables,
      nextSstableId: state.nextSstableId + 1,
      stats: {
        ...state.stats,
        compactions: state.stats.compactions + 1,
      },
    },
  };
}

/**
 * Traces Cassandra's Read Path: Memtable -> Bloom Filter per SSTable -> SSTable scan -> LWW merge.
 */
export function traceLsmRead(state: LsmState, key: string): LsmReadTrace {
  const cleanKey = key.trim();
  const steps: LsmReadStep[] = [];
  let bestEntry: LsmEntry | null = null;
  let diskReadsSavedByBloom = 0;

  // Step 1: Check RAM Memtable first
  const memHit = state.memtable.find((e) => e.key === cleanKey) ?? null;
  if (memHit) {
    bestEntry = memHit;
    steps.push({
      location: 'memtable',
      targetId: 'Memtable (RAM)',
      bloomFilterHit: true,
      diskScanned: false,
      foundEntry: memHit,
      note: memHit.tombstone
        ? `Found Tombstone in RAM Memtable (ts=${memHit.timestamp})`
        : `Hit in RAM Memtable: "${memHit.value}" (ts=${memHit.timestamp})`,
    });
  } else {
    steps.push({
      location: 'memtable',
      targetId: 'Memtable (RAM)',
      bloomFilterHit: false,
      diskScanned: false,
      foundEntry: null,
      note: `Miss in RAM Memtable — checking disk SSTables`,
    });
  }

  // Step 2: Check each SSTable using its Bloom Filter first
  for (const table of state.sstables) {
    const bloomSaysYes = table.bloomKeys.includes(cleanKey);
    if (!bloomSaysYes) {
      diskReadsSavedByBloom++;
      steps.push({
        location: 'sstable',
        targetId: table.id,
        bloomFilterHit: false,
        diskScanned: false,
        foundEntry: null,
        note: `Bloom Filter says "Definitely NOT here" — skipped disk I/O!`,
      });
      continue;
    }

    const found = table.entries.find((e) => e.key === cleanKey) ?? null;
    if (found && (!bestEntry || found.timestamp > bestEntry.timestamp)) {
      bestEntry = found;
    }
    steps.push({
      location: 'sstable',
      targetId: table.id,
      bloomFilterHit: true,
      diskScanned: true,
      foundEntry: found,
      note: found
        ? found.tombstone
          ? `Bloom Filter positive -> Scanned ${table.id}: found Tombstone (ts=${found.timestamp})`
          : `Bloom Filter positive -> Scanned ${table.id}: found "${found.value}" (ts=${found.timestamp})`
        : `Bloom Filter false positive -> Scanned ${table.id}: not found`,
    });
  }

  const status: 'found' | 'deleted' | 'not_found' = !bestEntry
    ? 'not_found'
    : bestEntry.tombstone
      ? 'deleted'
      : 'found';

  return {
    key: cleanKey,
    steps,
    result: { status, entry: bestEntry },
    diskReadsSavedByBloom,
  };
}
