import { afterEach, describe, expect, it } from 'vitest';
import { parseAnnotatedCsv } from '../src/core/csv';
import { climateMeansQuery, roomsLatestQuery } from '../src/core/flux';
import { FINE_SPAN_MS, FULL_RELOAD_AFTER_MS, REFRESH_MS, parseClimateMeans, parseLatestRooms, startCaretakerSource, type CaretakerSource } from '../src/data/caretakerSource';
import { FakeTimers, flush } from './helpers';

const MIN = 60_000;
const HOUR = 60 * MIN;
const iso = (ms: number) => new Date(ms).toISOString();
const at = (text: string) => Date.parse(text);

/** Rows of `climateMeansQuery` as the database answers them. */
const climateCsv = (rows: [room: string, time: string, co2: number | null, temperature: number | null][]) =>
  [',result,table,_time,room,co2,temperature', ...rows.map(([room, time, co2, temperature]) => `,_result,0,${time},${room},${co2 ?? ''},${temperature ?? ''}`)].join('\n') + '\n';
/** Rows of `roomsLatestQuery`. */
const latestCsv = (rows: [room: string, time: string, source: string][]) =>
  [',result,table,_time,_value,_field,room,device,source', ...rows.map(([room, time, source]) => `,_result,0,${time},500,co2,${room},box,${source}`)].join('\n') + '\n';

/** A fake database: answers the three queries from what the test sets, records the query texts. */
class Server {
  fine = climateCsv([]);
  hourly = climateCsv([]);
  latest = latestCsv([]);
  /** Which kind of query fails: 'fine', 'hourly', 'latest', or none. */
  fail: 'fine' | 'hourly' | 'latest' | null = null;
  /** While set, answers wait for it. */
  hold: Promise<void> | null = null;
  calls: string[] = [];
  query = async (flux: string): Promise<string> => {
    this.calls.push(flux);
    const kind = flux === roomsLatestQuery() ? 'latest' : flux.includes('every: 10m') ? 'fine' : flux.includes('every: 1h') ? 'hourly' : null;
    if (kind === null) throw new Error('unexpected query');
    await null; // the answer is read a moment later, so that a test can set it right after starting
    if (this.hold) await this.hold;
    if (this.fail === kind) throw new Error('HTTP 500');
    return kind === 'fine' ? this.fine : kind === 'hourly' ? this.hourly : this.latest;
  };
  /** The queries of one kind, as texts. */
  of(kind: 'fine' | 'hourly' | 'latest'): string[] {
    return this.calls.filter((c) => (kind === 'latest' ? c === roomsLatestQuery() : c.includes(kind === 'fine' ? 'every: 10m' : 'every: 1h')));
  }
}

let started: CaretakerSource[] = [];
afterEach(() => {
  for (const s of started) s.stop();
  started = [];
});

function setup(start = '2026-12-14T12:07:30Z') {
  const server = new Server();
  const timers = new FakeTimers();
  let clock = at(start);
  let changes = 0;
  const source = startCaretakerSource({ query: server.query, timers, now: () => clock, onChange: () => void changes++ });
  started.push(source);
  return {
    server,
    timers,
    source,
    changes: () => changes,
    now: () => clock,
    /** Moves the clock and the timers and lets the answers arrive. */
    async tick(ms: number) {
      clock += ms;
      timers.advance(ms);
      await flush();
    },
    /** Moves only the clock (the laptop slept) and fires one tick. */
    async sleep(ms: number) {
      clock += ms;
      timers.advance(REFRESH_MS);
      await flush();
    },
  };
}

const startOf = (flux: string) => /start: (\S+),/.exec(flux)?.[1];
const stopOf = (flux: string) => /stop: (\S+)\)/.exec(flux)?.[1];

describe('the queries', () => {
  it('climateMeansQuery reads only physical devices, only CO₂ and temperature, one row per room and window', () => {
    const q = climateMeansQuery(at('2026-12-14T09:00:00Z'), at('2026-12-14T12:07:30Z'), '10m');
    expect(q).toContain('r.source == "sensor"');
    expect(q).toContain('range(start: 2026-12-14T09:00:00Z, stop: 2026-12-14T12:07:30Z)');
    expect(q).toContain('r._field == "co2" or r._field == "temperature"');
    expect(q).toContain('group(columns: ["room", "_field"])');
    expect(q).toContain('aggregateWindow(every: 10m, fn: mean, createEmpty: false)');
    expect(q).toContain('pivot(rowKey: ["room", "_time"], columnKey: ["_field"], valueColumn: "_value")');
    expect(climateMeansQuery(at('2026-12-14T09:00:00Z'), at('2026-12-14T12:00:00Z'), '1h')).toContain('every: 1h');
  });
  it('rejects what is not a time range or a window length', () => {
    expect(() => climateMeansQuery(NaN, 1, '10m')).toThrow();
    expect(() => climateMeansQuery(1, Infinity, '10m')).toThrow();
    expect(() => climateMeansQuery(5, 5, '10m')).toThrow();
    expect(() => climateMeansQuery(1, 2, '5m' as never)).toThrow();
    expect(() => climateMeansQuery(1, 2, '10m"; drop' as never)).toThrow();
  });
});

