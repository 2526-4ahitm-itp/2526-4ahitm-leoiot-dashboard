---
title: KI-Assistenten
description: Den 3D-Gebäudeexplorer von LeoIoT mit Claude, ChatGPT oder Gemini nutzen.
sidebar:
  order: 25
---

Der 3D-Gebäudeexplorer hat einen MCP-Server (Model Context Protocol, der Standard, über den KI-Assistenten eigene Werkzeuge einbinden). Wer ihn einmal in seinem Assistenten hinzufügt, kann dort nach dem Raumklima und nach dem Weg zu einem Raum fragen. Der Server ist öffentlich, braucht kein Login und liest nur: Über ihn lässt sich nichts ändern.

Man braucht zwei Dinge; beide lassen sich mit dem Knopf rechts kopieren:

**Adresse**

```text
https://vm23.htl-leonding.ac.at/3d/mcp
```

**Name** (frei wählbar)

```text
LeoIoT 3D
```

Keine Authentifizierung: alle Felder für OAuth oder API-Schlüssel leer lassen.

## Am Handy?

Der Server wird einmal eingerichtet, danach stellt man einfach seine Fragen. Wo das Einrichten geht:

| App | Einrichten am Handy | Einrichten am Computer |
|---|---|---|
| Claude | ja, in der Claude-App | ja |
| ChatGPT | nein, nicht in der ChatGPT-App | ja, auf chatgpt.com im Browser |
| Gemini | nur mit einem Umweg: gemini.google.com im Browser des Handys öffnen und im Browsermenü **Desktop-Website** einschalten (die Seite ist für große Bildschirme gemacht) | ja, auf gemini.google.com im Browser |

Die Schritte und Screenshots unten zeigen den Browser am Computer.

## Claude

1. In der Seitenleiste links auf **Plugins** klicken.

   ![Seitenleiste von Claude mit Plugins](../../../assets/ai-assistants/claude-1.png)

2. Rechts oben auf **Add** klicken.

   ![Der Knopf Add auf der Seite Plugins](../../../assets/ai-assistants/claude-2.png)

3. **Add custom connector** wählen.

   ![Das Menü Add mit Add custom connector](../../../assets/ai-assistants/claude-3.png)

4. Die Adresse als **Server URL** einfügen. Claude trägt den Namen **LeoIoT 3D** selbst ein und erkennt **No sign-in**. Auf **Add** klicken.

   ![Das ausgefüllte Formular Add custom connector](../../../assets/ai-assistants/claude-4.png)

