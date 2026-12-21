// The caretaker page: summary, freshness, the groups of findings and the notes. Updated in place:
// one <li> per (group, room, kind) is kept and only text and attributes change, so that a link with
// keyboard focus keeps it while the page is judged again. Elements are inserted, removed or moved only
// when the set of entries changes. Text is only ever set as text, never as HTML, because room ids come from topics.
import { caretakerTexts, type CaretakerGroup, type CaretakerTexts } from '../core/caretakerTexts';
import type { Judgement } from '../core/caretaker';
import { floorOf } from '../core/floors';
import { localDate, makeFormat, type Format } from '../core/format';
import { texts, type Lang } from '../core/i18n';
import { displayRoomId } from '../core/room';
import type { Theme } from './prefs';
import { setText } from './render';
import { setAttr, span, syncChildren } from './roomList';

/** The page of one room in the room-climate dashboard, as an absolute path. */
const ROOM_PAGE = '/sensors/';

export const GROUPS: readonly CaretakerGroup[] = ['windows', 'temperatures', 'warmEmpty', 'silent'];

/**
 * A longer group is folded: when the heating is not turned down, a whole building can be "warm
 * although empty" at the weekend, and that must not bury the rest. Windows are never folded.
 */
export const FOLD_ABOVE = 10;

export interface CaretakerDom {
  doc: Document;
  brand: HTMLElement;
  brandSub: HTMLElement;
  langGroup: HTMLElement;
  theme: HTMLElement;
  heading: HTMLElement;
  summary: HTMLElement;
  lead: HTMLElement;
  rest: HTMLElement;
  fresh: HTMLElement;
  sim: HTMLElement;
  groups: HTMLElement;
  notes: HTMLElement;
  noteWindows: HTMLElement;
  noteSummer: HTMLElement;
  items: Map<string, EntryItem>;
  blocks: Map<CaretakerGroup, GroupBlock>;
}

interface EntryItem {
  li: HTMLLIElement;
  link: HTMLAnchorElement;
  id: HTMLElement;
  floor: HTMLElement;
  finding: HTMLElement;
  value: HTMLElement;
  valueSr: HTMLElement;
  sub: HTMLElement;
}

interface GroupBlock {
  section: HTMLElement;
  name: HTMLElement;
  count: HTMLElement;
  hint: HTMLElement;
  hint2: HTMLElement;
  fold: HTMLDetailsElement;
  foldLabel: HTMLElement;
  list: HTMLUListElement;
}

/** What one entry shows, before it is put into the DOM. */
export interface EntryView {
  key: string;
  room: string;
  finding: string;
  /** The main evidence (`22,9 → 21,4 °C`), empty when there is none. */
  value: string;
  /** What a screen reader says instead of `value`, null to read `value`. */
  valueSr: string | null;
  /** The small second line of the evidence. */
  sub: string;
}

export interface CaretakerModel {
  /** Null until a first load has worked. */
  judgement: Judgement | null;
  /** A load has worked at least once. */
  ready: boolean;
  /** The last load failed. */
  failed: boolean;
  /** Time of the last successful load. */
  lastLoadAt: number | null;
  lang: Lang;
  now: number;
  theme: Theme;
}

/** A small binder: only the ids this page has (the room pages' binders need ids that only index.html has). */
export function bindCaretakerDom(doc: Document): CaretakerDom {
  const el = (id: string): HTMLElement => {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`missing element #${id}`);
    return found;
  };
  return {
    doc,
    brand: el('brand'), brandSub: el('brandSub'), langGroup: el('langGroup'), theme: el('theme'),
    heading: el('ctTitle'), summary: el('ctSummary'), lead: el('ctLead'), rest: el('ctRest'), fresh: el('ctFresh'), sim: el('ctSim'),
    groups: el('ctGroups'), notes: el('ctNotes'), noteWindows: el('ctNoteWindows'), noteSummer: el('ctNoteSummer'),
    items: new Map(), blocks: new Map(),
  };
}

/** Labels that depend on language and theme only. */
export function renderCaretakerFrame(dom: CaretakerDom, lang: Lang, theme: Theme): void {
  const t = texts(lang);
  dom.doc.documentElement.lang = lang;
  dom.doc.title = caretakerTexts(lang).title;
  setText(dom.brand, t.brand);
  setText(dom.brandSub, t.brandSub);
  setText(dom.heading, caretakerTexts(lang).heading);
  setAttr(dom.langGroup, 'aria-label', t.language);
  for (const b of dom.langGroup.querySelectorAll<HTMLElement>('[data-lang]')) setAttr(b, 'aria-pressed', String(b.dataset.lang === lang));
  setAttr(dom.theme, 'aria-label', theme === 'dark' ? t.themeToLight : t.themeToDark);
}

