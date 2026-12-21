# leoiot-sensors

New sensor ingestion and room-climate views (CO₂, temperature and humidity per room).

| | |
|---|---|
| **Owning team** | Sensoren — Elias Pointinger (project lead) |
| **Status** | Collector and room-climate dashboard live on vm23 at `/sensors/` (box `nili3`, room 105); specs in `openspec/specs/sensors/` |
| **Spec group** | `openspec/specs/sensors/` |

## Layout

- `collector/`: the collector (Node 22, TypeScript, Vitest, `mqtt`). It reads the devices of its mapping `collector/devices.json` (today `nili3` in room `105`), stores every reading in `room_climate` and publishes the room's retained live message, both as `platform/data-contract` specifies.
- `dashboard/`: the web dashboard. `/sensors/` is the room list (every room with live data, grouped by floor); `/sensors/?room=<id>` is the page of one room, with a room choice in the header and a link to the room in the 3D explorer.
- `firmware/`: the ESPHome firmware of the sensor box `nili3` (`firmware/nili-ldr/`), with its README and a `secrets.yaml.example`; credentials are never committed. Specified in `openspec/specs/sensors/box-firmware/`.
- `compose.yaml`: the Compose project `leoiot-sensors`. It holds the collector; the dashboard service is added with the dashboard.
- `.env.example`: names of the variables of the unit, without values.
- `PRODUCT.md`, `.impeccable/surfaces/dashboard.md`: product facts and the design direction of the coming dashboard.

`demo/`: **DEMO, not permanent.** Generated readings for every room of the 3D model, off unless `COMPOSE_PROFILES=demo` is set in `.env`; see `demo/README.md` (it also describes how to remove it).

Each application is its own folder with its own `package.json` and `Dockerfile`; there is no workspace.

## Hallway display

`https://vm23.htl-leonding.ac.at/sensors/?kiosk` is a full-screen view for a TV in a corridor: the school-wide counts, a clock, the floors one after the other and a column with every room that needs airing. It has no controls and reloads itself every night at 03:30.

Options in the address (combine them with `&`):

| Option | Values | Default |
|---|---|---|
| `floor` | `U`, `E`, `1`, `2`, `T`, `other`: only that floor is paged (the counts and the attention column still cover the school) | all floors |
| `lang` | `de`, `en` | `de` |
| `theme` | `dark`, `light` | `dark` |
| `seconds` | page time, 5 to 120 | `15` |

Example: `/sensors/?kiosk&floor=E&lang=en&theme=light&seconds=30`. The display ignores the language and theme saved in the browser and stores nothing.

To run a screen, start a browser in kiosk mode on the address, for example on a Raspberry Pi or a small PC:

```
chromium --kiosk --noerrdialogs --disable-infobars https://vm23.htl-leonding.ac.at/sensors/?kiosk
```

Set the TV to 1920 × 1080 (other landscape sizes scale), switch off its overscan or picture-size "zoom" so that the edges are not cut off, and disable the screen saver and screen blanking of the computer.

## Caretaker page

`https://vm23.htl-leonding.ac.at/sensors/caretaker/` ("Hausdienst") lists the rooms the facility manager should look at: windows that are probably open, rooms that are too cold or too warm, rooms that stay warm although they are empty, and boxes that send nothing. It needs a login. It is not linked from the public pages. The rules are in `dashboard/src/core/caretaker.ts`, with all limits as constants at the top.

The login is one line `name:hash` in the variable `SENSORS_CARETAKER_LOGIN`. On vm23 it comes from the file named by `SENSORS_CARETAKER_ENV_FILE` in `compose.yaml` (default `/home/solmqadmin/leoiot-host-secrets/sensors-caretaker.env`), outside the checkout. Without it the page refuses everyone; the rest of the dashboard is not affected.

To set or change the password, make a hash on vm23 (it asks for the password and does not show it):

```bash
openssl passwd -6
```

Put it into the file, in single quotes so that the `$` signs survive, and make the file readable for its owner only (`chmod 600`):

```
SENSORS_CARETAKER_LOGIN='hausdienst:<hash>'
```

Then recreate the container in `leoiot-sensors/` (a plain restart keeps the old value):

```bash
docker compose up -d dashboard
```

Choose a long password: nginx does not limit the number of attempts. The login protects the list only. The readings behind it can be queried without a login, as before.

## Dependency rule

This sub-project may depend only on the interfaces specified in the `platform` spec group (`openspec/specs/platform/`). It must not import, copy or mount anything from `legacy/` or from a sibling sub-project. Legacy logic is re-specified and re-implemented, never referenced.

## Replaces from `legacy/`

