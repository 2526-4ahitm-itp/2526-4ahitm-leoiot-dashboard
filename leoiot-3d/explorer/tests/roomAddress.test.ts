import { describe, expect, it } from 'vitest';
import { addressAction, MAX_STOPS, navigateFromAddress, resolveRoom, roomFromAddress, routeAddress, startAddress } from '../src/core/roomAddress';

describe('roomFromAddress', () => {
  it.each([
    ['?room=153', '153'],
    ['?room=U74.1', 'U74.1'],
    ['?room=1Aula&x=1', '1Aula'],
    ['?room=X99', 'X99'],
  ])('%s → %s', (search, room) => expect(roomFromAddress(search)).toBe(room));

  it.each(['', '?room=', '?other=105'])('%s names no room', (search) => expect(roomFromAddress(search)).toBeNull());

  it('a very long value is cut to 32 characters', () => {
    expect(roomFromAddress(`?room=${'A'.repeat(100)}`)).toHaveLength(32);
  });
});

describe('resolveRoom', () => {
  // The rooms of a small model: floor 1 has 153 and 1Aula, the basement U74 and U74.1.
  const model: Record<string, string[]> = { '1': ['153', '1Aula'], U: ['U74', 'U74.1'], E: [], '2': [], T: [] };
  const hasRoom = (floor: string, room: string) => model[floor]?.includes(room) ?? false;

  it('a room of the model: its floor', () => {
    expect(resolveRoom('153', hasRoom)).toEqual({ found: true, floor: '1' });
    expect(resolveRoom('1Aula', hasRoom)).toEqual({ found: true, floor: '1' });
  });

  it('a room id with a dot is that room, not the one without it', () => {
    expect(resolveRoom('U74.1', hasRoom)).toEqual({ found: true, floor: 'U' });
  });

  it.each(['X99', '154', 'E10', '153"><b>', 'U74.2'])('%s is not found', (room) => {
    expect(resolveRoom(room, hasRoom)).toEqual({ found: false });
  });
});

describe('navigateFromAddress', () => {
  it.each([
    ['?navigate=203', ['203']],
    ['?navigate=U74.1', ['U74.1']],
    ['?navigate=X99', ['X99']],
    ['?navigate=105,203,E26', ['105', '203', 'E26']],
    ['?navigate=105%2C203', ['105', '203']],
    ['?navigate=105,,203,', ['105', '203']],
    ['?navigate= 105 , 203', ['105', '203']],
  ])('%s → %j', (search, stops) => expect(navigateFromAddress(search)).toEqual(stops));

  it.each(['', '?navigate=', '?navigate=,,', '?room=105'])('%s names no navigation', (search) =>
    expect(navigateFromAddress(search)).toBeNull(),
  );

  it('a very long value is cut to 32 characters', () => {
    expect(navigateFromAddress(`?navigate=${'A'.repeat(100)}`)).toEqual(['A'.repeat(32)]);
  });

  it(`at most ${MAX_STOPS} stops`, () => {
    const stops = Array.from({ length: 15 }, (_, i) => String(100 + i));
    expect(navigateFromAddress(`?navigate=${stops.join(',')}`)).toEqual(stops.slice(0, MAX_STOPS));
  });
});

describe('addressAction', () => {
  it('navigate starts a route', () => expect(addressAction('?navigate=203')).toEqual({ kind: 'navigate', stops: ['203'] }));
  it('navigate with several stops', () =>
    expect(addressAction('?navigate=105,203')).toEqual({ kind: 'navigate', stops: ['105', '203'] }));
  it('room opens the room', () => expect(addressAction('?room=105')).toEqual({ kind: 'open', room: '105' }));
  it('navigate wins over room', () => {
    expect(addressAction('?room=105&navigate=203')).toEqual({ kind: 'navigate', stops: ['203'] });
    expect(addressAction('?navigate=203&room=105')).toEqual({ kind: 'navigate', stops: ['203'] });
  });
  it('an empty navigate falls back to room', () => expect(addressAction('?navigate=&room=105')).toEqual({ kind: 'open', room: '105' }));
  it('nothing', () => expect(addressAction('')).toBeNull());
});

describe('routeAddress', () => {
  const at = (href: string) => new URL(href);

  it('a route: navigate with its stops, commas as they are', () => {
    expect(routeAddress(at('https://vm23.example/3d/'), ['105', '203', 'E26']).href).toBe(
      'https://vm23.example/3d/?navigate=105,203,E26',
    );
  });

  it('a single stop is the form the MCP links use', () => {
    expect(routeAddress(at('https://vm23.example/3d/'), ['203']).href).toBe('https://vm23.example/3d/?navigate=203');
  });

  it('a route replaces room and an older navigate, keeps the rest', () => {
    expect(routeAddress(at('https://vm23.example/3d/?room=105&x=1&navigate=E26'), ['203', 'U74.1']).href).toBe(
      'https://vm23.example/3d/?x=1&navigate=203,U74.1',
    );
  });

  it('no route: navigate removed, the rest kept', () => {
    expect(routeAddress(at('https://vm23.example/3d/?navigate=105,203'), null).href).toBe('https://vm23.example/3d/');
    expect(routeAddress(at('https://vm23.example/3d/?x=1&navigate=105'), []).href).toBe('https://vm23.example/3d/?x=1');
  });

  it('round trip: the built address starts the same route', () => {
    const stops = ['105', '203', 'U74.1'];
    expect(addressAction(routeAddress(at('http://localhost:5173/3d/?room=1Aula'), stops).search)).toEqual({ kind: 'navigate', stops });
  });
});

describe('startAddress', () => {
  it('where the explorer was opened, without query or fragment', () => {
    expect(startAddress(new URL('https://vm23.example/3d/?navigate=105#x')).href).toBe('https://vm23.example/3d/');
  });
});
