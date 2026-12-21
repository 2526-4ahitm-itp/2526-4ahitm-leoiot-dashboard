// The texts of the caretaker page in German (default) and English. Both tables are typed with the
// same interface, so that a missing English text fails the type check. The texts shared with the
// other pages (brand, language and theme labels, floor names) come from i18n.ts.
import type { Lang } from './i18n';

export type CaretakerGroup = 'windows' | 'temperatures' | 'warmEmpty' | 'silent';

export interface CaretakerTexts {
  /** The document title. */
  title: string;
  heading: string;
  loading: string;
  /** Summary when notes exist: `3 Hinweise · 107 Räume geprüft`. */
  summaryNotes: (notes: number, checked: number) => string;
  nothingFound: string;
  /** The second sentence next to `nothingFound`. */
  checkedSentence: (checked: number) => string;
  /** Nothing found because no room is current: never "nothing found". */
  noneChecked: string;
  /** The readings cannot be loaded and there is nothing else to say. */
  unavailable: string;
  freshUntil: (when: string) => string;
  /** `last` is the time of the last successful load, null when there was none. */
  loadFailed: (last: string | null) => string;
  simulated: (rooms: number) => string;
  groupTitle: Record<CaretakerGroup, string>;
  /** Label of a folded group: `Alle 104 Räume anzeigen`. */
  showAll: (rooms: number) => string;
  windowsHint: string;
  /** The same at the bottom of the page, where no window heading says what it is about. */
  windowsNote: string;
  summerHint: string;
  warmEmptyHint: string;
  silentHint: string;
  /** `seit etwa 21:10` */
  windowSince: (when: string) => string;
  /** Read out instead of `22,9 → 21,4 °C`. */
  windowFell: (from: string, to: string) => string;
  /** `zuletzt gemessen 23:00` */
  lastMeasured: (when: string) => string;
  cold: string;
  warm: string;
  /** `leer seit Fr 18.12., 18:50` */
  emptySince: (when: string) => string;
  emptyOpenEnded: string;
  neverBelow: (temperature: string) => string;
  /** `letzter Messwert heute 18:45` */
  lastReading: (when: string) => string;
  today: string;
}

const de: CaretakerTexts = {
  title: 'Hausdienst · LeoIoT Raumklima',
  heading: 'Hausdienst',
  loading: 'Messwerte werden geladen …',
  summaryNotes: (notes, checked) => `${notes} ${notes === 1 ? 'Hinweis' : 'Hinweise'} · ${checked === 0 ? 'kein Raum geprüft' : `${checked} ${checked === 1 ? 'Raum' : 'Räume'} geprüft`}`,
  nothingFound: 'Nichts Auffälliges gefunden.',
  checkedSentence: (checked) => `${checked} ${checked === 1 ? 'Raum' : 'Räume'} geprüft.`,
  noneChecked: 'Kein Raum konnte geprüft werden.',
  unavailable: 'Keine aktuelle Prüfung möglich.',
  freshUntil: (when) => `Messwerte bis ${when}`,
  loadFailed: (last) => `Die Messwerte konnten nicht geladen werden. ${last === null ? '' : `Letzter Stand ${last}, `}${last === null ? 'Neuer' : 'neuer'} Versuch alle 5 Minuten.`,
  simulated: (n) => (n === 1 ? '1 Raum mit simulierten Werten wird nicht geprüft.' : `${n} Räume mit simulierten Werten werden nicht geprüft.`),
  groupTitle: { windows: 'Fenster vermutlich offen', temperatures: 'Zu kalt oder zu warm', warmEmpty: 'Warm, obwohl leer', silent: 'Keine Aussage möglich' },
  showAll: (n) => `Alle ${n} Räume anzeigen`,
  windowsHint: 'Geschätzt aus CO₂ und Temperatur. Das geht nur, wenn der Raum leer und es draußen deutlich kälter ist.',
  windowsNote: 'Offene Fenster werden aus CO₂ und Temperatur geschätzt. Das geht nur, wenn der Raum leer und es draußen deutlich kälter ist.',
  summerHint: 'Von Mai bis September können offene Fenster unerkannt bleiben.',
  warmEmptyHint: 'Bitte die Heizzeiten prüfen. Auch Sonne oder Nachbarräume können der Grund sein.',
  silentHint: 'Die Sensorbox sendet nicht oder nur einen Teil der Werte. Für diese Räume gibt es keine aktuelle Prüfung.',
  windowSince: (when) => `seit etwa ${when}`,
  windowFell: (from, to) => `von ${from} auf ${to} °C gefallen`,
  lastMeasured: (when) => `zuletzt gemessen ${when}`,
  cold: 'Zu kalt zwischen 6 und 7 Uhr',
  warm: 'Zu warm im Mittel der letzten 2 Stunden',
  emptySince: (when) => `leer seit ${when}`,
  emptyOpenEnded: 'leer seit mehr als 7 Tagen',
  neverBelow: (temperature) => `nie unter ${temperature} °C`,
  lastReading: (when) => `letzter Messwert ${when}`,
  today: 'heute',
};

const en: CaretakerTexts = {
  title: 'Caretaker · LeoIoT Room climate',
  heading: 'Caretaker',
  loading: 'Loading readings …',
  summaryNotes: (notes, checked) => `${notes} ${notes === 1 ? 'note' : 'notes'} · ${checked === 0 ? 'no room checked' : `${checked} ${checked === 1 ? 'room' : 'rooms'} checked`}`,
  nothingFound: 'Nothing unusual found.',
  checkedSentence: (checked) => `${checked} ${checked === 1 ? 'room' : 'rooms'} checked.`,
  noneChecked: 'No room could be checked.',
  unavailable: 'No current check possible.',
  freshUntil: (when) => `Readings up to ${when}`,
  loadFailed: (last) => `The readings could not be loaded. ${last === null ? '' : `Last update ${last}, `}${last === null ? 'Trying' : 'trying'} again every 5 minutes.`,
  simulated: (n) => (n === 1 ? '1 room with simulated values is not checked.' : `${n} rooms with simulated values are not checked.`),
  groupTitle: { windows: 'Window probably open', temperatures: 'Too cold or too warm', warmEmpty: 'Warm although empty', silent: 'No statement possible' },
  showAll: (n) => `Show all ${n} rooms`,
  windowsHint: 'Estimated from CO₂ and temperature. This only works when the room is empty and it is clearly colder outside.',
  windowsNote: 'Open windows are estimated from CO₂ and temperature. This only works when the room is empty and it is clearly colder outside.',
  summerHint: 'From May to September, open windows can go unnoticed.',
  warmEmptyHint: 'Please check the heating times. Sun or neighbouring rooms can also be the reason.',
  silentHint: 'The sensor box sends nothing or only part of its values. These rooms have no current check.',
  windowSince: (when) => `since about ${when}`,
  windowFell: (from, to) => `fell from ${from} to ${to} °C`,
  lastMeasured: (when) => `last measured ${when}`,
  cold: 'Too cold between 06:00 and 07:00',
  warm: 'Too warm on average over the last 2 hours',
  emptySince: (when) => `empty since ${when}`,
  emptyOpenEnded: 'empty for more than 7 days',
  neverBelow: (temperature) => `never below ${temperature} °C`,
  lastReading: (when) => `last reading ${when}`,
  today: 'today',
};

const TABLES: Record<Lang, CaretakerTexts> = { de, en };

export function caretakerTexts(lang: Lang): CaretakerTexts {
  return TABLES[lang];
}
