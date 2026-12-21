// Zugriff auf den Proxy des Dashboards (kein Token im Browser). Die Umsetzung liegt in shared.
import { liveUrls as sharedLiveUrls, queryInflux as sharedQueryInflux } from '@leoiot-pv/shared/api';

/** Schickt eine Flux-Abfrage an den Proxy des Dashboards und liefert die CSV-Antwort. */
export function queryInflux(
  flux: string,
  fetchFn: typeof fetch = fetch,
  base: string = import.meta.env.BASE_URL,
): Promise<string> {
  return sharedQueryInflux(flux, base, 15000, fetchFn);
}

/** Adressen des Live-Kanals: zuerst der Pfad des Dashboards, danach `/ws`. */
export function liveUrls(loc: { protocol: string; host: string }, base: string = import.meta.env.BASE_URL): string[] {
  return sharedLiveUrls(loc, base);
}
