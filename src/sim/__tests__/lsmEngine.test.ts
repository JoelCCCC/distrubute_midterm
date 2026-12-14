import { describe, expect, it } from 'vitest';
import {
  compactSSTables,
  createInitialLsmState,
  deleteLsmRow,
  flushMemtable,
  traceLsmRead,
  writeLsmRow,
} from '../lsmEngine';

describe('lsmEngine storage simulator', () => {
  it('writes to CommitLog + sorted Memtable and auto-flushes to SSTable at capacity', () => {
    let s = createInitialLsmState(3);
    s = writeLsmRow(s, 'user_c', '30').state;
    s = writeLsmRow(s, 'user_a', '10').state;
    expect(s.commitLog).toHaveLength(2);
    expect(s.memtable.map((e) => e.key)).toEqual(['user_a', 'user_c']); // sorted!

    const res3 = writeLsmRow(s, 'user_b', '20');
    expect(res3.autoFlushed).toBe(true);
    expect(res3.state.memtable).toHaveLength(0);
    expect(res3.state.commitLog).toHaveLength(0);
    expect(res3.state.sstables).toHaveLength(1);
    expect(res3.state.sstables[0].entries.map((e) => e.key)).toEqual([
      'user_a',
      'user_b',
      'user_c',
    ]);
  });

  it('merges SSTables, deduplicates versions, and purges tombstones during compaction', () => {
    let s = createInitialLsmState(4);
    s = writeLsmRow(s, 'k1', 'v1').state;
    s = writeLsmRow(s, 'k2', 'old').state;
    s = flushMemtable(s).state;

    s = writeLsmRow(s, 'k1', 'v2').state;
    s = deleteLsmRow(s, 'k2').state; // tombstone!
    s = flushMemtable(s).state;

    expect(s.sstables).toHaveLength(2);
    const compacted = compactSSTables(s);
    expect(compacted.mergedTables).toBe(2);
    expect(compacted.reclaimedVersions).toBe(2); // old k1 + old k2
    expect(compacted.purgedTombstones).toBe(1); // k2 tombstone purged
    expect(compacted.state.sstables).toHaveLength(1);
    expect(compacted.state.sstables[0].entries).toHaveLength(1);
    expect(compacted.state.sstables[0].entries[0].key).toBe('k1');
    expect(compacted.state.sstables[0].entries[0].value).toBe('v2');
  });

  it('uses Bloom Filters to skip SSTables that definitely do not contain the key', () => {
    let s = createInitialLsmState(4);
    s = writeLsmRow(s, 'alpha', '1').state;
    s = flushMemtable(s).state;

    s = writeLsmRow(s, 'beta', '2').state;
    s = flushMemtable(s).state;

    const trace = traceLsmRead(s, 'alpha');
    expect(trace.result.status).toBe('found');
    expect(trace.result.entry?.value).toBe('1');
    expect(trace.diskReadsSavedByBloom).toBe(1); // Skipped beta's SSTable!
  });
});
