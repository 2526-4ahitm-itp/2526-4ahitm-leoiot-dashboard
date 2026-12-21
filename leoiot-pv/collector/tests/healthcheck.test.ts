import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'healthcheck.mjs');
const dir = mkdtempSync(join(tmpdir(), 'collector-health-'));

/** Startet den Healthcheck mit der Health-Datei und liefert den Exit-Code. */
function run(file: string): number | null {
  return spawnSync(process.execPath, [script], {
    env: { ...process.env, COLLECTOR_HEALTH_FILE: file },
  }).status;
}

function healthFile(name: string, content: string): string {
  const file = join(dir, name);
  writeFileSync(file, content);
  return file;
}

describe('Healthcheck', () => {
  it('ist gesund, wenn die letzte Lieferung 1 Minute her ist', () => {
    expect(run(healthFile('frisch', String(Date.now() - 60_000)))).toBe(0);
  });

  it('ist ungesund, wenn die letzte Lieferung 6 Minuten her ist', () => {
    expect(run(healthFile('alt', String(Date.now() - 6 * 60_000)))).toBe(1);
  });

  it('ist ungesund, wenn die Health-Datei fehlt', () => {
    expect(run(join(dir, 'fehlt'))).toBe(1);
  });

  it('ist ungesund, wenn die Health-Datei keine Zahl enthält', () => {
    expect(run(healthFile('kaputt', 'keine-zahl'))).toBe(1);
  });
});
