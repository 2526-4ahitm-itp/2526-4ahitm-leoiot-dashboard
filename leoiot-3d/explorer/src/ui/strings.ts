// Every text the explorer shows (spec model3d/building-viewer, "The interface
// is in English, with all texts in one place"). A second language adds an
// object with the same keys (model3d-german-translation).

import type { Co2Status } from '../core/status';

export const strings = {
  title: 'LeoIoT 3D',
  loading: 'Loading the building…',
  loadingProgress: (done: number, total: number, mb: number) => `${done} of ${total} models · ${mb.toFixed(0)} MB`,
  loadError: 'The building model could not be loaded.',
  loadErrorDetail: (failed: number, total: number) => `${failed} of ${total} models failed to load.`,
  tryAgain: 'Try again',
  views: {
    U: 'Basement',
    E: 'Ground floor',
    '1': 'Floor 1',
    '2': 'Floor 2',
    T: 'Gym',
    reset: 'Reset View',
    // The floor field of the phone layout and its popup (spec model3d/phone-layout)
    floors: 'Floors',
    chooseFloor: 'Choose a floor',
  },
  heatmap: {
    temperature: 'Temperature',
    co2: 'CO2',
    noData: 'No data',
    legend: 'Heatmap colours',
    outdated: 'Outdated',
  },
  panel: {
    close: 'Close',
    navigate: 'Navigate here',
    co2: 'CO₂',
    temperature: 'Temperature',
    unknown: '–',
    noData: 'No data for room',
    outdated: 'Outdated: no new reading for more than 5 minutes',
    // Temporary (spec "The info panel shows the time of the last reading, for now")
    lastReading: 'Last reading',
  },
  status: {
    green: 'Good',
    yellow: 'Elevated',
    red: 'High',
  } satisfies Record<Co2Status, string>,
  navigation: {
    toggle: 'Navigate to a room',
    close: 'Close navigation',
    searchPlaceholder: 'Search room (e.g. 105)…',
    go: 'Go',
    addStop: 'Add stop',
    // "Add stop" in the phone layout (spec model3d/phone-layout)
    addStopShort: '+ Stop',
    removeStop: 'X',
    removeStopNamed: (room: string) => `Remove ${room}`,
    editStop: 'Edit',
    editStopNamed: (room: string) => `Edit ${room}`,
    saveStop: 'Save',
    saveStopShort: '✓ Save',
    stopLimit: (max: number) => `Max. ${max} stops`,
    stopLimitHint: 'Tap Go to start.',
    clear: 'Clear',
    nextStep: 'Next step ↑',
    previousStep: 'Previous step ↓',
    notFound: (room: string) => `Room ${room} not found.`,
    mixedGym: 'A route cannot mix the gym with the rest of the building.',
    print: 'Print route',
    // The route sheet's arrows in the phone layout (spec model3d/phone-layout)
    collapseSheet: 'Hide route steps',
    expandSheet: 'Show route steps',
  },
  // The QR code popup of larger screens (spec model3d/route-qr-code)
  qr: {
    expand: '◂ QR',
    expandLabel: 'Show QR code to open this on a phone',
    collapseLabel: 'Hide QR code',
    hintStart: 'Scan with your phone to open the 3D explorer.',
    hintRoute: 'Scan with your phone to open this route.',
    codeLabel: (url: string) => `QR code for ${url}`,
  },
  routePrint: {
    title: (room: string) => `Route to ${room}`,
    start: 'Start at the entrance.',
    arrival: (room: string) => `Arrive at ${room}.`,
  },
  routeMarker: {
    start: 'Start (entrance)',
    turnLeft: '↰ Left',
    turnRight: '↱ Right',
    stairsUp: (floor: string) => `⬆ Stairs to ${floor}`,
    stairsDown: (floor: string) => `⬇ Stairs to ${floor}`,
    stopArrival: (room: string) => `📍 Arrive at ${room}`,
    stopDeparture: (room: string) => `🚪 Depart from ${room}`,
  },
};