- `legacy/sensorbox/nili-ldr/` (now `firmware/nili-ldr/`); the rest of `legacy/sensorbox/` (`s3-mini-oled/`, `blinking-leds/`, `original-config/`) stays in `legacy/` as reference
- `legacy/fake-sensors/`
- `legacy/backend/sensor-data-generator/`
- the sensor views of `legacy/dashboard-v2/`

## Tests and build

Collector, Node 22 (Node 26 runs it too):

```
cd leoiot-sensors/collector
npm ci
npm test
npm run build
```

`npm test` needs no network and no Docker: it uses a fake MQTT client, a fake InfluxDB over HTTP and a fake clock. CI runs exactly this.

Image and Compose file as CI checks them, from the repository root:

```
.github/ci/image-build.sh leoiot-sensors/collector
env=$(mktemp); sed -E 's/^([A-Za-z_][A-Za-z0-9_]*)=$/\1=ci-placeholder/' leoiot-sensors/.env.example > "$env"
docker compose -f leoiot-sensors/compose.yaml --env-file "$env" config -q
```

## Integration tests (Docker)

```
cd leoiot-sensors/collector
npm ci
npm run test:integration
```

This starts a throwaway Mosquitto 2.1 and InfluxDB 2.7 in Docker on free ports of `127.0.0.1` (accounts, ACL and test token are made up for the run), builds the collector image once, and removes everything afterwards. It takes about a minute. It checks that a message on the legacy simulator topic is not received, that a broker restart is survived, that new subscribers get the retained message, that the container turns unhealthy when the database or the broker is gone for longer than the (shortened) limit, and the whole path against `platform/data-contract`. CI does not run it.

## Run the collector locally

Against a throwaway stack of the same kind. Needs Docker and Node 22 or later; use three terminals, all in `leoiot-sensors/collector`.

Terminal 1, the stack and the collector:

```
npm ci
npm run build
npm run stack:up
set -a; . .dev-stack/collector.env; set +a
npm start
```

Terminal 2, a stand-in for the sensor box `nili3` (five rounds, two seconds apart):

```
set -a; . .dev-stack/collector.env; set +a
npm run stack:publish -- --count 5 --interval 2000
```

Terminal 3, look at the result:

```
set -a; . .dev-stack/collector.env; set +a
curl -s -X POST "$SENSORS_INFLUX_URL/api/v2/query?org=leoiot" -H "Authorization: Token $SENSORS_INFLUX_TOKEN" -H 'Content-Type: application/json' -H 'Accept: application/csv' -d '{"query":"from(bucket: \"server_data\") |> range(start: -1h) |> filter(fn: (r) => r._measurement == \"room_climate\")","type":"flux"}'
docker exec leoiot-sensors-dev-mosquitto mosquitto_sub -u sensors-collector -P "$SENSORS_MQTT_PASSWORD" -t 'leoiot/room-climate/#' -C 1 -v
```

When done, stop the collector with Ctrl-C and remove the stack:

```
npm run stack:down
```

`npm run stack:up` writes the test values (token `test-token-not-secret`, generated passwords) to `collector/.dev-stack/`, which Git ignores. The browser listener of the stack answers at `ws://127.0.0.1:<port>`; the port is in `.dev-stack/stack.json`.

## Run the dashboard locally

`npm run dev` in `leoiot-sensors/dashboard` serves the page at `http://localhost:8092/sensors/` (port 8092 is fixed; Vite exits when it is taken). `vite.config.ts` forwards `POST /sensors/api/query` to the database (adding the token, as the nginx of the image does later) and the WebSocket `/mqtt` to the broker. Three variables of the shell choose the target:

| Variable | Default |
|---|---|
| `SENSORS_DEV_INFLUX_URL` | `http://localhost:8086` |
| `SENSORS_DEV_INFLUX_TOKEN` | none: the database then answers 401 |
| `SENSORS_DEV_MQTT_WS_URL` | `ws://localhost:9001` |

Against the local stack of the collector (see "Run the collector locally": stack up, collector running, `npm run stack:publish` run at least once), in a fourth terminal in `leoiot-sensors/dashboard`:

```
npm ci
stack=../collector/.dev-stack/stack.json
export SENSORS_DEV_INFLUX_URL="http://127.0.0.1:$(node -p "require('$stack').influxPort")"
export SENSORS_DEV_INFLUX_TOKEN="$(node -p "require('$stack').influxToken")"
export SENSORS_DEV_MQTT_WS_URL="ws://127.0.0.1:$(node -p "require('$stack').wsPort")"
npm run dev
```

Open `http://localhost:8092/sensors/` for the room list, or `http://localhost:8092/sensors/?room=105`: room 105 shows the values of the last round of `stack:publish`. Stop the dev server with Ctrl-C.

