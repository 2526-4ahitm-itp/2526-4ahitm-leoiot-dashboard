# leoiot-pv

New PV data collection, PV dashboard and kiosk displays.

| | |
|---|---|
| **Owning team** | PV-Dashboard — Daniel Lettner, Stefan Schachner |
| **Status** | Collector, main kiosk, PV dashboard and second kiosk live on vm23 |
| **Spec group** | `pv` (`openspec/specs/pv/`, so far only `solax-collector`; the other PV specs are still in `openspec/changes/pv-*/`) |

## Layout

- `compose.yaml`: the Compose project `leoiot-pv`
- `.env.example`: template for the local `.env`
- `shared/`: code the kiosk and the dashboard share (energy quantities, Vienna time, database query, number format, live channel), TypeScript sources with their tests
- `kiosk/`: the main kiosk
- `kiosk2/`: the second kiosk, the film "Unser Sonnenjahr" at `/kiosk2/` (change `pv-sonnenjahr-kiosk`, see `kiosk2/README.md`)
- `dashboard/`: the PV dashboard at `/pv/` (change `pv-dashboard`)
- `collector/`: the PV collector for the SolaX cloud (Node, TypeScript, Vitest)

Each application is its own folder with its own `package.json` and `Dockerfile`; there is no workspace. The kiosk is Vite + TypeScript + Vitest, served by an nginx image. It uses `shared/` as a local package (`"@leoiot-pv/shared": "file:../shared"`, imports like `@leoiot-pv/shared/energy`); its image is therefore built with `leoiot-pv/` as the context, which `kiosk/build-context` declares for CI and `compose.yaml` for the deployment. A change in `shared/` makes CI check `shared/` and every app that uses it.

## Dependency rule

This sub-project may depend only on the interfaces specified in the `platform` spec group (`openspec/specs/platform/`). It must not import, copy or mount anything from `legacy/` or from a sibling sub-project. Legacy logic is re-specified and re-implemented, never referenced.

## Tests and running

Tests and build:

```
cd leoiot-pv/shared && npm ci && npm test && npm run build
cd ../kiosk && npm ci && npm test && npm run build
cd ../kiosk2 && npm ci && npm test && npm run build
cd ../dashboard && npm ci && npm test && npm run build
```

Image as CI builds it, from the repository root: `.github/ci/image-build.sh leoiot-pv/kiosk` (or `leoiot-pv/kiosk2`, `leoiot-pv/dashboard`).

Container:

1. `cd leoiot-pv`
2. Copy `.env.example` to `.env` and enter the read token.
3. `docker compose up -d --build`
4. Open `http://localhost:8088/kiosk/`, `http://localhost:8089/pv/` and `http://localhost:8093/kiosk2/`.

`leoiot-platform/compose.yaml` (shared network and broker) and then `legacy/docker-compose.yaml` (InfluxDB and the WebSocket bridge) must be running.

## Variables

- `KIOSK_INFLUX_TOKEN` (required): read token for the bucket `server_data`; the dashboard and the second kiosk use the same token.
- `DASHBOARD_PORT` (optional, default `8089`): host port of the dashboard, bound to `127.0.0.1`.
- `KIOSK_PORT` (optional, default `8088`): host port, bound to `127.0.0.1`.
- `KIOSK2_PORT` (optional, default `8093`): host port of the second kiosk, bound to `127.0.0.1`.
- `PLATFORM_NETWORK` (optional, default `2526-4ahitm-leoiot-dashboard_leoiot`): shared network, created by `leoiot-platform/compose.yaml`.
- `COLLECTOR_*`: settings of the collector, only needed with the profile `collector`; see `collector/README.md`.

## What is live

- Main kiosk at `https://vm23.htl-leonding.ac.at/kiosk/` since 2026-10-13. The former kiosk addresses `/leogreen/`, `/kiosk3/` and `/kiosk4/` redirect permanently to it; the five old kiosks are removed from `legacy/`.
- Collector writing to `server_data` since 2026-10-14.
- PV dashboard at `https://vm23.htl-leonding.ac.at/pv/` since 2026-10-20.
- Second kiosk "Unser Sonnenjahr" at `https://vm23.htl-leonding.ac.at/kiosk2/` since 2026-11-03 (release #149).

## Still in the previous system

- Nothing PV-specific in the code: since #136 (merged 2026-11-03) "PV System" on `/dashboard/` links to `/pv/` and the old PV view is removed. Release and host nginx reload on vm23 are still open in [#128](https://github.com/2526-4ahitm-itp/2526-4ahitm-leoiot-dashboard/issues/128). InfluxDB and the WebSocket bridge still run in `legacy/`.

## Planned

Acceptance of the second kiosk on the real screen, together with the main kiosk (#120, #123).
