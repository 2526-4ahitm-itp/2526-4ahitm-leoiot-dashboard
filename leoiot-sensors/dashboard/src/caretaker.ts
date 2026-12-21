// Entry of the caretaker page (`/sensors/caretaker/`), the second page of the dashboard.
import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-500.css';
import '@fontsource/lexend/latin-700.css';
import './styles/tokens.css';
import './styles/app.css';
import { startCaretakerApp } from './caretakerApp';
import { createQuery } from './data/api';

const dark = window.matchMedia('(prefers-color-scheme: dark)');
let storage: Storage | null = null;
try {
  storage = window.localStorage;
} catch {
  storage = null;
}

const app = startCaretakerApp({
  doc: document,
  storage,
  prefersDark: () => dark.matches,
  query: createQuery(), // BASE_URL is /sensors/, so the query goes to /sensors/api/query from this sub-path
  now: () => Date.now(),
  onSchemeChange: (listener) => dark.addEventListener('change', listener),
});

addEventListener('pagehide', () => app.dispose());
