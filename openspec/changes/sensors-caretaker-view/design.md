# Design

## Context

- The dashboard is a static Vite page behind the nginx of its container. The browser sends Flux to `POST /sensors/api/query`, where nginx adds a read-only token; there is no server code of our own. Three views exist, chosen in `src/main.ts` by the address.
- That query address and the live channel need no login and answer any read query. Hiding a page therefore does not hide the readings behind it (D5).
- One real box exists (`nili3`, room 105). The other rooms are fed by the demo, whose model contains no open window, so it can neither prove nor tune the rules.
- `nili3` loses most readings between about 8:00 and 13:00 on school days. The rules must live with gaps.

### What the readings of room 105 show

10-minute means, 21 November to 21 December 2026:

| Rule | Found | Remark |
|---|---|---|
| After 16:00, fall of at least 1 °C per hour | 26 on 15 days | Mostly the room cooling after people leave; the room is often used until about 22:00 |
| CO₂ near its lowest value, fall of at least 1.0 °C in 30 min (**chosen**) | 13, each 10 to 70 min | All on school days between 7:50 and 20:20, none overnight or on a weekend |

- The chosen rule is not sensitive to its limit: 0.6, 0.8, 1.0 and 1.5 °C find 14, 13, 13 and 12.
- On Sunday 22 November the readings paused for a few minutes, came back 0.8 °C warmer and drifted back, which looks like a restart of the box. Limits of 0.6 and 0.8 °C reported that as a window open for 12 hours; the comparison with the level before (D2) removes it at every limit.
- **Nobody recorded when a window was really open.** The 13 events look like airing, but this is not proven, and no window was left open overnight in this month. Task 1.1 closes that gap.
- Four empty stretches of more than 48 hours had lowest temperatures of 20.9, 21.1, 21.4 and 22.6 °C (the last one up to the airing on Monday morning).
- No school morning was below 19 °C (lowest 19.2 °C). The two-hour mean was above 25 °C on 8 days.

## Goals / Non-Goals

**Goals:** few entries that are right; every rule a pure function that can be tested with recorded readings; no new service to run; ready for 107 measured rooms.

**Non-Goals:** a history of findings, notifications, protection of the raw readings, a holiday calendar.

## Decisions

**D1. Compute in the browser when the page is open.** Same pattern as the other views, no new container, account or topic.
- *Alternative: a service that evaluates all rooms continuously and publishes findings.* Needed as soon as there are messages, a history or findings in the 3D explorer. It would need an interface in `platform/data-contract` first. The rules (D2) stay free of DOM and network so that they can move there unchanged.

**D2. Rules in `src/core/caretaker.ts`,** pure functions over the 10-minute means of one room and a time. All limits are named constants at the top of the file.
- *Lowest CO₂ of the room instead of a fixed 450 ppm:* the CO₂ sensors drift, and a box that reads 550 ppm in fresh air would otherwise never count as empty.
- *Window rule:* `co2 ≤ low + 50` and `max(T of the last 30 min) − T ≥ 1.0`, and `mean(T of 60 to 120 min before) − T ≥ 0.5` where such readings exist (the restart guard). One rule covers both cases, a room that was empty before and one that was just left: with an open window the CO₂ is near its lowest value while the temperature is still falling, with closed windows it takes about two hours, and by then the fast cooling is over.
- *Staying listed:* the page walks through the last 72 hours from the start each time instead of storing a state. 72 hours reach from Friday afternoon to Monday morning. The result is the same for everyone and survives a reload.
- *Unused rooms from CO₂ instead of a calendar:* also covers holidays, which the system does not know.
- *Limits 19 and 25 °C* are the ones of the temperature lamp (`PRODUCT.md`, § 28 B-AStV). 21 °C for the empty room is our own choice; the school's set-back temperature is not known.

**D3. Three queries, only `source = sensor`:** 10-minute means of `co2` and `temperature` for 72 hours; hourly means for seven days (lowest CO₂, last use, empty stretch); the latest reading per room and source (exists as `roomsLatestQuery()`, also gives the number of simulated rooms). Every five minutes the last 30 minutes are fetched again and merged, the other two are repeated. The 72-hour query for all 107 rooms of today took 0.45 s and 2.7 MB on vm23.

**D4. A page of its own.** `caretaker/index.html` as a second Vite input, so that nginx can protect a path; a query parameter like `?kiosk` cannot be protected separately. It shares tokens, i18n, formatting and the query client with the other views. Order and wording carry the meaning; colour follows `DESIGN.md`. An entry is one link with room, finding and evidence, at least 44 px high.

**D5. Login with HTTP Basic in the container's nginx.** `location /sensors/caretaker/` with `auth_basic`; the platform proxy already ends TLS and passes the header on. The user name and hash come from an optional `env_file` outside the checkout, like the collector's; the start script writes them to the file nginx reads. If the variable is empty or not of the form `name:hash`, no file is written: nginx still asks for a login (401) and refuses every one (403). The start script has to be executable, otherwise the nginx image skips it; it was not until this change.
- *What it protects:* the ready-made list of rooms with an open window. *What it does not:* the readings. Someone with technical knowledge can apply the rule to `/sensors/api/query`. Closing that would take the room climate away from students and teachers, against the purpose of the dashboard.
- *Alternative: school accounts.* Better for several people, but needs an identity service nobody runs for LeoIoT.
- *Alternative: no login.* Rejected: a public list of open windows in empty rooms is an invitation.

**D6. No smoke route.** The deployment check expects a 2xx answer and must not know the password. The refusal without login is checked by hand after the release (task 5.3).

## Risks / Trade-offs

- [The rules are tuned on one room] → limits are constants; review after the window test (1.1) and again when more boxes are installed.
- [A tilted window cools slowly and is missed] → the window test includes it; the empty state never says that all windows are closed.
- [The box hangs next to the window and exaggerates the fall: 22 to 16 °C and back to 20 °C within an hour on 10 December] → the rule uses the fall, not the absolute value; note the position of each box when more are installed.
- [Gaps during lessons put room 105 under "no statement possible" on many mornings] → correct and useful; the cause is handled in the box firmware, not here.
- [Rooms warmed by the sun or by neighbours are listed as "stayed warm"] → worded as a hint to check, not as a fault.
- [One shared password] → acceptable for one page that only shows; it can be changed on vm23 without a release, by recreating the container (`docker compose up -d dashboard`; a plain restart keeps the old value).

## Migration Plan

1. Release the page without a login set up: it refuses everyone, everything else is unchanged.
2. Elias Pointinger creates the login file on vm23 and recreates the dashboard container.
3. Rollback: empty the variable (page closed) or revert the merge. No stored data is involved.

## Open Questions

- Can the facility manager change the heating times? If not, "stayed warm while empty" is still correct but should be read by someone else.
- Which set-back temperature does the school use? It would replace the 21 °C constant.