describe('parsing', () => {
  it('climate rows: per room, ascending, empty cells are unknown, unusable rows are dropped', () => {
    const rows = parseAnnotatedCsv(
      climateCsv([
        ['105', '2026-12-14T10:10:00Z', 450, 21.5],
        ['105', '2026-12-14T10:00:00Z', null, 21.4],
        ['105', '2026-12-14T10:20:00Z', null, null], // nothing in it
        ['E10', '2026-12-14T10:00:00Z', 500, null],
        ['a b', '2026-12-14T10:00:00Z', 500, 20], // not a room id
        ['106', 'nonsense', 500, 20],
      ]),
    );
    const parsed = parseClimateMeans(rows);
    expect([...parsed.keys()]).toEqual(['105', 'E10']);
    expect(parsed.get('105')).toEqual([
      { t: at('2026-12-14T10:00:00Z'), co2: null, temperature: 21.4 },
      { t: at('2026-12-14T10:10:00Z'), co2: 450, temperature: 21.5 },
    ]);
  });
  it('latest rows: measured with any sensor row, the newest time; simulated only without one; bad ids ignored', () => {
    const latest = parseLatestRooms(
      parseAnnotatedCsv(
        latestCsv([
          ['105', '2026-12-14T10:00:00Z', 'sensor'],
          ['105', '2026-12-14T11:00:00Z', 'sensor'],
          ['105', '2026-12-14T11:30:00Z', 'simulated'],
          ['106', '2026-12-14T11:30:00Z', 'simulated'],
          ['107', '2026-12-14T11:30:00Z', 'simulated'],
          ['107', '2026-12-14T11:31:00Z', 'simulated'],
          ['E10', '2026-12-10T08:00:00Z', 'sensor'],
          ['bad id', '2026-12-14T11:30:00Z', 'sensor'],
          ['108', '2026-12-14T11:30:00Z', 'other'],
        ]),
      ),
    );
    expect([...latest.measured]).toEqual([['105', at('2026-12-14T11:00:00Z')], ['E10', at('2026-12-10T08:00:00Z')]]);
    expect(latest.simulated).toBe(2);
  });
  it('a room is only as current as the older of its CO2 and its temperature (a failed CO2 sensor)', () => {
    const row = (time: string, field: string) => `,_result,0,${time},20,${field},118,box,sensor`;
    const csv = [',result,table,_time,_value,_field,room,device,source', row('2026-12-14T09:00:00Z', 'co2'), row('2026-12-14T11:00:00Z', 'temperature'), row('2026-12-14T11:00:00Z', 'humidity')].join('\n');
    expect([...parseLatestRooms(parseAnnotatedCsv(csv)).measured]).toEqual([['118', at('2026-12-14T09:00:00Z')]]);
  });
});

