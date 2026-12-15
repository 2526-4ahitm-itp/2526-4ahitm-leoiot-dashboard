import { describe, expect, it } from 'vitest';
import { PHONE_MAX_STOPS, stopLimitReached } from '../src/ui/navigation';
import { strings } from '../src/ui/strings';

describe('stopLimitReached', () => {
  it('a phone tour has at most 5 stops', () => expect(PHONE_MAX_STOPS).toBe(5));

  it.each([0, 1, 4])('on a phone, %i added stops: another can be added', (n) => expect(stopLimitReached(n, true)).toBe(false));

  it.each([5, 6])('on a phone, %i added stops: no further one', (n) => expect(stopLimitReached(n, true)).toBe(true));

  it.each([0, 5, 12])('outside the phone layout, %i added stops: no limit', (n) => expect(stopLimitReached(n, false)).toBe(false));
});

describe('navigation strings', () => {
  it('"Add stop" keeps its name, "+ Stop" is only its short text', () => {
    expect(strings.navigation.addStop).toBe('Add stop');
    expect(strings.navigation.addStopShort).toBe('+ Stop');
  });

  it('a chip\'s remove button names its room', () => expect(strings.navigation.removeStopNamed('203')).toBe('Remove 203'));

  it('the field says the limit, the hint what to do', () => {
    expect(strings.navigation.stopLimit(5)).toBe('Max. 5 stops');
    expect(strings.navigation.stopLimitHint).toBe('Tap Go to start.');
  });
});
