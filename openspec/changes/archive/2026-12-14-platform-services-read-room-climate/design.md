## Context

Mosquitto has an anonymous listener (9001) with read-only access to `leoiot/room-climate/#` (`leoiot-platform/broker/mosquitto.conf`); the host nginx forwards `/mqtt` to it with `limit_conn mqtt_per_client 20` (`leoiot-platform/proxy/nginx.conf`). Nothing in either distinguishes a browser from any other client.

## Goals / Non-Goals

**Goals:** make the contract say what already works, so a service may depend on it.

**Non-Goals:** new accounts, new topics, any configuration change.

## Decisions

- **Services use the public path, not their own account.** The data is public already; a second, internal read path would need a password kept on vm23 and an ACL entry, for no gain. Alternative (an account on `mosquitto:1883`) kept for a service that one day needs more than this listener allows.
- **Same rights, no special case.** The service gets exactly what a browser gets, so the broker's ACL stays as it is.

## Risks / Trade-offs

- [A service's connection counts against the per-address limit of the proxy] → one connection per service; the limit is 20.
- [The public path goes through the proxy, so a service on vm23 connects to its own public host name] → accepted; the alternative is an account (see above).
