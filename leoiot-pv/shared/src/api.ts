// Zugriff auf den Proxy einer Oberfläche (kein Token im Browser). Der Pfad der Oberfläche
// (`base`, z. B. import.meta.env.BASE_URL) kommt vom Aufrufer, shared liest keine Vite-Umgebung.

/** Schickt eine Flux-Abfrage an den Proxy unter `base` und liefert die CSV-Antwort. */
export async function queryInflux(
  flux: string,
  base: string,
  timeoutMs: number,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const response = await fetchFn(base + 'api/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/vnd.flux', Accept: 'application/csv' },
    body: flux,
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.text();
}

/**
 * Adressen des Live-Kanals, passend zum Protokoll der Seite. Zuerst der Pfad der Oberfläche,
 * danach `/ws`: ein vorgeschalteter nginx reicht unter dem Unterpfad nicht immer WebSockets weiter.
 */
export function liveUrls(loc: { protocol: string; host: string }, base: string): string[] {
  const origin = (loc.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + loc.host;
  return [...new Set([origin + base + 'ws', origin + '/ws'])];
}
