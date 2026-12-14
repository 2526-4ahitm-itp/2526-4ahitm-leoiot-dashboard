// When the phone layout applies (spec model3d/phone-layout): narrow portrait
// or low landscape viewports. styles.css repeats this query in its one phone
// `@media` block, since CSS cannot import it; change both together.

export const PHONE_QUERY = '(max-width: 600px), (max-height: 500px)';

type MatchMedia = (query: string) => Pick<MediaQueryList, 'matches' | 'addEventListener'>;

/** Whether the phone layout applies right now. */
export function isPhone(matchMedia: MatchMedia = window.matchMedia.bind(window)): boolean {
  return matchMedia(PHONE_QUERY).matches;
}

/** Calls `listener` whenever the phone layout starts or stops applying, e.g. on rotation; returns the current state. */
export function watchPhone(listener: (phone: boolean) => void, matchMedia: MatchMedia = window.matchMedia.bind(window)): boolean {
  const query = matchMedia(PHONE_QUERY);
  query.addEventListener('change', (e) => listener(e.matches));
  return query.matches;
}
