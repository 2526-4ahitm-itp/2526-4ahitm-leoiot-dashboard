import { describe, expect, it } from 'vitest';
import { isKnownRoom, PHONE_MAX_STOPS, stopLimitReached } from '../src/ui/navigation';
import { strings } from '../src/ui/strings';

describe('stopLimitReached', () => {
  it('a phone tour has at most 5 stops', () => expect(PHONE_MAX_STOPS).toBe(5));

  it.each([0, 1, 4])('on a phone, %i added stops: another can be added', (n) => expect(stopLimitReached(n, true)).toBe(false));

  it.each([5, 6])('on a phone, %i added stops: no further one', (n) => expect(stopLimitReached(n, true)).toBe(true));

  it.each([0, 5, 12])('outside the phone layout, %i added stops: no limit', (n) => expect(stopLimitReached(n, false)).toBe(false));
});

describe('isKnownRoom', () => {
  const rooms = new Set(['105', '203', 'U74.1']);
  it.each(['105', ' 203 ', 'U74.1'])('%j can be saved', (v) => expect(isKnownRoom(v, rooms)).toBe(true));
  it.each(['', '201', 'u74.1', '10'])('%j cannot', (v) => expect(isKnownRoom(v, rooms)).toBe(false));
});

describe('navigation strings', () => {
  it('"Add stop" keeps its name, "+ Stop" is only its short text', () => {
    expect(strings.navigation.addStop).toBe('Add stop');
    expect(strings.navigation.addStopShort).toBe('+ Stop');
  });

  it('a stop\'s buttons name its room; remove shows X', () => {
    expect(strings.navigation.removeStop).toBe('X');
    expect(strings.navigation.removeStopNamed('203')).toBe('Remove 203');
    expect(strings.navigation.editStopNamed('203')).toBe('Edit 203');
  });

  it('while a stop is corrected, "Add stop" saves it', () => {
    expect(strings.navigation.saveStop).toBe('Save');
    expect(strings.navigation.saveStopShort).toBe('✓ Save');
  });

  it('the field says the limit, the hint what to do', () => {
    expect(strings.navigation.stopLimit(5)).toBe('Max. 5 stops');
    expect(strings.navigation.stopLimitHint).toBe('Tap Go to start.');
  });
});
