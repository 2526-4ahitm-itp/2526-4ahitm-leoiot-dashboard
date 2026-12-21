// The caretaker page (`/sensors/caretaker/`): the stored readings of every room are loaded and
// judged in the browser (core/caretaker.ts). Language and theme work as on the other pages and use
// the same keys. The judgement is made again every 30 seconds, so that ages and the day change
// are right between two loads, and after every load.
import { judge as judgeRooms, type Judgement } from './core/caretaker';
import { isLang, type Lang } from './core/i18n';
import type { Timers } from './data/feed';
import { startCaretakerSource, type CaretakerSource, type CaretakerSourceOptions } from './data/caretakerSource';
import type { Query } from './data/api';
import { effectiveTheme, KEY_LANG, KEY_THEME, loadPrefs, write, type Theme } from './ui/prefs';
import { bindCaretakerDom, renderCaretaker, renderCaretakerFrame } from './ui/caretaker';

export interface CaretakerAppDeps {
  doc: Document;
  storage: Storage | null;
  prefersDark: () => boolean;
  query: Query;
  now: () => number;
  timers?: Timers;
  onSchemeChange?: (listener: () => void) => void;
  /** Tests replace the source and the judgement; the page uses the real ones. */
  startSource?: (options: CaretakerSourceOptions) => CaretakerSource;
  judge?: typeof judgeRooms;
}

/** How often the judgement is made again between two loads. */
export const REJUDGE_MS = 30_000;

export function startCaretakerApp(deps: CaretakerAppDeps): { dispose(): void } {
  const timers: Timers = deps.timers ?? (globalThis as unknown as Timers);
  const dom = bindCaretakerDom(deps.doc);
  const prefs = loadPrefs(deps.storage);
  let lang: Lang = prefs.lang;
  let savedTheme: Theme | null = prefs.theme;
  let disposed = false;
  if (savedTheme) deps.doc.documentElement.dataset.theme = savedTheme;
  const theme = (): Theme => effectiveTheme(savedTheme, deps.prefersDark());
  const judgeFn = deps.judge ?? judgeRooms;

  let source: CaretakerSource | null = null;
  let judgement: Judgement | null = null;
  const drawFrame = () => renderCaretakerFrame(dom, lang, theme());
  const draw = () => {
    if (disposed) return;
    renderCaretaker(dom, {
      judgement,
      ready: source?.ready() ?? false,
      failed: source?.failed() ?? false,
      lastLoadAt: source?.lastLoadAt() ?? null,
      lang,
      now: deps.now(),
      theme: theme(),
    });
  };
  const rejudge = () => {
    if (disposed || source === null) return;
    judgement = source.ready() ? judgeFn(source.rooms(), source.simulatedRooms(), deps.now()) : null;
    draw();
  };

  const onClick = (e: Event) => {
    const target = (e.target as Element | null)?.closest<HTMLElement>('button');
    if (!target) return;
    if (target.dataset.lang && isLang(target.dataset.lang)) {
      lang = target.dataset.lang;
      write(deps.storage, KEY_LANG, lang);
      drawFrame();
      draw();
    } else if (target.id === 'theme') {
      savedTheme = theme() === 'dark' ? 'light' : 'dark';
      deps.doc.documentElement.dataset.theme = savedTheme;
      write(deps.storage, KEY_THEME, savedTheme);
      drawFrame();
    }
  };
  const header = deps.doc.querySelector('header');
  header?.addEventListener('click', onClick);
  deps.onSchemeChange?.(drawFrame);

  source = (deps.startSource ?? startCaretakerSource)({ query: deps.query, timers, now: deps.now, onChange: rejudge });
  drawFrame();
  rejudge();
  const clock = timers.setInterval(rejudge, REJUDGE_MS);

  return {
    dispose() {
      disposed = true;
      source?.stop();
      timers.clearInterval(clock);
      header?.removeEventListener('click', onClick);
    },
  };
}