/** `21:10` today, otherwise `Fr 18.12., 21:10`; with `word` today reads `heute 21:10`. */
function when(ms: number, now: number, format: Format, c: CaretakerTexts, word = false): string {
  if (localDate(ms) === localDate(now)) return word ? `${c.today} ${format.time(ms)}` : format.time(ms);
  return `${format.weekdayDate(ms)}, ${format.time(ms)}`;
}

const temp = (format: Format, value: number) => format.number(value, 1);

/** The entries of every group, in the order the judgement gives them. */
export function entryViews(j: Judgement, now: number, format: Format, c: CaretakerTexts): Record<CaretakerGroup, EntryView[]> {
  return {
    windows: j.windows.map((w) => ({
      key: `windows|${w.room}`,
      room: w.room,
      finding: c.windowSince(when(w.since, now, format, c)),
      value: `${temp(format, w.before)} → ${temp(format, w.current)} °C`,
      valueSr: c.windowFell(temp(format, w.before), temp(format, w.current)),
      sub: w.stale ? c.lastMeasured(when(w.lastAt, now, format, c)) : '',
    })),
    temperatures: j.temperatures.map((x) => ({
      key: `temperatures|${x.room}|${x.kind}`,
      room: x.room,
      finding: x.kind === 'cold' ? c.cold : c.warm,
      value: `${temp(format, x.temperature)} °C`,
      valueSr: null,
      sub: '',
    })),
    warmEmpty: j.warmEmpty.map((x) => ({
      key: `warmEmpty|${x.room}`,
      room: x.room,
      finding: x.sinceIsOpenEnded ? c.emptyOpenEnded : c.emptySince(when(x.since, now, format, c)),
      value: c.neverBelow(temp(format, x.lowest)),
      valueSr: null,
      sub: '',
    })),
    silent: j.silent.map((x) => ({
      key: `silent|${x.room}`,
      room: x.room,
      finding: c.lastReading(when(x.lastAt, now, format, c, true)),
      value: '',
      valueSr: null,
      sub: '',
    })),
  };
}

function makeItem(doc: Document): EntryItem {
  const li = doc.createElement('li');
  const link = doc.createElement('a');
  link.className = 'ct-row';
  const room = span(doc, 'ct-room');
  const id = span(doc, 'ct-id');
  const floor = span(doc, 'ct-floor');
  // Real spaces between the parts, so that the link reads as one sentence whatever the CSS makes of the spans.
  room.append(id, ' ', floor);
  const finding = span(doc, 'ct-finding');
  const evidence = span(doc, 'ct-ev');
  const value = span(doc, 'ct-ev-main');
  const valueSr = span(doc, 'sr-only');
  const sub = span(doc, 'ct-ev-sub');
  evidence.append(value, ' ', valueSr, ' ', sub);
  link.append(room, ' ', finding, ' ', evidence);
  li.append(link);
  return { li, link, id, floor, finding, value, valueSr, sub };
}

function makeBlock(doc: Document, group: CaretakerGroup): GroupBlock {
  const section = doc.createElement('section');
  section.className = 'ct-group';
  section.dataset.group = group;
  const heading = doc.createElement('h2');
  heading.id = `ctH-${group}`;
  const name = doc.createElement('span');
  const count = span(doc, 'ct-count');
  heading.append(name, count);
  section.setAttribute('aria-labelledby', heading.id);
  const hint = doc.createElement('p');
  hint.className = 'ct-hint';
  const hint2 = doc.createElement('p');
  hint2.className = 'ct-hint';
  const list = doc.createElement('ul');
  const fold = doc.createElement('details');
  fold.className = 'ct-fold';
  const foldLabel = doc.createElement('summary');
  fold.append(foldLabel);
  section.append(heading, hint, hint2, list);
  return { section, name, count, hint, hint2, fold, foldLabel, list };
}

function setHint(el: HTMLElement, text: string): void {
  setText(el, text);
  el.hidden = text === '';
}

