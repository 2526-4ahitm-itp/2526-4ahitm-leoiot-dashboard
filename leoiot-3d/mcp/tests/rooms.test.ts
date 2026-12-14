import { describe, expect, it } from 'vitest';
import { RoomStore } from 'leoiot-3d-explorer/src/core/store';
import { findRoom, roomClimate, roomsClimate, routeSteps, searchRooms, type Context } from '../src/rooms';

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const MIN = 60_000;
const BASE = 'https://example.test';

function context(readings: { room: string; co2?: number; temperature?: number; age?: number }[]): Context {
  const store = new RoomStore();
  for (const { room, co2, temperature, age = 0 } of readings) {
    store.apply(`leoiot/room-climate/${room}`, JSON.stringify({ room, ts: NOW - age, co2, temperature }));
  }
  return { store, publicBase: BASE, now: () => NOW };
}

describe('the explorer modules', () => {
  it('import under Node, without a browser', async () => {
    const modules = await Promise.all([
      import('leoiot-3d-explorer/src/core/store'),
      import('leoiot-3d-explorer/src/core/status'),
      import('leoiot-3d-explorer/src/core/age'),
      import('leoiot-3d-explorer/src/core/roomSearch'),
      import('leoiot-3d-explorer/src/nav/route'),
      import('leoiot-3d-explorer/src/nav/markers'),
      import('leoiot-3d-explorer/src/ui/strings'),
    ]);
    expect(modules.every((m) => Object.keys(m).length > 0)).toBe(true);
  });
});

describe('findRoom', () => {
  it('a room of the model, case and spaces ignored', () => {
    expect(findRoom('105')).toBe('105');
    expect(findRoom(' u74.1 ')).toBe('U74.1');
    expect(findRoom('1aula')).toBe('1Aula');
  });
  it('a room the model does not have', () => {
    expect(findRoom('X99')).toBeNull();
    expect(findRoom('U74.')).toBeNull();
  });
});

describe('searchRooms', () => {
  const ctx = context([]);
  it('rooms containing the text, prefix matches first, with floor and link', () => {
    const rooms = searchRooms(ctx, '15');
    expect(rooms.map((r) => r.room)).toEqual(['151', '152', '153', '154', '215', 'T15']);
    expect(rooms[0]).toEqual({ room: '151', floor: 'Floor 1', link: `${BASE}/3d/?room=151` });
  });
  it('at most 20', () => expect(searchRooms(ctx, '1').length).toBe(20));
  it('nothing found', () => expect(searchRooms(ctx, 'X99')).toEqual([]));
});

describe('roomClimate', () => {
  it.each([
    [599, 'good'],
    [600, 'elevated'],
    [1200, 'elevated'],
    [1201, 'high'],
  ])('%i ppm is %s, as the explorer shows it', (co2, status) => {
    expect(roomClimate(context([{ room: '105', co2 }]), '105').co2).toEqual({ ppm: co2, status });
  });

  it('current values with time, outdated flag and link', () => {
    const c = roomClimate(context([{ room: '105', co2: 850, temperature: 22.4, age: 2 * MIN }]), '105');
    expect(c).toEqual({
      room: '105',
      floor: 'Floor 1',
      link: `${BASE}/3d/?room=105`,
      hasData: true,
      co2: { ppm: 850, status: 'elevated' },
      temperature: { celsius: 22.4 },
      measuredAt: new Date(NOW - 2 * MIN).toISOString(),
      measuredAtSchoolTime: '12:58:00',
      outdated: false,
    });
  });

  it('outdated after exactly more than 5 minutes', () => {
    expect(roomClimate(context([{ room: '154', co2: 700, age: 5 * MIN }]), '154').outdated).toBe(false);
    expect(roomClimate(context([{ room: '154', co2: 700, age: 5 * MIN + 1 }]), '154').outdated).toBe(true);
  });

  it('a room without data', () => {
    expect(roomClimate(context([]), '106')).toEqual({ room: '106', floor: 'Floor 1', link: `${BASE}/3d/?room=106`, hasData: false });
  });

  it('only one value', () => {
    const c = roomClimate(context([{ room: '107', temperature: 21 }]), '107');
    expect(c.co2).toBeUndefined();
    expect(c.temperature).toEqual({ celsius: 21 });
  });
});

describe('roomsClimate', () => {
  const ctx = context([
    { room: '105', co2: 850, temperature: 22.4 },
    { room: '119', co2: 1201, temperature: 27.5 },
    { room: '109', co2: 1200, temperature: 25 },
    { room: '121', co2: 2600, temperature: 23 },
    { room: '103', co2: 399, temperature: 18 },
    { room: '107', temperature: 21 },
    { room: '154', co2: 3000, temperature: 10, age: 10 * MIN },
  ]);
  const rooms = (q: Parameters<typeof roomsClimate>[1]) => roomsClimate(ctx, q).map((c) => c.room);

  it('CO₂ highest first by default, without outdated rooms or rooms without CO₂', () => {
    expect(rooms({})).toEqual(['121', '119', '109', '105', '103']);
  });
  it('above 1200 ppm: exactly the rooms over it', () => expect(rooms({ above: 1200 })).toEqual(['121', '119']));
  it('below a value', () => expect(rooms({ below: 850 })).toEqual(['103']));
  it('between two values', () => expect(rooms({ above: 500, below: 1201 })).toEqual(['109', '105']));
  it('coolest first', () => expect(rooms({ measure: 'temperature', order: 'lowest' })[0]).toBe('103'));
  it('temperature includes rooms without CO₂', () => expect(rooms({ measure: 'temperature' })).toContain('107'));
  it('outdated values only when asked for, marked', () => {
    const all = roomsClimate(ctx, { includeOutdated: true });
    expect(all[0]).toMatchObject({ room: '154', outdated: true });
  });
});

describe('routeSteps', () => {
  const ctx = context([]);

  it('a route across three floors, floor by floor — floor 1 is only a single shared stairs point crossed straight through, so both stairs instructions name floor 2, the floor actually reached', () => {
    const route = routeSteps(ctx, '203')!;
    expect(route.floors).toEqual(['Ground floor', 'Floor 1', 'Floor 2']);
    expect(route.steps[0]).toEqual({ text: 'Start at the entrance', floor: 'Ground floor' });
    expect(route.steps.at(-1)).toEqual({ text: 'Arrive at 203', floor: 'Floor 2' });
    const texts = route.steps.map((s) => s.text);
    const first = texts.indexOf('Stairs up to Floor 2');
    expect(first).toBeGreaterThan(0);
    expect(texts.indexOf('Stairs up to Floor 2', first + 1)).toBeGreaterThan(first);
    // Steps keep walking order: their floors never go back
    const order = route.steps.map((s) => route.floors.indexOf(s.floor));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(route.link).toBe(`${BASE}/3d/?navigate=203`);
  });

  it('down to the basement', () => {
    expect(routeSteps(ctx, 'U85')!.steps.map((s) => s.text)).toContain('Stairs down to Basement');
  });

  it('every room of the model has a route', () => {
    for (const r of searchRooms(ctx, '')) expect(routeSteps(ctx, r.room)).not.toBeNull();
  });

  it('a room without a route', () => expect(routeSteps(ctx, 'X99')).toBeNull());
});
