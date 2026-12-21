// @vitest-environment happy-dom
// The caretaker page (platform-caretaker-view): the page against a fake source and judgement for the
// wording, and against the real source with a fake query for one pass through everything.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startCaretakerApp } from '../src/caretakerApp';
import type { Judgement } from '../src/core/caretaker';
import type { CaretakerSource, CaretakerSourceOptions } from '../src/data/caretakerSource';
import { MemoryStorage } from './harness';
import { FakeTimers, flush } from './helpers';

/** 21:45 in Vienna on Monday 21 December 2026 (winter time, UTC+1). */
const BASE = Date.parse('2026-12-21T20:45:00Z');
/** Vienna wall-clock time of a December 2026 day (winter time) as ms. */
const vienna = (day: number, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return Date.UTC(2026, 11, day, h - 1, m);
};

const root = resolve(__dirname, '..');
function loadCaretakerPage(): void {
  const html = readFileSync(resolve(root, 'caretaker/index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
  document.documentElement.lang = 'de';
  delete document.documentElement.dataset.theme;
}

const judgement = (o: Partial<Judgement> = {}): Judgement => ({
  windows: [], temperatures: [], warmEmpty: [], silent: [], checked: 107, simulated: 0, latestAt: BASE - 60_000, summerNote: false, ...o,
});

class FakeSource implements CaretakerSource {
  map = new Map();
  simulated = 0;
  isReady = true;
  isFailed = false;
  last: number | null = BASE;
  stopped = false;
  onChange: () => void = () => {};
  rooms = () => this.map;
  simulatedRooms = () => this.simulated;
  ready = () => this.isReady;
  failed = () => this.isFailed;
  lastLoadAt = () => this.last;
  stop = () => void (this.stopped = true);
}

const running: { dispose(): void }[] = [];
afterEach(() => {
  for (const a of running.splice(0)) a.dispose();
});

function start(o: { judgement?: Judgement; source?: Partial<FakeSource>; storage?: MemoryStorage | null; prefersDark?: boolean } = {}) {
  loadCaretakerPage();
  const timers = new FakeTimers();
  const source = Object.assign(new FakeSource(), o.source);
  const state = { judgement: o.judgement ?? judgement(), judged: 0, prefersDark: o.prefersDark ?? false };
  let schemeListener: (() => void) | null = null;
  const storage = o.storage === undefined ? new MemoryStorage() : o.storage;
  const app = startCaretakerApp({
    doc: document,
    storage: storage as unknown as Storage | null,
    prefersDark: () => state.prefersDark,
    query: async () => '',
    now: () => BASE + timers.now,
    timers,
    onSchemeChange: (l) => void (schemeListener = l),
    startSource: (opts: CaretakerSourceOptions) => {
      source.onChange = opts.onChange;
      return source;
    },
    judge: () => {
      state.judged++;
      return state.judgement;
    },
  });
  running.push(app);
  /** A load round is over (the source calls back). */
  const round = () => source.onChange();
  return { app, timers, source, state, storage, round, changeScheme: (dark: boolean) => { state.prefersDark = dark; schemeListener?.(); } };
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const summary = () => text($('ctSummary'));
const sections = () => [...document.querySelectorAll<HTMLElement>('.ct-group')];
const headings = () => sections().map((s) => text(s.querySelector('h2')));
const rows = (group: string) => [...document.querySelectorAll<HTMLElement>(`.ct-group[data-group="${group}"] li`)];
const link = (group: string, room: string) => rows(group).find((li) => text(li.querySelector('.ct-id')) === room)!.querySelector('a')!;

const everything = judgement({
  windows: [{ room: 'E10', since: vienna(21, '21:10'), before: 22.9, current: 21.4, lastAt: BASE - 60_000, stale: false }, { room: '105', since: vienna(21, '21:10'), before: 22.9, current: 21.4, lastAt: vienna(21, '23:00') - 86_400_000, stale: true }],
  temperatures: [{ room: '106', kind: 'cold', temperature: 17.8 }, { room: '2B', kind: 'warm', temperature: 25.6 }],
  warmEmpty: [{ room: '1Aula', since: vienna(18, '18:50'), sinceIsOpenEnded: false, lowest: 22.6 }, { room: '107', since: vienna(1, '00:00'), sinceIsOpenEnded: true, lowest: 21.2 }],
  silent: [{ room: '118', lastAt: vienna(21, '18:45') }, { room: 'T3', lastAt: vienna(18, '18:45') }],
});

describe('the groups', () => {
  it('shows all four groups in order with counts, the summary and the freshness', () => {
    start({ judgement: everything });
    expect(headings()).toEqual(['Fenster vermutlich offen · 2', 'Zu kalt oder zu warm · 2', 'Warm, obwohl leer · 2', 'Keine Aussage möglich · 2']);
    expect(summary()).toBe('8 Hinweise · 107 Räume geprüft');
    expect(text($('ctFresh'))).toBe('Messwerte bis 21:44');
    expect(text($('ctTitle'))).toBe('Hausdienst');
    expect(document.title).toBe('Hausdienst · LeoIoT Raumklima');
    expect(text(sections()[0].querySelector('.ct-hint'))).toBe('Geschätzt aus CO₂ und Temperatur. Das geht nur, wenn der Raum leer und es draußen deutlich kälter ist.');
    expect(text(sections()[2].querySelector('.ct-hint'))).toBe('Bitte die Heizzeiten prüfen. Auch Sonne oder Nachbarräume können der Grund sein.');
    expect(text(sections()[3].querySelector('.ct-hint'))).toBe('Die Sensorbox sendet nicht oder nur einen Teil der Werte. Für diese Räume gibt es keine aktuelle Prüfung.');
    // the explanation sits under the heading, so the bottom note is not needed
    expect($('ctNotes').hidden).toBe(true);
  });
  it('words every kind of entry', () => {
    start({ judgement: everything });
    const row = (g: string, room: string) => text(link(g, room));
    expect(row('windows', 'E10')).toBe('E10 Erdgeschoss seit etwa 21:10 22,9 → 21,4 °C von 22,9 auf 21,4 °C gefallen');
    expect(row('temperatures', '106')).toBe('106 1. Stock Zu kalt zwischen 6 und 7 Uhr 17,8 °C');
    expect(row('temperatures', '2B')).toBe('2B 2. Stock Zu warm im Mittel der letzten 2 Stunden 25,6 °C');
    expect(row('warmEmpty', '1Aula')).toBe('1Aula 1. Stock leer seit Fr 18.12., 18:50 nie unter 22,6 °C');
    expect(row('warmEmpty', '107')).toBe('107 1. Stock leer seit mehr als 7 Tagen nie unter 21,2 °C');
    expect(row('silent', '118')).toBe('118 1. Stock letzter Messwert heute 18:45');
    expect(row('silent', 'T3')).toBe('T3 Turnsaal letzter Messwert Fr 18.12., 18:45');
  });
  it('keeps the order the judgement gives', () => {
    start({ judgement: everything });
    expect(rows('windows').map((li) => text(li.querySelector('.ct-id')))).toEqual(['E10', '105']);
  });
  it('leaves empty groups out', () => {
    start({ judgement: judgement({ silent: [{ room: '118', lastAt: BASE - 3 * 3_600_000 }] }) });
    expect(headings()).toEqual(['Keine Aussage möglich · 1']);
    expect(summary()).toBe('1 Hinweis · 107 Räume geprüft');
  });
  it('a screen reader reads the fall in words and not the arrow', () => {
    start({ judgement: everything });
    const row = link('windows', 'E10');
    expect(row.querySelector('.ct-ev-main')!.getAttribute('aria-hidden')).toBe('true');
    expect(text(row.querySelector('.sr-only'))).toBe('von 22,9 auf 21,4 °C gefallen');
    expect(link('temperatures', '106').querySelector('.ct-ev-main')!.hasAttribute('aria-hidden')).toBe(false);
  });
  it('shows a window of a silent box with the time of its last reading', () => {
    start({ judgement: judgement({ windows: [{ room: '105', since: vienna(20, '21:10'), before: 22.9, current: 21.4, lastAt: vienna(20, '23:00'), stale: true }] }) });
    const row = text(link('windows', '105'));
    expect(row).toContain('seit etwa So 20.12., 21:10');
    expect(row).toContain('zuletzt gemessen So 20.12., 23:00');
    const today = judgement({ windows: [{ room: '105', since: vienna(21, '21:10'), before: 22.9, current: 21.4, lastAt: vienna(21, '23:00') - 3_600_000 * 2, stale: true }] });
    start({ judgement: today });
    expect(text(link('windows', '105'))).toContain('zuletzt gemessen 21:00');
  });
  it('every entry is one link to the room page, the id encoded, the text never HTML', () => {
    start({ judgement: judgement({ silent: [{ room: '<b>x</b>', lastAt: BASE - 3_600_000 }, { room: 'E10', lastAt: BASE - 3_600_000 }] }) });
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.ct-group li > a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/sensors/?room=%3Cb%3Ex%3C%2Fb%3E', '/sensors/?room=E10']);
    expect(document.querySelectorAll('.ct-group b')).toHaveLength(0);
    expect(document.querySelectorAll('.ct-group li > *')).toHaveLength(2); // exactly one link per entry
    expect(document.querySelectorAll('.ct-group li a')).toHaveLength(2);
  });
  it('shows the date of the readings when they are not from today', () => {
    start({ judgement: judgement({ latestAt: vienna(18, '21:45') }) });
    expect(text($('ctFresh'))).toBe('Messwerte bis Fr 18.12., 21:45');
  });
});

describe('long groups', () => {
  const warmRooms = (n: number) => Array.from({ length: n }, (_, i) => ({ room: `1${String(i + 1).padStart(2, '0')}`, since: vienna(18, '18:50'), sinceIsOpenEnded: false, lowest: 22.6 }));
  const openWindows = (n: number) => warmRooms(n).map(({ room }) => ({ room, since: vienna(21, '21:10'), before: 22.9, current: 21.4, lastAt: BASE, stale: false }));
  const fold = (group: string) => document.querySelector<HTMLDetailsElement>(`.ct-group[data-group="${group}"] details`);

  it('folds a group above ten entries, never the windows', () => {
    start({ judgement: judgement({ windows: openWindows(12), warmEmpty: warmRooms(11) }) });
    expect(fold('windows')).toBeNull();
    expect(rows('windows')).toHaveLength(12);
    expect(fold('warmEmpty')!.open).toBe(false);
    expect(text(fold('warmEmpty')!.querySelector('summary'))).toBe('Alle 11 Räume anzeigen');
    expect(rows('warmEmpty')).toHaveLength(11);
  });

  it('shows ten entries directly, and keeps an opened fold open across redraws', () => {
    const t = start({ judgement: judgement({ warmEmpty: warmRooms(12) }) });
    fold('warmEmpty')!.open = true;
    t.state.judgement = judgement({ warmEmpty: warmRooms(13) });
    t.round();
    expect(fold('warmEmpty')!.open).toBe(true);
    t.state.judgement = judgement({ warmEmpty: warmRooms(10) });
    t.round();
    expect(fold('warmEmpty')).toBeNull();
    expect(rows('warmEmpty')).toHaveLength(10);
  });

  it('gives every entry the row style', () => {
    start({ judgement: everything });
    const links = [...document.querySelectorAll('.ct-group li > a')];
    expect(links.length).toBe(8);
    expect(links.every((a) => a.classList.contains('ct-row'))).toBe(true);
  });
});

describe('nothing found, nothing checked, loading and failing', () => {
  it('says that nothing was found and how many rooms were checked, never that windows are closed', () => {
    start();
    expect(summary()).toBe('Nichts Auffälliges gefunden. 107 Räume geprüft.');
    expect($('ctSummary').dataset.tone).toBe('clear');
    expect(sections()).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/geschlossen/i);
    // what the estimate needs is said at the bottom although no window is listed
    expect($('ctNotes').hidden).toBe(false);
    expect(text($('ctNoteWindows'))).toBe('Offene Fenster werden aus CO₂ und Temperatur geschätzt. Das geht nur, wenn der Raum leer und es draußen deutlich kälter ist.');
    expect($('ctNoteSummer').hidden).toBe(true);
  });
  it('says "1 Raum geprüft" in the singular', () => {
    start({ judgement: judgement({ checked: 1 }) });
    expect(summary()).toBe('Nichts Auffälliges gefunden. 1 Raum geprüft.');
  });
  it('does not say "nothing found" when no room is current', () => {
    start({ judgement: judgement({ checked: 0, latestAt: null }) });
    expect(summary()).toBe('Kein Raum konnte geprüft werden.');
    expect(document.body.textContent).not.toContain('Nichts Auffälliges');
    expect($('ctFresh').hidden).toBe(true);
  });
  it('counts "no room checked" next to notes', () => {
    start({ judgement: judgement({ checked: 0, silent: [{ room: '118', lastAt: BASE - 3_600_000 }] }) });
    expect(summary()).toBe('1 Hinweis · kein Raum geprüft');
  });
  it('says that readings are loading, before the first answer', () => {
    start({ source: { isReady: false, last: null } });
    expect(summary()).toBe('Messwerte werden geladen …');
    expect($('ctFresh').hidden).toBe(true);
    expect(sections()).toHaveLength(0);
    expect($('ctNotes').hidden).toBe(true);
  });
  it('a load that failed before any success shows no result text at all', () => {
    start({ source: { isReady: false, isFailed: true, last: null } });
    expect(text($('ctFresh'))).toBe('Die Messwerte konnten nicht geladen werden. Neuer Versuch alle 5 Minuten.');
    expect(summary()).toBe('Keine aktuelle Prüfung möglich.');
    expect(document.body.textContent).not.toMatch(/Nichts Auffälliges|geprüft\./);
    expect(sections()).toHaveLength(0);
    expect($('ctNotes').hidden).toBe(true);
  });
  it('a failure after a success keeps the entries, names the last state, and never says "nothing found"', () => {
    const t = start({ judgement: judgement({ silent: [{ room: '118', lastAt: BASE - 3_600_000 }] }), source: { last: BASE - 5 * 60_000 } });
    t.source.isFailed = true;
    t.round();
    expect(text($('ctFresh'))).toBe('Die Messwerte konnten nicht geladen werden. Letzter Stand 21:40, neuer Versuch alle 5 Minuten.');
    expect(rows('silent')).toHaveLength(1);
    expect(summary()).toBe('1 Hinweis · 107 Räume geprüft');
    // the same failure without any entry: not "nothing found"
    t.state.judgement = judgement();
    t.round();
    expect(summary()).toBe('Keine aktuelle Prüfung möglich.');
    expect(document.body.textContent).not.toContain('Nichts Auffälliges');
    // the next round works again
    t.source.isFailed = false;
    t.source.last = BASE;
    t.round();
    expect(summary()).toBe('Nichts Auffälliges gefunden. 107 Räume geprüft.');
    expect(text($('ctFresh'))).toBe('Messwerte bis 21:44');
  });
  it('shows the first result when the load works', () => {
    const t = start({ source: { isReady: false, last: null }, judgement: judgement({ windows: [{ room: '105', since: BASE - 3_600_000, before: 22.9, current: 21.4, lastAt: BASE, stale: false }] }) });
    expect(summary()).toBe('Messwerte werden geladen …');
    t.source.isReady = true;
    t.round();
    expect(headings()).toEqual(['Fenster vermutlich offen · 1']);
  });
});

describe('the summer note and the simulated rooms', () => {
  it('says in the window group that windows can be missed, when windows are listed', () => {
    start({ judgement: judgement({ summerNote: true, windows: [{ room: '105', since: BASE - 3_600_000, before: 22.9, current: 21.4, lastAt: BASE, stale: false }] }) });
    expect(sections()[0].textContent).toContain('Von Mai bis September können offene Fenster unerkannt bleiben.');
    expect($('ctNotes').hidden).toBe(true);
  });
  it('says it also when no window is listed', () => {
    start({ judgement: judgement({ summerNote: true }) });
    expect(text($('ctNoteSummer'))).toBe('Von Mai bis September können offene Fenster unerkannt bleiben.');
    expect($('ctNoteSummer').hidden).toBe(false);
    expect(text($('ctNoteWindows'))).toContain('Offene Fenster werden aus CO₂ und Temperatur geschätzt');
  });
  it('says it also when only other groups are listed', () => {
    start({ judgement: judgement({ summerNote: true, silent: [{ room: '118', lastAt: BASE - 3_600_000 }] }) });
    expect(text($('ctNoteSummer'))).toContain('Mai bis September');
    expect(headings()).toEqual(['Keine Aussage möglich · 1']);
  });
  it('does not say it outside the summer', () => {
    start({ judgement: judgement({ summerNote: false }) });
    expect(document.body.textContent).not.toContain('Mai bis September');
  });
  it('says how many rooms with simulated values are not checked, in singular and plural', () => {
    const t = start({ judgement: judgement({ simulated: 106, checked: 1 }) });
    expect(text($('ctSim'))).toBe('106 Räume mit simulierten Werten werden nicht geprüft.');
    expect(summary()).toBe('Nichts Auffälliges gefunden. 1 Raum geprüft.');
    t.state.judgement = judgement({ simulated: 1 });
    t.round();
    expect(text($('ctSim'))).toBe('1 Raum mit simulierten Werten wird nicht geprüft.');
    t.state.judgement = judgement({ simulated: 0 });
    t.round();
    expect($('ctSim').hidden).toBe(true);
  });
});

describe('language and theme', () => {
  it('switches to English, keeps the choice and uses the same storage keys', () => {
    const t = start({ judgement: everything });
    ($('langGroup').querySelector('[data-lang="en"]') as HTMLElement).click();
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Caretaker · LeoIoT Room climate');
    expect(headings()).toEqual(['Window probably open · 2', 'Too cold or too warm · 2', 'Warm although empty · 2', 'No statement possible · 2']);
    expect(summary()).toBe('8 notes · 107 rooms checked');
    expect(text(link('temperatures', '106'))).toBe('106 Floor 1 Too cold between 06:00 and 07:00 17.8 °C');
    expect(text(link('warmEmpty', '1Aula'))).toBe('1Aula Floor 1 empty since Fri 18 Dec, 18:50 never below 22.6 °C');
    expect(text(link('silent', '118'))).toBe('118 Floor 1 last reading today 18:45');
    expect(text($('ctFresh'))).toBe('Readings up to 21:44');
    expect($('langGroup').querySelector('[data-lang="en"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(t.storage!.getItem('leoiot-sensors.lang')).toBe('en');
    ($('langGroup').querySelector('[data-lang="de"]') as HTMLElement).click();
    expect(summary()).toBe('8 Hinweise · 107 Räume geprüft');
  });
  it('starts in English when the visitor chose it', () => {
    const storage = new MemoryStorage();
    storage.setItem('leoiot-sensors.lang', 'en');
    start({ storage });
    expect(summary()).toBe('Nothing unusual found. 107 rooms checked.');
  });
  it('words the English failure and the singular forms', () => {
    const storage = new MemoryStorage();
    storage.setItem('leoiot-sensors.lang', 'en');
    start({ storage, judgement: judgement({ simulated: 1, checked: 1 }), source: { isFailed: true, last: BASE } });
    expect(text($('ctFresh'))).toBe('The readings could not be loaded. Last update 21:45, trying again every 5 minutes.');
    expect(text($('ctSim'))).toBe('1 room with simulated values is not checked.');
  });
  it('the theme button sets and saves the theme and names the other one', () => {
    const t = start();
    expect($('theme').getAttribute('aria-label')).toBe('Dunkles Design einschalten');
    $('theme').click();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(t.storage!.getItem('leoiot-sensors.theme')).toBe('dark');
    expect($('theme').getAttribute('aria-label')).toBe('Helles Design einschalten');
  });
  it('works with a storage that throws', () => {
    loadCaretakerPage();
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    const app = startCaretakerApp({ doc: document, storage: broken, prefersDark: () => false, query: async () => '', now: () => BASE, timers: new FakeTimers(), startSource: () => new FakeSource(), judge: () => judgement() });
    running.push(app);
    ($('langGroup').querySelector('[data-lang="en"]') as HTMLElement).click();
    expect(summary()).toBe('Nothing unusual found. 107 rooms checked.');
  });
});

describe('updating', () => {
  it('keeps the link with the focus when entries come and go around it', () => {
    const w = (room: string) => ({ room, since: BASE - 3_600_000, before: 22.9, current: 21.4, lastAt: BASE, stale: false });
    const t = start({ judgement: judgement({ windows: [w('105')], silent: [{ room: '118', lastAt: BASE - 3_600_000 }] }) });
    const focused = link('windows', '105');
    focused.focus();
    expect(document.activeElement).toBe(focused);
    // a room before it, one after it, and a group above and below appear
    t.state.judgement = judgement({
      windows: [w('E10'), w('105'), w('2B')],
      temperatures: [{ room: '106', kind: 'cold', temperature: 17.8 }],
      silent: [{ room: '118', lastAt: BASE - 3_600_000 }, { room: 'T3', lastAt: BASE - 3_600_000 }],
    });
    t.round();
    expect(rows('windows').map((li) => text(li.querySelector('.ct-id')))).toEqual(['E10', '105', '2B']);
    expect(link('windows', '105')).toBe(focused);
    expect(document.activeElement).toBe(focused);
    // and the text of the focused entry is redrawn in place
    t.state.judgement = judgement({ windows: [w('E10'), { ...w('105'), current: 20.9 }, w('2B')] });
    t.round();
    expect(link('windows', '105')).toBe(focused);
    expect(text(focused)).toContain('22,9 → 20,9 °C');
    expect(document.activeElement).toBe(focused);
  });
  it('an entry disappears after a later round, the group with its last entry too', () => {
    const t = start({ judgement: judgement({ windows: [{ room: '105', since: BASE - 3_600_000, before: 22.9, current: 21.4, lastAt: BASE, stale: false }], temperatures: [{ room: '106', kind: 'cold', temperature: 17.8 }] }) });
    expect(headings()).toHaveLength(2);
    t.state.judgement = judgement({ temperatures: [{ room: '106', kind: 'cold', temperature: 17.8 }] });
    t.round();
    expect(headings()).toEqual(['Zu kalt oder zu warm · 1']);
    expect(document.querySelectorAll('.ct-group li')).toHaveLength(1);
    expect(summary()).toBe('1 Hinweis · 107 Räume geprüft');
    // the bottom note appears now that no window is listed
    expect($('ctNotes').hidden).toBe(false);
    t.state.judgement = judgement();
    t.round();
    expect(sections()).toHaveLength(0);
    expect(summary()).toBe('Nichts Auffälliges gefunden. 107 Räume geprüft.');
  });
  it('a room cold and warm at the same time keeps two entries', () => {
    start({ judgement: judgement({ temperatures: [{ room: '106', kind: 'cold', temperature: 17.8 }, { room: '106', kind: 'warm', temperature: 25.6 }] }) });
    expect(rows('temperatures')).toHaveLength(2);
  });
  it('judges again every 30 seconds, so that "today" moves on at midnight', () => {
    const t = start({ judgement: judgement({ silent: [{ room: '118', lastAt: vienna(21, '18:45') }] }) });
    expect(text(link('silent', '118'))).toContain('heute 18:45');
    const first = t.state.judged;
    t.timers.advance(30_000);
    expect(t.state.judged).toBe(first + 1);
    t.timers.advance(3 * 3_600_000 + 60_000); // after midnight
    expect(text(link('silent', '118'))).toContain('Mo 21.12., 18:45');
  });
  it('judges after every round of the source, not before the first one', () => {
    const t = start({ source: { isReady: false, last: null } });
    t.timers.advance(30_000);
    expect(t.state.judged).toBe(0);
    t.source.isReady = true;
    t.round();
    expect(t.state.judged).toBe(1);
  });
  it('only the summary is a live region', () => {
    start({ judgement: everything });
    const live = [...document.querySelectorAll('[aria-live], [role="alert"], [role="status"]')];
    expect(live.map((e) => e.id)).toEqual(['ctSummary']);
    expect(live[0].getAttribute('aria-live')).toBe('polite');
  });
  it('dispose stops the source and the clock and the header', () => {
    const t = start({ judgement: everything });
    expect(t.timers.pending).toBe(1);
    t.app.dispose();
    expect(t.source.stopped).toBe(true);
    expect(t.timers.pending).toBe(0);
    const judged = t.state.judged;
    t.timers.advance(5 * 60_000);
    t.round();
    expect(t.state.judged).toBe(judged);
    ($('langGroup').querySelector('[data-lang="en"]') as HTMLElement).click();
    expect(document.documentElement.lang).toBe('de');
  });
});

describe('the page itself', () => {
  const page = readFileSync(resolve(root, 'caretaker/index.html'), 'utf8');
  it('is German, not indexed, with its own title and the script of this page', () => {
    expect(page).toContain('<html lang="de">');
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(page).toContain('<title>Hausdienst · LeoIoT Raumklima</title>');
    expect(page).toContain('<script type="module" src="/src/caretaker.ts"></script>');
    expect(page).toContain('rel="icon" href="/favicon.svg"');
  });
  it('has no room navigation and does not depend on ids of the dashboard page', () => {
    expect(page).not.toMatch(/id="(crumb|roomSelect|allRooms|rangeGroup|app|roomsBody)"/);
    expect(page).toContain('aria-live="polite"');
  });
  it('the public dashboard page does not link to it', () => {
    expect(readFileSync(resolve(root, 'index.html'), 'utf8').toLowerCase()).not.toContain('caretaker');
    expect(readFileSync(resolve(root, 'index.html'), 'utf8').toLowerCase()).not.toContain('hausdienst');
  });
});

/** An answer of the three queries of the real source for one evening: 105 cooled by a window, E10 silent, X1 simulated. */
function fakeQuery(now: number) {
  const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const step = (ms: number, every: number) => Math.floor(ms / every) * every;
  const means = (every: number, span: number, temperature: (t: number) => number) => {
    const rows = [',result,table,_time,co2,temperature,room'];
    for (let t = step(now - span, every) + every; t <= now; t += every) rows.push(`,_result,0,${iso(t)},450,${temperature(t).toFixed(2)},105`);
    return rows.join('\n');
  };
  // 22.9 °C until 21:10, then 21.4 °C at 21:40: a fall of 1.5 °C within 30 minutes at the lowest CO2
  const fall = (t: number) => (t <= now - 60 * 60_000 ? 22.9 : t >= now - 30 * 60_000 ? 21.4 : 22.9 - ((t - (now - 60 * 60_000)) / (30 * 60_000)) * 1.5);
  const latest = [
    ',result,table,_time,_value,_field,room,device,source',
    `,_result,0,${iso(now - 120_000)},450,co2,105,nili3,sensor`,
    `,_result,1,${iso(now - 3 * 3_600_000)},450,co2,E10,nili4,sensor`,
    `,_result,2,${iso(now - 60_000)},500,co2,X1,sim,simulated`,
  ].join('\n');
  const queries: string[] = [];
  const query = async (flux: string) => {
    queries.push(flux);
    if (flux.includes('every: 10m')) return means(10 * 60_000, 72 * 3_600_000, fall);
    if (flux.includes('every: 1h')) return means(3_600_000, 7 * 24 * 3_600_000, () => 22.9);
    return latest;
  };
  return { query, queries };
}

describe('with the real source and judgement', () => {
  it('lists a cooled room under the windows, a silent box under "no statement" and counts simulated rooms', async () => {
    loadCaretakerPage();
    const now = Date.parse('2026-12-21T21:10:00Z'); // 22:10 in Vienna
    const timers = new FakeTimers();
    const fake = fakeQuery(now);
    running.push(startCaretakerApp({ doc: document, storage: new MemoryStorage() as unknown as Storage, prefersDark: () => false, query: fake.query, now: () => now + timers.now, timers }));
    await flush();
    await flush();
    expect(fake.queries.length).toBeGreaterThanOrEqual(3);
    expect(rows('windows').map((li) => text(li.querySelector('.ct-id')))).toEqual(['105']);
    const row = text(link('windows', '105'));
    expect(row).toContain('1. Stock');
    expect(row).toContain('22,9 → 21,4 °C');
    expect(link('windows', '105').getAttribute('href')).toBe('/sensors/?room=105');
    expect(rows('silent').map((li) => text(li.querySelector('.ct-id')))).toEqual(['E10']);
    expect(text(link('silent', 'E10'))).toContain('letzter Messwert heute 19:10');
    expect(text($('ctSim'))).toBe('1 Raum mit simulierten Werten wird nicht geprüft.');
    expect(summary()).toMatch(/^\d+ Hinweise? · 1 Raum geprüft$/);
    expect(text($('ctFresh'))).toBe('Messwerte bis 22:08');
  });
  it('shows the failure when the queries fail, and no result', async () => {
    loadCaretakerPage();
    const timers = new FakeTimers();
    running.push(startCaretakerApp({ doc: document, storage: new MemoryStorage() as unknown as Storage, prefersDark: () => false, query: async () => { throw new Error('HTTP 502'); }, now: () => BASE + timers.now, timers }));
    await flush();
    expect(text($('ctFresh'))).toBe('Die Messwerte konnten nicht geladen werden. Neuer Versuch alle 5 Minuten.');
    expect(document.body.textContent).not.toContain('Nichts Auffälliges');
    expect(sections()).toHaveLength(0);
  });
});
