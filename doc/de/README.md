<img src="../../admin/objectradar.svg" width="80" alt="Object Radar">

# Object Radar – Dokumentation

**Wo wird dieses Objekt verwendet?** Object Radar zeigt jede Stelle in ioBroker, die eine Objekt-ID nutzt – bevor du ein Gerät löschst, einen Datenpunkt umbenennst oder wenn du einen Fehler suchst. Der Adapter liest nur; ändern kann er nur seine eigene Einstellung, wenn du eine übersprungene Datei künftig auslässt.

[English version](../en/README.md) · [Test-Thread im ioBroker-Forum](https://forum.iobroker.net/topic/85994/test-adapter-object-radar-v0.2.4)

> **Hinweis:** Object Radar ist ein privates Projekt, entwickelt in meiner Freizeit. Es ist kein offizielles ioBroker-Produkt und gehört nicht zur ioBroker GmbH. Nutzung auf eigene Gefahr – ohne Gewährleistung und ohne zugesicherten Support. Fragen und Fehlermeldungen gerne als [GitHub-Issue](https://github.com/smolo-de/ioBroker.objectradar/issues).

## Inhalt

- [Installation und Start](#installation-und-start)
- [Aufbau des Tabs](#aufbau-des-tabs)
- [Objektbaum](#objektbaum)
- [Suche](#suche)
- [Ergebnis lesen](#ergebnis-lesen)
- [Vorschau und Öffnen](#vorschau-und-öffnen)
- [Wo gesucht wird](#wo-gesucht-wird)
- [Mögliche Treffer](#mögliche-treffer)
- [Grenzen](#grenzen)
- [Einstellungen](#einstellungen)
- [Häufige Fragen](#häufige-fragen)

## Installation und Start

**Voraussetzungen:** js-controller ab 7.2.5 und Admin ab 8.1.0. Den Tab können nur Administratoren nutzen (siehe [Häufige Fragen](#häufige-fragen)).

1. Adapter installieren und eine Instanz anlegen.
2. Im Admin links den Menüpunkt **Object Radar** öffnen.
3. In der Mitte des Tabs **Daten aus System auslesen** klicken: Der Adapter liest alle Objekte und die Textdateien der Adapter ein. Im Log steht danach z. B. `Objects read in 2.1 s (25 blocks): 12345 objects, 678 searchable`. Beim Start liest der Adapter nichts und braucht nur wenig Speicher.

    ![Startbild des Tabs: noch nichts eingelesen](../img/de/start.png)

    Während des Einlesens zeigt der Tab, was gerade gelesen wird; **Abbrechen** stoppt es.

    ![Fortschritt beim Einlesen](../img/de/loading.png)

### Installationswege

**1. Aus dem Admin (empfohlen)** – Admin → **Adapter** → nach „Object Radar“ suchen → installieren. Solange der Adapter nur im Repository „latest“ (Beta) steht, muss dieses in den Systemeinstellungen gewählt sein.

**2. Von npm** – Admin → **Adapter** → **Installieren aus eigener URL** (GitHub-Symbol) → Reiter **npm** → `iobroker.objectradar`.

**3. Auf der Kommandozeile**:

```bash
iobroker url iobroker.objectradar   # Paket von npm installieren
iobroker add objectradar           # Instanz anlegen
```

Sobald der Adapter im Repository steht, reicht `iobroker add objectradar`.

**Aktualisieren:** im Admin unter **Adapter**, sobald eine neue Version angezeigt wird. Die Einstellungen der Instanz bleiben erhalten.

## Aufbau des Tabs

| Bereich | Inhalt                                                                                     |
| ------- | ------------------------------------------------------------------------------------------ |
| Links   | Objektbaum mit „Anzeigen ab“, Filter, Wertsuche und Favoriten                              |
| Oben    | Suchfeld für die Objekt-ID, „Suchen“, „Auch mögliche Treffer“, „Neu einlesen“, „Verwerfen“ |
| Mitte   | Ergebnis: Objektkarte, Chips je Trefferart, Treffer nach Art gruppiert                     |
| Unten   | Stand: Anzahl Objekte und Dateien, Zeit des letzten Einlesens                              |

Der Tab spricht die Sprache, die in den Systemeinstellungen von ioBroker eingestellt ist (alle ioBroker-Sprachen).

Der Tab merkt sich seinen Stand im Browser: letzte Suche, aufgeklappte Ordner, Filter, gewählte Trefferart und Scrollpositionen. Wechselst du in einen anderen Admin-Tab und zurück, ist alles wieder da.

![Der Tab nach der Suche von 0_userdata.0.Wohnzimmer.Licht](../img/de/overview.png)

Links der Objektbaum, rechts das Ergebnis. Oben die Objektkarte mit Name, Wert, Raum und Funktion, darunter ein Chip je Trefferart. Die Treffer folgen nach Art gruppiert: hier die Lovelace-Einstellung am Objekt, ein Alias, ein Skript mit markierten Zeilen, Raum und Funktion, eine Szene. Den Balken zwischen Baum und Ergebnis kannst du ziehen, ein Doppelklick setzt die Breite zurück.

## Objektbaum

- **Klick auf ein Objekt** sucht seine Verwendung. Es ist immer genau ein Objekt ausgewählt.
- **Klick auf einen reinen Pfadteil** (ohne eigenes Objekt) klappt ihn nur auf.
- **Anzeigen ab**: zeigt den Baum ab einem Pfad, z. B. `zigbee.0`. **↑** geht eine Ebene höher, leer = alle Objekte.
- **Name oder ID enthält**: filtert nach einem Teil der ID oder des Namens (alle Sprachen). Ordner ohne Treffer fallen weg, die Zahl am Ordner zeigt die Treffer darunter.
- **Wert ist / enthält**: filtert Datenpunkte nach ihrem aktuellen Wert:

    | Eingabe        | findet                         |
    | -------------- | ------------------------------ |
    | `true`         | Werte, die `true` enthalten    |
    | `Abend`        | Texte mit „Abend“              |
    | `>20` / `<5`   | Zahlen größer 20 / kleiner 5   |
    | `>=20` / `<=5` | größer gleich / kleiner gleich |
    | `=0`           | genau `0`                      |

    ![„Wert ist / enthält“: >20 – nur Datenpunkte über 20](../img/de/tree-value.png)

    Filter und Wert lassen sich kombinieren. Mit ✕ oder Esc wird die Eingabe gelöscht.

- **Favoriten**: ☆ an einem Ordner oder Gerät merkt ihn vor. ★ oben zeigt nur die Favoriten mit allem darunter; 🗑 entfernt alle Favoriten.
- **ID / Name**: das Etikett-Symbol in der Titelzeile schaltet um, ob eine Zeile die ID (Standard) oder den Namen zeigt – der andere Wert steht grau dahinter.
- **Alles zuklappen / aufklappen**: die Ordner-Symbole in der Titelzeile. Aufklappen lädt den ganzen Zweig auf einmal (bis 3000 Knoten – sonst erst eingrenzen).
- **Rechtsklick** auf einen Knoten: Verwendung suchen, alles darunter auf-/zuklappen, nur diesen Zweig anzeigen, Favorit, ID kopieren.
- Rechts in jeder Zeile: Wert mit Einheit und ein Punkt – grün = bestätigt (ack), gelb umrandet = nicht bestätigt, leer = kein Wert.

![„Name oder ID enthält“: Wohn](../img/de/tree-filter.png)

Mit Filter bleiben nur Zweige mit Treffern stehen. Übergeordnete Ordner sind blasser, die passenden Einträge normal dargestellt.

![Rechtsklick auf einen Knoten](../img/de/context-menu.png)

Das Kontextmenü (Rechtsklick im Baum) bietet: Verwendung suchen, alles darunter auf- oder zuklappen, nur diesen Zweig anzeigen, Favorit an/aus und ID kopieren.

## Suche

- ID eintippen (mit Vorschlägen) und **Suchen** oder Enter – oder im Baum klicken.
- **✕** im Suchfeld leert Feld und Ergebnis, hebt die Auswahl im Baum auf und setzt den Cursor zurück ins Suchfeld.
- **Auch mögliche Treffer**: sucht zusätzlich nach zusammengebauten IDs, Platzhaltern und Mustern (siehe unten).
- **Daten aus System auslesen** (vor der ersten Suche): liest Objekte und Dateien in den Speicher des Adapters. Der Tab zeigt den Fortschritt – erst die Objekte, dann die Dateien Adapter für Adapter – und die bisherige Zeit. **Abbrechen** stoppt das Einlesen bei der nächsten Datei und verwirft das bisher Gelesene (Notbremse, z. B. bei sehr großen Systemen).
- **Neu einlesen**: liest Objekte und Dateien neu. Änderungen an Objekten kommen sonst automatisch; Dateien nur über diesen Button.
- **⏱ Countdown**: Zeit, bis die Daten verworfen werden. Er startet mit dem Einlesen (auch mit **Neu einlesen**); Suchen, der Baum und das Wiederbetreten des Tabs ändern ihn nicht. Ein Klick auf den Countdown verlängert auf die volle Zeit. In den letzten 2 Minuten wird er orange.
- **?**: zeigt, wann Objekte und Dateien eingelesen wurden, was sofort sichtbar ist (Objekte, Werte) und was erst nach **Neu einlesen** (Dateien).
- **Verwerfen**: gibt den Speicher sofort frei. Ohne Klick werden die Daten die eingestellte Zeit nach dem Einlesen verworfen; der Tab zeigt dann wieder **Daten aus System auslesen**.
- Ein Link mit `?id=<Objekt-ID>` auf den Tab startet die Suche direkt.

## Ergebnis lesen

**Objektkarte**: Name, aktueller Wert, ID, Typ, Räume und Funktionen. Ein Raum zählt auch, wenn er das Gerät oder den Kanal über dem Datenpunkt enthält.

**Chips**: je Trefferart einer mit Anzahl. Ein Klick zeigt nur diese Art, erneut klicken zeigt alle.

**Treffer**: nach Art gruppiert, jede Art mit eigener Farbe.

| Art                                               | Darstellung                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Einstellungen am Objekt                           | in Klartext, z. B. „nur Änderungen · Entprellung 1 s · Aufbewahrung 1 Jahr(e)“ oder „Entity climate.Wohnzimmer_Heizung“                                                                                                                                                                                                           |
| Aliase, Räume, Szenen, Lovelace, sonstige Objekte | Fundort statt JSON: „Alias: lesen“, „Mitglied“, „Szenen-Mitglied · setIfTrue: 21“, „Karte · type: thermostat“. Den genauen Pfad zeigt der Tooltip. Ein Klick auf eine Zeile klappt ihre Fundstelle im Text auf (bei Lovelace offen). Mehr Fundstellen als unter „Höchstens … Fundstellen je Treffer anzeigen“ werden nur gezählt. |
| Skripte, Dateien                                  | Zeilennummer und Code, die ID gelb markiert                                                                                                                                                                                                                                                                                       |

Ältere Skriptversionen (Sicherungen des JavaScript-Adapters) sind zu „Ältere Skriptversionen (n)“ zusammengeklappt.

![Treffer nach Art gruppiert](../img/de/results.png)

Jede Art hat eine eigene Farbe. Skripte zeigen die Zeilen mit der ID, gelb markiert. Bei Lovelace stehen Seite und Karte (Seite „Wohnzimmer“ › Karte entities) und je Karte die Textstelle. Am Ende stehen ältere Skriptversionen zugeklappt.

## Vorschau und Öffnen

Rechts an jedem Treffer:

| Symbol | Wirkung                                                                                                                                                            |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 👁      | **Vorschau** im Overlay: Objekt als JSON, Skript-Quelltext oder Datei, mit Zeilennummern; Zeilen mit der ID sind hinterlegt, die Ansicht springt zur ersten Stelle |
| ⧉      | im Admin in einem **neuen Browser-Tab** öffnen – die Suche bleibt stehen                                                                                           |
| ↗      | im Admin öffnen (Strg-Klick oder Mittelklick: neuer Tab)                                                                                                           |

![Vorschau eines Skripts](../img/de/preview.png)

Die Vorschau zeigt den ganzen Quelltext mit Zeilennummern. Zeilen mit der ID sind hinterlegt. Unten öffnest du das Skript im Admin oder in einem neuen Tab.

## Wo gesucht wird

| Ort                     | Was                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Einstellungen am Objekt | `common.custom` – History, InfluxDB, SQL, Lovelace, … (abgeschaltete Einträge werden ausgelassen)                                                                                                       |
| Skripte                 | JavaScript, TypeScript und Blockly (`script.js.*`)                                                                                                                                                      |
| Aliase                  | `common.alias.id`, auch getrennte Lese- und Schreib-ID                                                                                                                                                  |
| Räume / Funktionen      | Mitglieder von `enum.*`                                                                                                                                                                                 |
| Szenen                  | `scene.*`                                                                                                                                                                                               |
| Lovelace                | Konfiguration und Dateien – auch über die **Entity** des Objekts (`switch.Wohnzimmer_Licht`), wenn sie in den Lovelace-Einstellungen am Objekt steht                                                    |
| VIS / VIS-2             | Projektdateien                                                                                                                                                                                          |
| Adapter-Einstellungen   | `native` aller Instanzen (telegram, alexa, …)                                                                                                                                                           |
| Sonstige Objekte        | alle übrigen Objekte mit `common` und `native` (Diagramme, Vorlagen, …)                                                                                                                                 |
| Dateien                 | Textdateien im Dateispeicher aller Adapter (ohne ihre Oberfläche in `<adapter>.admin`): `.json`, `.js`, `.mjs`, `.cjs`, `.ts`, `.html`, `.yaml`, `.txt`, `.xml`, `.md`, `.csv`, `.cfg`, `.conf`, `.ini` |

Eine ID wird nur als Ganzes gefunden: `x.0.a.1` wird nicht in `x.0.a.10` gefunden.

## Mögliche Treffer

Mit **Auch mögliche Treffer** kommen Stellen dazu, die das Objekt vielleicht meinen:

- zusammengebaute IDs: `'hm-rpc.0.' + name`, `` `zigbee.0.${x}` ``
- Platzhalter: `$('zigbee.0.*')`
- Muster: `on({ id: /^zigbee\.0\./ })`

Sie stehen gesondert unter „Mögliche Treffer“ mit dem Hinweis, über welchen Pfad sie passen.

## Grenzen

Nicht gefunden werden:

- IDs, die erst zur Laufzeit entstehen und keinen Teil des Pfads enthalten
- Lovelace-Entities, die Lovelace nur automatisch ableitet (ohne Lovelace-Einstellungen am Objekt)
- Daten außerhalb von ioBroker, z. B. Node-RED-Flows auf der Platte oder Grafana
- Dateien, die größer als die eingestellte Grenze sind, Dateien und Ordner, die sich nicht lesen lassen, Ordner, die tiefer als 6 Ebenen verschachtelt sind, und alle Dateien nach Erreichen der Grenze für alle Dateien zusammen
- Dateien und Ordner, die unter **Diese Dateien und Ordner auslassen** stehen – standardmäßig die Programmdateien von vis, vis-2, devices, home3d, hm-rega und der Icon-Adapter sowie alle `*.min.js`
- Objekte vom Typ State, Channel, Device und Folder werden nicht als Fundort durchsucht – sie nennen fast nur sich selbst (Aliase und die Einstellungen am gesuchten Objekt schon)

Was beim Einlesen übersprungen wurde, zeigt der Tab neben dem Ergebnis und in der Statuszeile („Nicht alles durchsucht: …“) – bei weniger als 5 Dateien mit Namen und Größe. **Künftig auslassen** neben so einer Datei trägt sie in die Einstellung **Diese Dateien und Ordner auslassen** ein; danach startet die Instanz neu, und du liest die Daten neu ein. Im Log der Instanz steht jede übersprungene Datei einzeln (bis zu 20, der Rest wird gezählt), dazu der Wert, auf den „Dateien größer als … KB überspringen“ gesetzt werden muss, damit sie mit eingelesen werden. **Kein Treffer heißt deshalb nicht sicher, dass ein Objekt unbenutzt ist** – vor dem Löschen auch **Auch mögliche Treffer** einschalten.

## Einstellungen

> **Tipp:** Object Radar liest Objekte und Dateien erst ein, wenn du im Tab **Daten aus System auslesen** klickst, und verwirft sie die eingestellte Zeit nach dem Einlesen wieder (ein Klick auf den Countdown verlängert). Die Instanz kann einfach weiterlaufen – stoppen, um Speicher zu sparen, ist nicht mehr nötig. Das Einlesen dauert je nach System einige Sekunden.

| Einstellung                                 | Standard                                                                 | Bedeutung                                          |
| ------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------- |
| Dateien der Adapter durchsuchen             | an                                                                       | Textdateien (VIS, Lovelace, …) mit durchsuchen     |
| Eingelesene Daten nach … Minuten verwerfen  | 30                                                                       | 0 = behalten, bis die Instanz stoppt               |
| Dateien überspringen größer als … KB        | 5120                                                                     | sehr große Dateien auslassen                       |
| Einlesen der Dateien bei … MB beenden       | 200                                                                      | Grenze für alle Dateien zusammen, 0 = keine        |
| Höchstens … Fundstellen je Treffer anzeigen | 5                                                                        | 1–50; weitere werden nur gezählt                   |
| Diese Dateien und Ordner auslassen          | `vis`, `vis-2`, `icons-*`, `devices`, `home3d`, `hm-rega`, `**/*.min.js` | Tabelle: Aktiv, Muster, Beschreibung – siehe unten |

![Einstellungen der Instanz mit der Tabelle „Diese Dateien und Ordner auslassen“](../img/de/settings.png)

**Dateien und Ordner auslassen:** Eine Tabelle mit einer Zeile pro Muster: **Aktiv** schaltet die Zeile ein oder aus, ohne sie zu löschen, die **Beschreibung** ist nur für dich. Jedes Muster wird geprüft gegen `Speicher/Pfad` – so, wie die Dateien im Log stehen. Ein Muster trifft die Datei oder den Ordner selbst und alles darunter; ausgelassene Ordner werden gar nicht erst geöffnet.

| Muster                                  | lässt aus                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `vis`                                   | den ganzen Speicher `vis` (die Programmdateien des Adapters) – nicht `vis.0` mit deinen Projekten |
| `icons-*`                               | alle Speicher, die mit `icons-` beginnen                                                          |
| `home3d/vendor` oder `home3d/vendor/**` | einen Ordner mit allem darin                                                                      |
| `**/*.min.js`                           | alle minifizierten Bibliotheken, in jedem Ordner                                                  |
| `vis.0/main/alt-*.json`                 | einzelne Dateien                                                                                  |

`*` steht für beliebige Zeichen innerhalb eines Namens, `**` für beliebig viele Ordner, `?` für ein Zeichen. Nur aktive Zeilen zählen. Ohne aktive Zeile wird alles eingelesen. Was ausgelassen wurde, steht im Log (je Muster, auch „matched nothing“) und neutral in der Statuszeile des Tabs („Laut Einstellung ausgelassen: …“) – das ist gewollt und zählt nicht zu „Nicht alles durchsucht“.

## Häufige Fragen

**Ändert Object Radar etwas?** Nur seine eigene Einstellung. Alles andere liest der Adapter nur; **Künftig auslassen** im Tab fügt der eigenen Einstellung **Diese Dateien und Ordner auslassen** eine Zeile hinzu, und die Instanz startet neu.

**Bekommen bestehende Instanzen die neuen Standardzeilen?** Nein, eine gespeicherte Einstellung bleibt, wie sie ist. Seit 0.3.5 lässt der Standard auch `devices`, `home3d` und `hm-rega` aus (Programmdateien dieser Adapter, nicht `devices.0` oder `home3d.0`). Wer das möchte, trägt diese Zeilen selbst ein.

**Wer darf den Tab nutzen?** Nur Administratoren, also `admin` und die Mitglieder der Gruppe **Administratoren** (`system.group.administrator`). Der Adapter liest alle Objekte, Skripte und Dateien mit den Rechten des Systems – ein Nutzer mit weniger Rechten würde über den Tab sonst mehr sehen, als der Admin ihm zeigt. Andere Nutzer sehen im Tab einen Hinweis, und im Log steht einmal eine Warnung. Anfragen nimmt der Adapter außerdem nur vom Admin an, nicht von Skripten oder anderen Adaptern – außer der Nachricht `help`, die die Befehle für KI-Agenten beschreibt und keine Daten zeigt.

**Der Tab meldet, er könne nicht prüfen, wer angemeldet ist?** Admin oder js-controller sind zu alt und geben den angemeldeten Nutzer nicht weiter. Admin auf 8.1.0 oder neuer und js-controller auf 7.2.5 oder neuer aktualisieren.

**Zeigt Object Radar Passwörter an?** Nein. Passwörter, Tokens und Schlüssel werden durch `***` ersetzt: in den Einstellungen der Adapter (erkannt am Namen der Einstellung, z. B. `password`, `apiKey`, `accessTokenValue`, und an den Einstellungen, die ein Adapter selbst als geschützt markiert), in URLs (`mqtt://user:***@host`) und in den Zeilen, die aus Skripten und Dateien gezeigt werden (`password = "***"`, `Bearer ***`). Die Erkennung arbeitet mit Namen und Mustern – ein Geheimnis in einer Einstellung mit ganz anderem Namen kann sie übersehen. Die **Vorschau** zeigt Skripte und Dateien vollständig, sie lädt sie aber über den Admin mit deinen eigenen Rechten.

**Ein Skript wurde geändert, die Suche zeigt noch den alten Stand?** Änderungen an Objekten kommen automatisch. Dateien werden nur mit **Daten aus System auslesen** oder **Neu einlesen** gelesen.

**Wie viel Speicher braucht der Adapter?** Nur solange eingelesen ist: Dann hält er alle durchsuchbaren Objekte und die Textdateien im Speicher, bis **Verwerfen** oder die eingestellte Zeit nach dem Einlesen. Bei sehr großen Installationen hilft eine kleinere Dateigrenze oder das Abschalten der Dateisuche.

## Haftungs- und Gewährleistungsausschluss

- Object Radar liest Objekte und Dateien nur; in deiner ioBroker-Installation wird nichts geändert außer
  seiner eigenen Einstellung „Diese Dateien und Ordner auslassen“, wenn du „Künftig auslassen“ klickst.
  Die Ergebnisse können trotzdem unvollständig sein – vor dem Löschen oder Umbenennen bitte prüfen.
- **Gewährleistungsausschluss:** Die Software wird bereitgestellt, wie sie ist („as is“), **ohne jede
  Gewährleistung** – weder ausdrücklich noch stillschweigend, insbesondere ohne Gewähr für
  Fehlerfreiheit, Vollständigkeit der Treffer, Eignung für einen bestimmten Zweck oder die
  Nichtverletzung von Rechten Dritter.
- **Haftungsausschluss:** Die Nutzung erfolgt **auf eigenes Risiko**. Soweit gesetzlich zulässig, wird
  keine Haftung für Schäden übernommen, insbesondere nicht für Entscheidungen auf Grund unvollständiger
  Treffer oder für Ausfälle. Unberührt bleibt die Haftung für Vorsatz und grobe Fahrlässigkeit sowie
  nach zwingenden gesetzlichen Vorschriften.
- Es gilt die [MIT-Lizenz](../../LICENSE); bei Abweichungen geht der englische Lizenztext vor.
- Privates Projekt, in der Freizeit entwickelt und ohne geschäftliches Ziel; kein offizielles
  ioBroker-Projekt. Alle genannten Produkt- und Firmennamen sowie Logos sind Marken™ oder eingetragene®
  Marken ihrer jeweiligen Inhaber. Ihre Nennung bedeutet keine Verbindung zu ihnen und keine
  Unterstützung durch sie.

## Lizenz

MIT-Lizenz – Copyright (c) 2026 smolo-de <smolo-dev@mail.de>. Der vollständige Text steht in [LICENSE](../../LICENSE).