5. In einem neuen Chat die [Testfrage](#prüfen-ob-es-funktioniert) stellen. „Used LeoIoT 3D“ über der Antwort zeigt, dass Claude den Server gefragt hat.

   ![Antwort von Claude zu Raum 105 mit „Used LeoIoT 3D“](../../../assets/ai-assistants/claude-5.png)

Mit dem kostenlosen Plan ist ein eigener Connector möglich; in Team- und Enterprise-Organisationen dürfen nur Owner Connectoren hinzufügen.

## ChatGPT

1. In der Seitenleiste links auf **Plugins** klicken.

   ![Seitenleiste von ChatGPT mit Plugins](../../../assets/ai-assistants/chatgpt-1.png)

2. Rechts oben auf **Add** klicken.

   ![Der Knopf Add auf der Seite Plugins](../../../assets/ai-assistants/chatgpt-2.png)

3. **Add custom MCP server** wählen.

   ![Das Menü Add mit Add custom MCP server](../../../assets/ai-assistants/chatgpt-3.png)

4. Das Formular ausfüllen:
   - **Name**: den Namen von oben einfügen.
   - **Connection**: **Server URL** gewählt lassen und die Adresse einfügen.
   - **Authentication**: **No authentication**.
   - **I understand and want to continue** anhaken, dann auf **Create as a plugin** klicken.

   ![Das ausgefüllte Formular Add custom MCP server](../../../assets/ai-assistants/chatgpt-4.png)

5. Auf **Connect** klicken.

   ![Der Dialog mit dem Knopf Connect](../../../assets/ai-assistants/chatgpt-5.png)

6. In einem neuen Chat die [Testfrage](#prüfen-ob-es-funktioniert) stellen.

   ![Antwort von ChatGPT zu Raum 105 mit Live-Werten und dem Link in den Explorer](../../../assets/ai-assistants/chatgpt-6.png)

Funktioniert mit dem kostenlosen Plan.

## Gemini

1. Auf [gemini.google.com](https://gemini.google.com) das Einstellungsmenü öffnen und auf **Developer Mode** klicken.

   ![Einstellungsmenü von Gemini mit Developer Mode](../../../assets/ai-assistants/gemini-1.png)

2. In **Choose an app** auf **Create new** klicken.

   ![Der Dialog Choose an app mit Create new](../../../assets/ai-assistants/gemini-2.png)

3. Die Adresse als **MCP server URL** einfügen und auf **Next** klicken.

   ![Der Dialog Connect to an MCP server mit der Adresse](../../../assets/ai-assistants/gemini-3.png)

4. Gemini zeigt den Namen **LeoIoT 3D** und die vier Aktionen des Servers. Auf **Connect** klicken.

   ![Der Dialog Save your custom app mit den vier Aktionen](../../../assets/ai-assistants/gemini-4.png)

5. In einem neuen Chat die [Testfrage](#prüfen-ob-es-funktioniert) stellen und **LeoIoT darin nennen**, zum Beispiel „Wie ist die Luft in Raum 105? Nutze LeoIoT.“ Ohne das weiß Gemini unter Umständen nicht, dass mit „Raum 105“ ein Raum der Schule gemeint ist, und antwortet, ohne den Server zu fragen.

   ![Antwort von Gemini zu Raum 105 mit Werten, Link und Weg](../../../assets/ai-assistants/gemini-5.png)

Funktioniert mit dem kostenlosen Plan, auch in Österreich. Ohne Entwicklermodus gibt es die Möglichkeit nicht.

## Prüfen, ob es funktioniert

Den Assistenten fragen:

```text
Wie ist die Luft in Raum 105?
```

Eine Antwort, die wirklich vom Server kommt, sieht etwa so aus (die Werte ändern sich laufend):

> Raum 105 (1. Stock): CO₂ 1494 ppm, **hoch**, 24,8 °C, gemessen um 11:34 Uhr Schulzeit.
> [Raum 105 im 3D-Explorer öffnen](https://vm23.htl-leonding.ac.at/3d/?room=105)

Sie enthält alle vier: den CO₂-Wert **mit Bewertung** (gut, erhöht oder hoch), die Temperatur, den **Messzeitpunkt** und einen **Link in den 3D-Explorer**. Fehlen Zeitpunkt oder Link, hat der Assistent den Server nicht gefragt und die Antwort erfunden. Dann den Server in der Frage nennen („… Nutze LeoIoT.“), prüfen, ob er in diesem Chat eingeschaltet ist (meist unter dem **+** oder dem Werkzeug-Knopf des Eingabefelds), und noch einmal fragen.

## Was man fragen kann

| Frage, zum Beispiel | Antwort |
|---|---|
| „Welche Räume enthalten 20?“ | passende Räume mit Stockwerk |
| „Wie ist die Luft in Raum 105?“ | aktueller CO₂-Wert mit Bewertung, Temperatur, Messzeitpunkt, ob der Wert veraltet ist |
| „Welche Räume haben mehr als 600 ppm CO₂?“ | passende Räume mit ihren Werten, höchste oder niedrigste zuerst; geht auch mit Temperatur |
| „Wie komme ich zu Raum 203?“ | der Weg vom Eingang, Stockwerk für Stockwerk |

Jede Antwort zu einem Raum enthält einen Link in den 3D-Explorer. Der Link einer Wegbeschreibung startet dort gleich die Navigation. Die Werte sind live: Wer zweimal fragt, bekommt den jeweils aktuellen Messwert.

## Gut zu wissen

- Schritte und Screenshots vom 15.12.2026; zuerst getestet am 14.12.2026 mit Claude Pro, ChatGPT Free und Gemini Free. Die Anbieter ändern Menüs und Pläne oft; heißt ein Menüpunkt anders, hilft die Suche in den Einstellungen (zum Beispiel nach „Connector“ oder „MCP“).
- Die Assistenten verbinden sich aus der Cloud ihres Anbieters. Der Server bekommt nur die Werkzeugaufrufe (etwa eine Raumnummer), nicht das Gespräch.
- Alle Nutzer teilen sich ein Limit von 600 Anfragen pro Minute. Darüber antwortet der Server kurz mit „zu viele Anfragen“ (429); dann einfach etwas später noch einmal fragen.
- Ob der Server läuft und Live-Daten bekommt, zeigt `https://vm23.htl-leonding.ac.at/3d/mcp/healthz` (`ok` und `broker: connected`).
- Technische Details (Werkzeuge, Betrieb, lokales Testen): `leoiot-3d/README.md`, Abschnitt „AI assistants (MCP)“.