/** The whole page below the header. */
export function renderCaretaker(dom: CaretakerDom, m: CaretakerModel): void {
  const c = caretakerTexts(m.lang);
  const t = texts(m.lang);
  const format = makeFormat(m.lang);
  const j = m.judgement;
  // The results are shown once a load has worked, also when a later one failed (the last state stays).
  const shown = m.ready && j !== null ? j : null;
  const noteCount = shown ? shown.windows.length + shown.temperatures.length + shown.warmEmpty.length + shown.silent.length : 0;

  // Summary line, the only live region.
  let tone: string;
  let lead = '';
  let rest = '';
  if (shown === null) {
    tone = m.failed ? 'failed' : 'loading';
    lead = m.failed ? c.unavailable : c.loading;
  } else if (noteCount > 0) {
    tone = 'notes';
    lead = c.summaryNotes(noteCount, shown.checked);
  } else if (m.failed) {
    tone = 'failed'; // the old result is not "nothing found" any more
    lead = c.unavailable;
  } else if (shown.checked === 0) {
    tone = 'none';
    lead = c.noneChecked;
  } else {
    tone = 'clear';
    lead = c.nothingFound;
    rest = c.checkedSentence(shown.checked);
  }
  dom.summary.dataset.tone = tone;
  setText(dom.lead, lead);
  setText(dom.rest, rest);
  dom.rest.hidden = rest === '';

  // Freshness line.
  let fresh = '';
  if (m.failed) fresh = c.loadFailed(shown === null || m.lastLoadAt === null ? null : when(m.lastLoadAt, m.now, format, c));
  else if (shown !== null && shown.latestAt !== null) fresh = c.freshUntil(when(shown.latestAt, m.now, format, c));
  dom.fresh.dataset.tone = m.failed ? 'failed' : 'ok';
  setText(dom.fresh, fresh);
  dom.fresh.hidden = fresh === '';
  setText(dom.sim, shown !== null && shown.simulated > 0 ? c.simulated(shown.simulated) : '');
  dom.sim.hidden = dom.sim.textContent === '';

  // The groups.
  const views = shown ? entryViews(shown, m.now, format, c) : null;
  const seen = new Set<string>();
  const blocks: HTMLElement[] = [];
  for (const group of GROUPS) {
    const entries = views?.[group] ?? [];
    if (entries.length === 0) continue;
    let block = dom.blocks.get(group);
    if (!block) {
      block = makeBlock(dom.doc, group);
      dom.blocks.set(group, block);
    }
    setText(block.name, c.groupTitle[group]);
    setText(block.count, ` · ${entries.length}`);
    setHint(block.hint, group === 'windows' ? c.windowsHint : group === 'warmEmpty' ? c.warmEmptyHint : group === 'silent' ? c.silentHint : '');
    setHint(block.hint2, group === 'windows' && shown?.summerNote ? c.summerHint : '');
    const lis: HTMLElement[] = [];
    for (const e of entries) {
      seen.add(e.key);
      let item = dom.items.get(e.key);
      if (!item) {
        item = makeItem(dom.doc);
        dom.items.set(e.key, item);
      }
      setAttr(item.link, 'href', `${ROOM_PAGE}?room=${encodeURIComponent(e.room)}`);
      setText(item.id, displayRoomId(e.room));
      setText(item.floor, t.floorName(floorOf(e.room)));
      setText(item.finding, e.finding);
      setText(item.value, e.value);
      setText(item.valueSr, e.valueSr ?? '');
      if (e.valueSr === null) item.value.removeAttribute('aria-hidden');
      else setAttr(item.value, 'aria-hidden', 'true');
      setText(item.sub, e.sub);
      lis.push(item.li);
    }
    syncChildren(block.list, lis);
    // Moved only when the group crosses the limit, so that a redraw keeps focus and an opened fold.
    setText(block.foldLabel, c.showAll(entries.length));
    if (group !== 'windows' && entries.length > FOLD_ABOVE) {
      if (block.list.parentElement !== block.fold) {
        block.fold.append(block.list);
        block.section.append(block.fold);
      }
    } else if (block.list.parentElement !== block.section) {
      block.section.append(block.list);
      block.fold.remove();
    }
    blocks.push(block.section);
  }
  for (const key of [...dom.items.keys()]) if (!seen.has(key)) dom.items.delete(key);
  for (const group of [...dom.blocks.keys()]) if (!(views?.[group].length ?? 0)) dom.blocks.delete(group);
  syncChildren(dom.groups, blocks);

  // Notes at the bottom: what the estimate needs and the summer limit, when no window is listed.
  const noWindows = shown !== null && shown.windows.length === 0;
  setText(dom.noteWindows, noWindows ? c.windowsNote : '');
  dom.noteWindows.hidden = !noWindows;
  const summer = shown !== null && noWindows && shown.summerNote;
  setText(dom.noteSummer, summer ? c.summerHint : '');
  dom.noteSummer.hidden = !summer;
  dom.notes.hidden = !noWindows;
}