Read-only against vm23, through an SSH tunnel. On vm23, InfluxDB answers on port 8086 of the host (`/influx/` of `leoiot-platform/proxy/nginx.conf`) and the browser listener of the broker on `127.0.0.1:9001` (`leoiot-platform/compose.yaml`). Forward them to free local ports, so that they do not clash with a local stack:

```
ssh -N -L 18086:127.0.0.1:8086 -L 19001:127.0.0.1:9001 <user>@vm23.htl-leonding.ac.at
```

In a second terminal, in `leoiot-sensors/dashboard`:

```
export SENSORS_DEV_INFLUX_URL=http://127.0.0.1:18086
export SENSORS_DEV_MQTT_WS_URL=ws://127.0.0.1:19001
read -rs SENSORS_DEV_INFLUX_TOKEN && export SENSORS_DEV_INFLUX_TOKEN
npm run dev
```

The token must be a read-only token of the database, typed or supplied from the environment of your shell; never write it into a file of the repository, and never use a write token. The browser listener of the broker is read-only by its access rules (`leoiot-platform/broker/acl-websocket`).

## Device mapping

`collector/devices.json` lists the devices the collector reads. Per device: `device`, `room`, `source` (`sensor` or `simulated`) and the topics it delivers on, exact topics only (no `+`, no `#`, nothing empty):

- `topics`: per quantity (`co2`, `temperature`, `humidity`) the topic that carries it as a plain number. The value is stored at the time of receipt.
- `readings` (optional, may replace `topics`): one topic that carries whole readings as JSON objects, `{"t": <ms since epoch>, "co2": 868, "temperature": 22.4, "humidity": 47}`. Any non-empty subset of the three quantities is fine; unknown fields are ignored; each invalid quantity is dropped and logged on its own. One message is one point with all its valid fields. `t` is the time the device measured the reading: it is used when it lies between 24 hours before and 60 seconds after the receipt; later than that the reading is stored at the receipt time, earlier than that it is dropped (both are logged); without `t` the receipt time is used. A resent reading has the same time and so overwrites its point.

A topic belongs to one device and has one meaning: the mapping is rejected when a readings topic is also a quantity topic or is used twice. A reading older than the room's current live message is only stored, never published, so a backlog does not move the live value back. The write buffer's limit (`SENSORS_BUFFER_MAX_AGE_MS`) counts from the time a reading was received, not from its measurement time.

Try a readings topic locally (stack and collector as in "Run the collector locally", but start the collector with a mapping that has the topic):

```
set -a; . .dev-stack/collector.env; set +a
jq '.devices[0].readings = "nili3/readings"' devices.json > .dev-stack/devices-readings.json
SENSORS_DEVICES_FILE=.dev-stack/devices-readings.json npm start
```

Then in the second terminal publish a backlog of the last ten minutes (60 readings measured 10 s apart, sent 100 ms apart), or a reading without `t`:

```
npm run stack:publish -- --readings-topic nili3/readings --age-ms 600000 --count 60 --interval 100
npm run stack:publish -- --readings-topic nili3/readings --no-t --count 1
```

## Collector variables

All settings come from the environment. When a required variable is missing, the collector exits at once with code 1 and names each missing variable; it never prints a credential.

| Variable | Required | Default |
|---|---|---|
| `SENSORS_INFLUX_TOKEN` | yes (write only) | |
| `SENSORS_MQTT_USER`, `SENSORS_MQTT_PASSWORD` | yes | |
| `SENSORS_INFLUX_URL` | no | `http://influxdb:8086` |
| `SENSORS_INFLUX_ORG` | no | `leoiot` |
| `SENSORS_INFLUX_BUCKET` | no | `server_data` |
| `SENSORS_MQTT_URL` | no | `mqtt://mosquitto:1883` |
| `SENSORS_DEVICES_FILE` | no | the bundled `collector/devices.json` |
| `SENSORS_HEALTH_FILE` | no | `/tmp/collector-health.json` |
| `SENSORS_FLUSH_INTERVAL_MS` | no | `2000` (batch interval of database writes) |
| `SENSORS_BUFFER_MAX_AGE_MS` | no | `3600000` (readings kept while the database fails) |
| `SENSORS_MQTT_RECONNECT_MS` | no | `5000` |
| `SENSORS_HEALTH_BROKER_DOWN_MS` | no | `120000` (unhealthy when the broker is gone longer) |
| `SENSORS_HEALTH_WRITE_FAIL_MS` | no | `300000` (unhealthy when writes fail longer) |
| `SENSORS_HEALTH_INTERVAL_MS` | no | `5000` (status file is rewritten this often) |

In the container the three required variables come from the file named by `SENSORS_COLLECTOR_ENV_FILE` in `compose.yaml` (on vm23: `/home/solmqadmin/leoiot-host-secrets/sensors-collector.env`, outside the checkout). Never put credentials into the repository.
