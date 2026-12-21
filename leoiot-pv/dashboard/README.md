# PV-Dashboard

Ansichten Tag, Woche, Monat und Jahr der PV-Anlage unter `/pv/`, zum Nachschlagen und Vergleichen am eigenen Gerät. Spec: `openspec/changes/pv-dashboard/`.

## Voraussetzungen

Node 22, dann `npm ci`.

## Starten gegen einen lokalen Stack

```
npm run dev
```

Danach `http://localhost:8089/pv/` öffnen. Der Server reicht `/pv/api/query` an die InfluxDB (`http://localhost:8086`) und `/pv/ws` an die Bridge (`ws://localhost:8090`) weiter. Den Token liest er aus der Datei `.env.local` (nicht versioniert, nie committen) oder aus der Umgebung. Sie enthält eine Zeile `DASHBOARD_INFLUX_TOKEN=` und dahinter den eigenen Lese-Token. Optional lassen sich die Ziele mit `DASHBOARD_INFLUX_URL` und `DASHBOARD_WS_URL` ändern. Diese drei Variablen gelten nur für `npm run dev` und `npm run preview`.

## Starten im Container

Im Ordner `leoiot-pv/` `.env.example` nach `.env` kopieren, den Lese-Token als `KIOSK_INFLUX_TOKEN` eintragen und `docker compose up -d --build dashboard` ausführen. Das Image baut das Dashboard und liefert es mit nginx auf Port 8089 aus (`Dockerfile`, `nginx/dashboard.conf.template`). `compose.yaml` gibt den Token aus `KIOSK_INFLUX_TOKEN` als `DASHBOARD_INFLUX_TOKEN` in den Container; in `leoiot-pv/.env` wird `DASHBOARD_INFLUX_TOKEN` nicht gesetzt. Der nginx reicht `POST /pv/api/query` mit diesem Token an die InfluxDB weiter und `/pv/ws` an die Bridge. Der Browser bekommt den Token nie zu sehen.

## Tests und Build

- `npm test` führt die Tests aus.
- `npm run build` prüft die Typen und baut das Dashboard nach `dist/`.
