---
title: KI-Assistenten
description: Den 3D-Gebäudeexplorer von LeoIoT mit Claude, ChatGPT oder Gemini nutzen.
sidebar:
  order: 25
---

Der 3D-Gebäudeexplorer hat einen MCP-Server (Model Context Protocol, der Standard, über den KI-Assistenten eigene Werkzeuge einbinden). Wer ihn in seinem Assistenten hinzufügt, kann dort nach dem Raumklima und nach dem Weg zu einem Raum fragen. Der Server ist öffentlich, braucht kein Login und liest nur: Über ihn lässt sich nichts ändern.

| | |
|---|---|
| Adresse | `https://vm23.htl-leonding.ac.at/3d/mcp` |
| Authentifizierung | keine (kein OAuth, kein API-Schlüssel) |
| Name (frei wählbar) | `LeoIoT 3D` |

## Was man fragen kann

| Frage, zum Beispiel | Antwort |
|---|---|
| „Welche Räume enthalten 20?“ | passende Räume mit Stockwerk |
| „Wie ist die Luft in Raum 105?“ | aktueller CO₂-Wert mit Bewertung, Temperatur, Messzeitpunkt, ob der Wert veraltet ist |
| „Welche Räume haben mehr als 600 ppm CO₂?“ | passende Räume mit ihren Werten, höchste oder niedrigste zuerst; geht auch mit Temperatur |
| „Wie komme ich zu Raum 203?“ | der Weg vom Eingang, Stockwerk für Stockwerk |

Jede Antwort zu einem Raum enthält einen Link in den 3D-Explorer. Der Link einer Wegbeschreibung startet dort gleich die Navigation. Die Werte sind live: Wer zweimal fragt, bekommt den jeweils aktuellen Messwert.

## Claude

1. Auf [claude.ai](https://claude.ai) oder in der Desktop-App **Einstellungen → Plugins** öffnen.
2. Einen eigenen Connector (Custom Connector) hinzufügen.
3. Name und Adresse von oben eintragen; Felder für OAuth leer lassen.
4. Im Chat eine der Fragen oben stellen.

Mit dem kostenlosen Plan ist ein eigener Connector möglich; in Team- und Enterprise-Organisationen dürfen nur Owner Connectoren hinzufügen.

## ChatGPT

1. Auf [chatgpt.com](https://chatgpt.com) **Plugins** öffnen.
2. **Hinzufügen → Eigenen MCP-Server hinzufügen** (Add custom MCP server) wählen.
3. Name und Adresse von oben eintragen, Authentifizierung: keine.
4. Im Chat eine der Fragen oben stellen.

Funktioniert mit dem kostenlosen Plan.

## Gemini

1. Auf [gemini.google.com](https://gemini.google.com) den **Entwicklermodus** einschalten.
2. Eine neue eigene App (MCP-Server) erstellen.
3. Adresse von oben eintragen, Authentifizierung: keine.
4. Im Chat eine der Fragen oben stellen.

Funktioniert mit dem kostenlosen Plan, auch in Österreich. Ohne Entwicklermodus gibt es die Möglichkeit nicht.

## Gut zu wissen

- Getestet am 14.12.2026 mit Claude Pro, ChatGPT Free und Gemini Free. Die Anbieter ändern Menüs und Pläne oft; heißt ein Menüpunkt anders, hilft die Suche in den Einstellungen (zum Beispiel nach „Connector“ oder „MCP“).
- Die Assistenten verbinden sich aus der Cloud ihres Anbieters. Der Server bekommt nur die Werkzeugaufrufe (etwa eine Raumnummer), nicht das Gespräch.
- Alle Nutzer teilen sich ein Limit von 600 Anfragen pro Minute. Darüber antwortet der Server kurz mit „zu viele Anfragen“ (429); dann einfach etwas später noch einmal fragen.
- Ob der Server läuft und Live-Daten bekommt, zeigt `https://vm23.htl-leonding.ac.at/3d/mcp/healthz` (`ok` und `broker: connected`).
- Technische Details (Werkzeuge, Betrieb, lokales Testen): `leoiot-3d/README.md`, Abschnitt „AI assistants (MCP)“.