describe('the first load', () => {
  it('loads the three queries in parallel at once: 72 hours of 10-minute means, 7 days of hourly means, the latest values', async () => {
    const t = setup();
    expect(t.source.ready()).toBe(false);
    expect(t.server.calls).toHaveLength(3); // all asked before any answer
    await flush();
    const [fine] = t.server.of('fine');
    const [hourly] = t.server.of('hourly');
    expect(startOf(fine)).toBe('2026-12-11T12:00:00Z'); // 72 hours before 12:07:30, down to the full 10 minutes
    expect(stopOf(fine)).toBe('2026-12-14T12:07:30Z');
    expect(startOf(hourly)).toBe('2026-12-07T12:00:00Z');
    expect(stopOf(hourly)).toBe('2026-12-14T12:07:30Z');
    expect(t.server.of('latest')).toEqual([roomsLatestQuery()]);
  });
  it('every query for the readings names the sensor filter', async () => {
    const t = setup();
    await flush();
    await t.tick(REFRESH_MS);
    await t.tick(REFRESH_MS);
    for (const flux of [...t.server.of('fine'), ...t.server.of('hourly')]) expect(flux).toContain('r.source == "sensor"');
  });
  it('rooms with their series and the number of simulated rooms; the source is ready', async () => {
    const t = setup();
    t.server.fine = climateCsv([['105', '2026-12-14T12:00:00Z', 450, 21.5], ['105', '2026-12-14T12:07:30Z', 455, 21.4]]);
    t.server.hourly = climateCsv([['105', '2026-12-14T11:00:00Z', 440, 21.6]]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor'], ['106', '2026-12-14T12:07:00Z', 'simulated'], ['107', '2026-12-14T12:07:00Z', 'simulated']]);
    await flush();
    expect(t.source.ready()).toBe(true);
    expect(t.source.failed()).toBe(false);
    expect(t.source.lastLoadAt()).toBe(t.now());
    expect(t.source.simulatedRooms()).toBe(2);
    expect([...t.source.rooms().keys()]).toEqual(['105']);
    expect(t.source.rooms().get('105')).toEqual({
      fine: [{ t: at('2026-12-14T12:00:00Z'), co2: 450, temperature: 21.5 }, { t: at('2026-12-14T12:07:30Z'), co2: 455, temperature: 21.4 }],
      hourly: [{ t: at('2026-12-14T11:00:00Z'), co2: 440, temperature: 21.6 }],
      lastAt: at('2026-12-14T12:07:00Z'),
    });
    expect(t.changes()).toBe(1);
  });
  it('a measured room without fine points still appears, with its time (it is silent)', async () => {
    const t = setup();
    t.server.latest = latestCsv([['E10', '2026-12-10T08:00:00Z', 'sensor']]);
    await flush();
    expect(t.source.rooms().get('E10')).toEqual({ fine: [], hourly: [], lastAt: at('2026-12-10T08:00:00Z') });
  });
  it('rooms of the means that are not measured (no latest row) are not listed', async () => {
    const t = setup();
    t.server.fine = climateCsv([['105', '2026-12-14T12:00:00Z', 450, 21.5]]);
    await flush();
    expect(t.source.rooms().size).toBe(0);
  });
  it('a failed first load: not ready, failed, no time, no rooms, and the next round loads everything', async () => {
    const t = setup();
    t.server.fail = 'hourly';
    await flush();
    expect(t.source.ready()).toBe(false);
    expect(t.source.failed()).toBe(true);
    expect(t.source.lastLoadAt()).toBeNull();
    expect(t.changes()).toBe(1);
    t.server.fail = null;
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(false);
    expect(t.source.ready()).toBe(true);
    expect(startOf(t.server.of('fine')[1])).toBe('2026-12-11T12:10:00Z'); // 72 hours before 12:12:30
  });
});

describe('the five-minute round', () => {
  it('the round runs every five minutes and fetches only the last 30 minutes of the 10-minute means, aligned to the full 10 minutes', async () => {
    const t = setup();
    await flush();
    await t.tick(REFRESH_MS);
    expect(t.server.calls).toHaveLength(6);
    const fine = t.server.of('fine')[1];
    expect(startOf(fine)).toBe('2026-12-14T11:40:00Z'); // 11:42:30 down to the full 10 minutes
    expect(stopOf(fine)).toBe('2026-12-14T12:12:30Z');
    expect(startOf(t.server.of('hourly')[1])).toBe('2026-12-07T12:00:00Z'); // the hourly means are loaded again as a whole, from the full hour
    expect(t.server.of('latest')).toHaveLength(2);
    expect(t.changes()).toBe(2);
    expect(t.source.lastLoadAt()).toBe(t.now());
  });
  it('merge: the cut-short last window of the round before is replaced, the older points stay, new ones are appended', async () => {
    const t = setup();
    t.server.fine = climateCsv([
      ['105', '2026-12-14T11:50:00Z', 410, 21.0],
      ['105', '2026-12-14T12:00:00Z', 420, 21.1],
      ['105', '2026-12-14T12:07:30Z', 430, 21.2], // cut at the end of the query
    ]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor']]);
    await flush();
    t.server.fine = climateCsv([
      ['105', '2026-12-14T11:50:00Z', 411, 21.0],
      ['105', '2026-12-14T12:00:00Z', 421, 21.1],
      ['105', '2026-12-14T12:10:00Z', 435, 21.3],
      ['105', '2026-12-14T12:12:30Z', 440, 21.4], // the new cut-short window
    ]);
    await t.tick(REFRESH_MS);
    expect(t.source.rooms().get('105')!.fine).toEqual([
      { t: at('2026-12-14T11:50:00Z'), co2: 411, temperature: 21.0 }, // the answer replaced what was held from its start on
      { t: at('2026-12-14T12:00:00Z'), co2: 421, temperature: 21.1 },
      { t: at('2026-12-14T12:10:00Z'), co2: 435, temperature: 21.3 },
      { t: at('2026-12-14T12:12:30Z'), co2: 440, temperature: 21.4 },
    ]);
  });
  it('merge: points held from before the new start stay; points older than 72 hours go; a room without new points loses its held points of the last 30 minutes', async () => {
    const t = setup();
    t.server.fine = climateCsv([
      ['105', '2026-12-11T12:10:00Z', 400, 20.0], // 71 h 57 min before the first round
      ['105', '2026-12-14T11:00:00Z', 410, 21.0],
      ['105', '2026-12-14T12:00:00Z', 420, 21.1],
      ['E10', '2026-12-14T12:00:00Z', 500, 22.0],
    ]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor'], ['E10', '2026-12-14T12:07:00Z', 'sensor']]);
    await flush();
    t.server.fine = climateCsv([['105', '2026-12-14T12:10:00Z', 430, 21.2]]);
    await t.tick(REFRESH_MS); // 12:12:30: the first point is now 72 h 2 min old
    expect(t.source.rooms().get('105')!.fine.map((q) => iso(q.t))).toEqual([iso(at('2026-12-14T11:00:00Z')), iso(at('2026-12-14T12:10:00Z'))]); // 12:00 lies after the new start 11:40 and was not answered again
    expect(t.source.rooms().get('E10')!.fine).toEqual([]);
  });
  it('the hourly means and the latest values are replaced as a whole each round', async () => {
    const t = setup();
    t.server.hourly = climateCsv([['105', '2026-12-14T11:00:00Z', 440, 21.6]]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor'], ['106', '2026-12-14T12:07:00Z', 'simulated']]);
    await flush();
    t.server.hourly = climateCsv([['105', '2026-12-14T12:00:00Z', 450, 21.8]]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:12:00Z', 'sensor']]);
    await t.tick(REFRESH_MS);
    expect(t.source.rooms().get('105')).toMatchObject({ hourly: [{ t: at('2026-12-14T12:00:00Z'), co2: 450, temperature: 21.8 }], lastAt: at('2026-12-14T12:12:00Z') });
    expect(t.source.simulatedRooms()).toBe(0);
  });
});

describe('a failed round', () => {
  async function loaded() {
    const t = setup();
    t.server.fine = climateCsv([['105', '2026-12-14T12:00:00Z', 420, 21.1]]);
    t.server.hourly = climateCsv([['105', '2026-12-14T11:00:00Z', 440, 21.6]]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor']]);
    await flush();
    return t;
  }
  it('keeps the previous data, says failed, keeps the time of the last success, and calls onChange', async () => {
    const t = await loaded();
    const before = t.source.rooms();
    const firstLoad = t.source.lastLoadAt();
    t.server.fail = 'latest';
    t.server.fine = climateCsv([['105', '2026-12-14T12:10:00Z', 999, 30]]);
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(true);
    expect(t.source.ready()).toBe(true);
    expect(t.source.rooms()).toBe(before);
    expect(t.source.rooms().get('105')!.fine).toHaveLength(1); // the answers that did arrive in this round are not merged: all or nothing
    expect(t.source.lastLoadAt()).toBe(firstLoad);
    expect(t.changes()).toBe(2);
  });
  it('a failing fine query alone also fails the round', async () => {
    const t = await loaded();
    t.server.fail = 'fine';
    t.server.latest = latestCsv([['105', '2026-12-14T12:12:00Z', 'sensor']]);
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(true);
    expect(t.source.rooms().get('105')!.lastAt).toBe(at('2026-12-14T12:07:00Z'));
  });
  it('the next success clears it', async () => {
    const t = await loaded();
    t.server.fail = 'hourly';
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(true);
    t.server.fail = null;
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(false);
    expect(t.source.lastLoadAt()).toBe(t.now());
  });
  it('garbled answers (an error table) fail the round as well', async () => {
    const t = await loaded();
    t.server.latest = 'error,reference\nfailed to read\n';
    await t.tick(REFRESH_MS);
    expect(t.source.failed()).toBe(true);
  });
});

describe('the full reload', () => {
  async function loaded() {
    const t = setup();
    t.server.fine = climateCsv([['105', '2026-12-14T12:00:00Z', 420, 21.1]]);
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor']]);
    await flush();
    return t;
  }
  it('after rounds that failed for more than 25 minutes the whole 72 hours are loaded again and replace what was held', async () => {
    const t = await loaded(); // last success 12:07:30
    t.server.fail = 'fine';
    for (let i = 0; i < 5; i++) await t.tick(REFRESH_MS); // 12:12:30 … 12:32:30 all fail
    t.server.fail = null;
    t.server.fine = climateCsv([['105', '2026-12-14T12:40:00Z', 430, 21.2]]);
    await t.tick(REFRESH_MS); // 12:37:30: 30 minutes after the last success
    const last = t.server.of('fine').at(-1)!;
    expect(startOf(last)).toBe('2026-12-11T12:30:00Z');
    expect(t.source.rooms().get('105')!.fine).toEqual([{ t: at('2026-12-14T12:40:00Z'), co2: 430, temperature: 21.2 }]); // the held point of 12:00 is gone
  });
  it('exactly 25 minutes after the last success it is still the short round, one tick later the full one', async () => {
    const t = await loaded();
    t.server.fail = 'fine';
    for (let i = 0; i < 4; i++) await t.tick(REFRESH_MS); // 12:12:30 … 12:27:30 fail
    t.server.fail = null;
    await t.tick(REFRESH_MS); // 12:32:30: 25 minutes
    expect(FULL_RELOAD_AFTER_MS).toBe(25 * MIN);
    expect(startOf(t.server.of('fine').at(-1)!)).toBe('2026-12-14T12:00:00Z');
    t.server.fail = 'fine';
    await t.tick(REFRESH_MS);
    for (let i = 0; i < 4; i++) await t.tick(REFRESH_MS); // 12:42:30 … 12:57:30 fail too
    t.server.fail = null;
    await t.tick(REFRESH_MS); // 13:02:30: 30 minutes after the success at 12:32:30
    expect(startOf(t.server.of('fine').at(-1)!)).toBe('2026-12-11T13:00:00Z');
  });
  it('a laptop that slept for hours loads everything again with its first tick', async () => {
    const t = await loaded();
    t.server.fine = climateCsv([]);
    await t.sleep(5 * HOUR);
    expect(startOf(t.server.of('fine').at(-1)!)).toBe('2026-12-11T17:00:00Z'); // 72 h before 17:07:30
    expect(t.source.rooms().get('105')!.fine).toEqual([]); // nothing answered, nothing held: the held points were 5 hours old and are replaced
  });
});

describe('rounds never overlap, and stop', () => {
  it('a slow round makes the ticks wait: no new queries until it is done', async () => {
    const t = setup();
    let release!: () => void;
    t.server.hold = new Promise<void>((resolve) => (release = resolve));
    await flush();
    await t.tick(REFRESH_MS);
    await t.tick(REFRESH_MS);
    expect(t.server.calls).toHaveLength(3); // the first round is still waiting
    t.server.hold = null;
    release();
    await flush();
    expect(t.source.ready()).toBe(true);
    await t.tick(REFRESH_MS);
    expect(t.server.calls).toHaveLength(6);
  });
  it('after stop() the timer is gone, nothing is asked and nothing changes', async () => {
    const t = setup();
    await flush();
    const changes = t.changes();
    t.source.stop();
    expect(t.timers.pending).toBe(0);
    await t.tick(HOUR);
    expect(t.server.calls).toHaveLength(3);
    expect(t.changes()).toBe(changes);
  });
  it('an answer that arrives after stop() is thrown away', async () => {
    const t = setup();
    let release!: () => void;
    t.server.hold = new Promise<void>((resolve) => (release = resolve));
    t.server.latest = latestCsv([['105', '2026-12-14T12:07:00Z', 'sensor']]);
    await flush();
    t.source.stop();
    release();
    await flush();
    expect(t.source.ready()).toBe(false);
    expect(t.source.rooms().size).toBe(0);
    expect(t.changes()).toBe(0);
  });
  it('the rounds repeat every five minutes and no oftener', async () => {
    const t = setup();
    await flush();
    await t.tick(4 * MIN);
    expect(t.server.calls).toHaveLength(3);
    await t.tick(MIN);
    expect(t.server.calls).toHaveLength(6);
    expect(REFRESH_MS).toBe(5 * MIN);
    expect(FINE_SPAN_MS).toBe(72 * HOUR);
  });
});
