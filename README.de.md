# DrawPad

> [🇬🇧 English](README.md) · 🇩🇪 Deutsch

**Skizzen und kurze Handnotizen mit Stift, Finger oder Maus, als eine SVG-Datei in deinem Vault, und eine Zeichenfläche, die andere Plugins anfordern können.**

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-DOCS) ![Platform](https://img.shields.io/badge/platform-Obsidian%201.16.2%2B%20%C2%B7%20Desktop%20%26%20Mobil-7c3aed)

<p align="center"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/hero-clip.webp" width="800" alt="Das DrawPad-Fenster: Eine Geburtstagstorte mit drei Kerzen entsteht Strich für Strich, ein Klick auf Done schließt das Fenster, und die Skizze steht in der Notiz Robin's birthday."></p>

<p align="center">Zeichnen, „Done“ drücken, und die Skizze steht in deiner Notiz. Mit der Maus gezeichnet; das Wählen der Farben ist herausgeschnitten.</p>

DrawPad ist für das iPad mit dem Apple Pencil gemacht und funktioniert genauso mit Grafiktablett, Maus oder Finger. Eine Skizze ist eine gewöhnliche SVG-Datei in deinem Vault. Sie steht in einer Notiz als normales Bild, jedes Plugin und jeder Browser liest sie, und Obsidian Sync überträgt sie in der Grundeinstellung. Nichts verlässt dein Gerät: Das Plugin stellt keine Netzwerkanfragen.

## Bilder

Eine Skizze steht in einer Notiz als normales Bild, mit einem Stift-Knopf an der Ecke, der sie wieder öffnet.

<img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/embed.png" alt="Eine Notiz mit kurzem Text und einer eingebetteten Skizze von Haus, Hügeln, Baum und Sonne; ein Stift-Knopf sitzt unten links im Bild" width="820">

Am Telefon schrumpft die Leiste auf Symbolknöpfe, Farbe und Strichbreite sind je ein Knopf. Ein Klick auf die Vorschau öffnet das ganze Bild.

<a href="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/phone-toolbar.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/thumbs/phone-toolbar.png" alt="Die kompakte Leiste in einem schmalen Fenster: Stift und Radierer als Symbole, Farbe und Strichbreite als je ein Knopf, Rückgängig und Wiederholen als Symbole, dann Fertig und Verwerfen, darunter ein gezeichneter Strich" width="380"></a>

Der Einstellungs-Tab, ganz. Ein Klick auf die Vorschau öffnet das ganze Bild.

<a href="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/settings.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/thumbs/settings.png" alt="Der Einstellungs-Tab von DrawPad von der Hilfe-Zeile bis zum Ordner für Skizzen: Regler für den Stift, Schalter für die Eingabe, Papier, Finger-Einstellung, Startwerte wiederherstellen, die Option, Druckproben aufzuzeichnen, und der Ordner für Skizzen" width="380"></a>

## Features

- **Eine Datei je Skizze** — `<Name>.svg`, keine zweite Datei daneben. Die Rohpunkte jedes Strichs stehen im SVG, du kannst also später weiterzeichnen; das Bild selbst zeigt Tinte auf Papier, im hellen wie im dunklen Theme.
- **Zeichnen im Vollbild-Fenster** — eine Notiz zeigt nur das Bild und scrollt weiter frei. Ein Stift-Knopf an jeder eingebetteten Skizze öffnet das Fenster; das Dateimenü und ein Befehl tun dasselbe.
- **Stift, Radierer, drei Farben, drei Breiten, Rückgängig und Wiederholen** — Farben tragen einen Namen als Text, nie nur Farbe. Der Radierer entfernt ganze Striche.
- **Druck, wo der Stift ihn liefert** — DrawPad bildet den Druckbereich, den ein Stift meldet, auf den ganzen Bereich der Linie ab. Am bisher gemessenen iPad meldet der Apple Pencil an Obsidian nur einen festen Wert, die Linie bleibt dort also gleich breit, und die Einstellungen sagen es.
- **Eine Fläche ohne Rand** — Verschieben und Zoomen (0,25- bis 4-fach) beim Zeichnen; die Datei wird auf das Gezeichnete plus Rand zugeschnitten.
- **Einstellungen für das Schreibgefühl** — Breite, Glättung, Druckeinfluss, Druckkurve, Mindestabstand, vorhergesagte Punkte, Papier an oder aus und das Verhalten des Fingers.
- **Sicher mit fremden Dateien** — eine Skizze, die woanders geändert wurde, oder ein SVG aus anderer Quelle wird nie überschrieben; DrawPad bietet sie als Vorlage für eine neue Skizze an.
- **Eine Fläche für andere Plugins** — sie rufen `requestSketch` und bekommen die Zeichnung als SVG oder PNG zurück (siehe *Für Plugin-Entwickler*), und sie laufen auch ohne DrawPad.

## Voraussetzungen

- **Obsidian 1.16.2+**, Desktop und Mobil.
- Sonst nichts. Das Plugin stellt keine Netzwerkanfragen und braucht kein Konto.
- Für das beste Ergebnis am iPad *Scribble* für den Pencil ausschalten (siehe *Pencil, Finger und Maus*).

## Installation

Das Plugin lässt sich auf drei Wegen installieren.

### Über die Community-Plugins in Obsidian

Empfohlen: **Einstellungen → Community-Plugins → Durchsuchen**, nach *DrawPad* suchen, **Installieren**, **Aktivieren**.

### Von Hand

`main.js`, `manifest.json` und `styles.css` aus dem [neuesten Release](https://github.com/johannes-kaindl/drawpad/releases/latest) laden, in den Ordner `drawpad` im Plugin-Ordner deines Vaults (`<Vault>/.obsidian/plugins/`) kopieren und das Plugin unter **Einstellungen → Community-Plugins** aktivieren.

### Mit BRAT

`johannes-kaindl/drawpad` im Plugin BRAT als Beta-Plugin eintragen.

## Verwendung

1. Den Befehl **Neue Skizze** ausführen (oder das Seitenleisten-Symbol oder das Kontextmenü des Editors nutzen). Das Zeichenfenster öffnet sich im Vollbild.
2. Zeichnen. Stift, Radierer, Farbe und Breite stehen in der Leiste oben, dort auch *Rückgängig* und *Wiederholen*.
3. **Fertig** drücken. DrawPad legt die Datei in deinem Anhangordner ab (der Ordner aus Einstellungen → Dateien und Links) oder in dem Ordner, den du in den DrawPad-Einstellungen für neue Skizzen wählst, und setzt den Link dorthin, wo der Cursor beim Beginn der Skizze stand, auch wenn die Notiz inzwischen bearbeitet oder umbenannt wurde. Lässt sich die Stelle nicht sicher finden, wird nichts geschrieben, und eine Meldung nennt Skizze und Notiz. Ohne offene Notiz, oder wenn ein anderes Plugin die Skizze angefordert hat, entsteht nur die Datei.
4. **Später weiterzeichnen:** den Stift-Knopf an der eingebetteten Skizze antippen, oder im Dateimenü *In DrawPad weiterzeichnen* wählen, oder den Befehl *Skizze weiterzeichnen…*, oder den Cursor auf den Link setzen und *Ausgewählte Skizze weiterzeichnen* ausführen.
5. **Verwerfen** fragt vorher. Bei einer neuen Skizze wird der Link entfernt und die Datei kommt in den Papierkorb; lässt sich der Link nicht sicher entfernen oder verlinkt eine andere Notiz die Skizze, bleibt sie erhalten; bei einer vorhandenen kommt der frühere Stand zurück.

Beim Zeichnen speichert DrawPad etwa zehn Sekunden nach deiner letzten Änderung, damit ein Absturz wenig kostet, und nie nach jedem Strich. Eine Skizze ohne Striche legt nichts an.

### Pencil, Finger und Maus

| Eingabe | Wirkung |
|---|---|
| Pencil oder Stift | zeichnet und radiert |
| Ein Finger, auf einem Gerät, an dem schon ein Stift gesehen wurde | verschiebt die Fläche |
| Zwei Finger | zoomen und verschieben (0,25- bis 4-fach) |
| Handballen | wird ignoriert |
| Ein Finger auf einem Gerät ohne Stift (iPhone) | zeichnet; zwei Finger verschieben |
| Maus, linke Taste | zeichnet; Leertaste plus Ziehen, mittlere Taste oder zwei Finger am Trackpad verschieben; Strg oder Cmd plus Rad zoomt |

Die Einstellung **Finger** hat drei Stellungen: *Automatisch* (der Finger zeichnet, bis auf diesem Gerät ein Stift gesehen wurde, danach verschiebt er), *Zeichnet immer* und *Zeichnet nie*. Die Einstellung und die Merkung eines gesehenen Stifts gehören zum Gerät und werden nicht synchronisiert, damit aus einem iPhone kein iPad wird.

**Scribble am iPad:** Scribble (Einstellungen → Apple Pencil) kann schnelle Striche abfangen, bevor sie Obsidian erreichen. Fehlen Striche oder sind sie zu kurz, schalte es aus und probiere es noch einmal. Ob es für DrawPad eine Rolle spielt, ist am iPad noch zu messen und wird hier nachgetragen.

## Konfiguration

Einstellungen → DrawPad. Zuerst die Hilfe, dann der Stift: Breite, Glättung, Druckeinfluss, Druckkurve und Mindestabstand; danach *Vorhergesagte Punkte zeigen*, *Coalesced-Ereignisse nutzen*, *Zeichnen mit geringer Latenz*, *Papier unter den Strichen* und *Finger*; am Ende *Druckproben aufzeichnen* (ab Werk aus) und der *Skizzen-Ordner*. *Startwerte wiederherstellen* setzt den Stift auf die Werte zurück, die sich am iPad richtig anfühlten. Die Befehle haben keine Tastenkürzel ab Werk.

In `data.json` stehen die Einstellungen. Schaltest du *Druckproben aufzeichnen* ein, kommen die Proben in eine Datei im Plugin-Ordner; Koordinaten enthalten sie nicht. Die Finger-Einstellung und die Merkung eines gesehenen Stifts liegen im lokalen Speicher des Geräts.

## Für Plugin-Entwickler

DrawPad besitzt die Stift-Einstellungen, die Ablage der Skizzen und eine kleine Plugin-API (Version 1). Dein Plugin hängt nicht davon ab: Es ruft die Zeichenfläche aus dem Kit (`requestSketch` in [obsidian-kit](https://git.jkaindl.de/jkaindl/obsidian-kit)). Ist DrawPad installiert und bereit, antwortet DrawPad und nutzt die Stift-Einstellungen und die Dateiablage des Nutzers; sonst öffnet das Kit dieselbe Fläche mit den Startwerten. Der Aufruf scheitert nie daran, dass DrawPad fehlt.

```ts
const result = await requestSketch(app, {
  caller: "my-plugin",                          // Plugin-ID des Abnehmers
  frame: { width: 1024, height: 1024 },         // optional fester Rahmen, z. B. für Bild-zu-Bild
  background: { png, opacity: 0.4 },            // optional Vorlage unter der Fläche, nie in der Datei gespeichert
  save: { notePath: null },                     // oder false: nichts im Vault ablegen
  signal,                                       // optional AbortSignal
});
if (result) {
  const svg = result.svg;                       // immer
  const png = await result.toPng({ width: 1024 }); // Bytes oder ein Fehlerwert
}
```

`null` heißt: der Nutzer hat abgebrochen. Fehler sind Werte (`too-large`, `decode-failed`, `unsupported`), nie Ausnahmen. DrawPads eigene API hat dieselbe Form: `app.plugins.plugins.drawpad.api` mit `version: 1` und `requestSketch(options)`. Der Vertrag und sein Form-Guard `isDrawPadApi` liegen im Kit.

## Funktionsweise

Die Zeichenfläche ist ein Baustein von obsidian-kit; dieses Plugin ist eine dünne Hülle darum und ihr erster Wirt. Das SVG ist die Quelle: Seine Metadaten tragen die Rohpunkte, die Pfade werden daraus gezeichnet. Stimmen Metadaten und Pfade nicht überein oder fehlen die Metadaten, wurde die Datei woanders geändert, und DrawPad öffnet sie nur als Vorlage. Ein fremdes SVG wird zuerst geprüft und nur als Bild angezeigt, nie in die Seite eingesetzt. Notizbücher, Handschrift-Erkennung und Bilderzeugung gehören nicht zu DrawPad: Die Texterkennung liegt bei Image to Markdown.

### Grenzen

- Eine Skizze hat eine Grenze für Striche und Dateigröße. Ist sie voll, sagt das Fenster es und bietet *Fertig* an; die schon gezeichneten Striche bleiben.
- Die erste Veröffentlichung hat keine Notizbücher, Seiten, Formen, kein Lasso, kein Textwerkzeug, keine Ebenen und keine PDF-Anmerkungen, und kein Doppeltippen oder Drücken am Pencil (beides erreicht kein Plugin).
- Direkt in einer Notiz zu zeichnen ist ein späterer Schritt.

## Dokumentation

- [Dokumentationsindex](https://github.com/johannes-kaindl/drawpad/blob/main/docs/README.md)

## Lizenz

Code: AGPL-3.0-or-later ([LICENSE](LICENSE)). Dokumentation: CC BY-SA 4.0 ([LICENSE-DOCS](LICENSE-DOCS)). Doppellizenz auf Anfrage: [LICENSING.md](LICENSING.md).
