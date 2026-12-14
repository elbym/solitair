# CLAUDE.md – Stapelkette

Kontext für Claude Code. Bitte vor jeder Änderung lesen.

## Projekt

Stapelkette ist ein Solitär-Roguelike im Browser. Es ist angelehnt an *Solitaire(ish)* (Playstack, Apple Arcade).
Der Spieler baut Stapel nach Klondike-Regeln und wertet sie. Die Punkte berechnen sich als `chips × mult`.
Ziel ist es, steigende Rundenziele zu knacken. Kernidee gegenüber dem Original: **beliebig viele Slots für
Vorteilskarten** (Original: 5), damit lange Kettenreaktionen möglich werden.

- Reines Vanilla-JS (ES-Module), kein Framework. Build mit **Vite**, Tests mit **Vitest**.
- Deployment: GitHub Pages über GitHub Actions (`.github/workflows/deploy.yml`).
- UI-Sprache: **Deutsch**. Alle Texte, Kartennamen und Hinweise auf Deutsch, Zahlen mit `toLocaleString('de-DE')`.
- Zielgerät: zuerst iPhone (Safari, ca. 390 px Breite), dann Desktop. Alles per Tippen bedienbar, keine Hover-Pflicht.

## Befehle

```bash
npm install        # einmalig
npm run dev        # Dev-Server mit HMR (http://localhost:5173)
npm test           # Vitest einmalig
npm run test:watch
npm run build      # Produktions-Build nach dist/
npm run preview    # dist/ lokal ansehen
```

Vor jedem Commit: `npm test && npm run build` muss grün sein.

## Architektur

```
index.html            Markup-Gerüst (HUD, Leisten, Tisch, Aktionsleiste, Modal)
src/main.js           Einstieg: initBoard, initModals, initAnim, Modusauswahl
src/style.css         Alle Styles (CSS-Variablen in :root)
src/storage.js        cfg (Einstellungen, Rekorde, Solidex) in localStorage
src/game/             Spiellogik OHNE DOM, testbar in Node
  state.js            G = { S: aktueller Run, rng: Zufallsgenerator }
  util.js             Symbole, Formatierung, seeded RNG, shuffle
  cards.js            D = alle Kartendefinitionen (+ Hilfsfunktionen kindOf, isSlot, desc)
  rules.js            Legeregeln: canOn, emptyOk, runOk, chipVal, has, count
  scoring.js          evaluate(): Wertung inkl. Ketten-Engine
  run.js              Run/Runde/Laden: newRun, dealRound, settle, buy, sell, reroll …
src/ui/               DOM-Schicht
  board.js            render(), Tisch-Interaktion, Verbrauchskarten, Werten
  modals.js           Ansichten im Bottom-Sheet: mode, shop, perk, over, cfg, dex
  anim.js             Wertungsanimation (Schritt für Schritt, überspringbar)
tests/                Vitest, nur gegen src/game
```

**Regel:** `src/game/**` importiert nie aus `src/ui/**` und fasst kein `document` an. UI ruft Spiellogik auf
und rendert danach neu (`render()`), es gibt kein Reaktivitätssystem. Gerendert wird per Template-Strings und
`innerHTML`, Events per Delegation auf festen Containern (`#piles`, `#cols`, `#cons`, `#rail`, `#sheet`).
Es fließen nur eigene, feste Texte in `innerHTML`. Falls je Nutzereingaben angezeigt werden, müssen sie escaped werden.

### Zustand `G.S` (ein Run)

| Feld | Bedeutung |
|---|---|
| `mode` | `easy` · `hidden` · `half` · `noten` · `daily` |
| `round`, `target`, `score`, `w` | Runde, Ziel, Punkte dieser Runde, übrige Wertungen |
| `money`, `buys`, `reroll`, `offers`, `pack`, `pay` | Laden-Zustand |
| `perks` | Vorteilskarten-Instanzen `{ id, uid, st }`. `st` = eigener Zustand (z. B. Efeu-Wachstum) |
| `rules` | Ids von Regel- und Ticketkarten (belegen keinen Slot) |
| `cons` | Ids von Power- und Schalterkarten (Verbrauch) |
| `cols`, `stock`, `waste`, `hold` | Tisch: 7 Spalten, Nachziehstapel, Ablage, Haltefächer |
| `boss`, `nextBoss` | Fluch der aktuellen/nächsten Boss-Runde (jede 3. Runde) |
| `sel`, `arm`, `busy`, `first` | UI-Zustand: Auswahl, aktivierte Verbrauchskarte, Animation läuft, vor erster Runde |

Karte auf dem Tisch: `{ r: 1–13, s: 0–3 (♠♥♦♣), up: bool }`, Joker: `{ r: 0, s: -1, up: true, wild: true }`.

### Kartenarten (`src/game/cards.js`)

| Art `k` | Slot | Verhalten |
|---|---|---|
| `Wertung`, `Kette`, `Geld` | Vorteil (`cfg.slots`) | Hooks während der Wertung, Reihenfolge = Kettenreihenfolge |
| `Regel` | keiner | passiv, wird über `has(id)` in den Regeln abgefragt |
| `Ticket` | keiner | passiv, wirkt an festen Momenten (Rundenstart, Zinsen, Laden …) |
| `Power` | Verbrauch (`cfg.cons`) | `use: 'now' \| 'col'`, `apply()` |
| `Schalter` | Verbrauch | `use: 'card'`, ändert Wert/Farbe einer liegenden Karte |

### Ketten-Engine (`evaluate` in `scoring.js`)

1. Grund-Mult = Kartenanzahl. Für jede Karte: Chips addieren, dann alle `card`-Hooks von links nach rechts.
2. Danach alle `stack`-Hooks, dann alle `end`-Hooks.
3. Jede primäre Auslösung startet eine **Kaskade** (`Set` mit dem Index der Karte). Löst Karte *i* aus:
   - alle `passive`-Karten bekommen ihren Bonus (zählt nicht als Auslösung),
   - jede Karte *j* mit `reacts(i, j)` feuert, **höchstens einmal pro Kaskade**, rekursiv.
4. `MAX_TRIGGERS = 600` schützt vor Endlosschleifen. `x.dry = true` (Vorschau am Werten-Button) darf keinen
   dauerhaften Zustand ändern (`inst.st`, Zufall).
5. `steps` speichert jeden Schritt `{ i, t, c, m }` für die Animation.

Die Tests in `tests/scoring.test.js` fixieren Referenzwerte, z. B. 9 Karten → 15 Auslösungen, 7069 Punkte.
Wer die Engine absichtlich ändert, passt den Referenzwert bewusst an und nennt das im Commit.

## Rezepte

**Neue Vorteilskarte:** Eintrag in `D` ergänzen (`n`, `k`, `c`, `d`, Hook). Hooks geben bei Auslösung einen
kurzen deutschen Text zurück (`'+5 Chips'`, `'×2 Mult'`), sonst `false`. Für neue Mechaniken einen Test ergänzen.
Ids sind dauerhaft (Solidex in localStorage), also nie umbenennen.

**Neue Regel/Ticket:** Eintrag in `D` mit `k: 'Regel'`/`'Ticket'`, Wirkung an der passenden Stelle über
`has('id')` einbauen (`rules.js` für Legeregeln, `run.js` für Runde/Laden).

**Neuer Boss-Fluch:** `CURSES` in `run.js` ergänzen und die Wirkung über `G.S.boss?.id` einbauen.

**Neuer Spielmodus:** `MODES` in `run.js` und `dealRound()` erweitern.

**Gespeicherte Daten:** Schlüssel `stapelkette.v1`. Bei Formatänderungen alte Daten weiter laden oder migrieren,
nie stillschweigend verwerfen.

## Konventionen

- 2 Leerzeichen, Semikolons, einfache Anführungszeichen, ES-Module, keine Abhängigkeiten zur Laufzeit.
- Zufall immer über `G.rng()` bzw. `shuffle()`, nie direkt `Math.random()`, sonst bricht der Tagesmodus.
- Daten mit lokalem Datum: `today()` aus `util.js`, nicht `toISOString()`.
- Touch-Ziele mindestens 44 px, Fokus sichtbar, `prefers-reduced-motion` respektieren.
- localStorage-Zugriffe nur in `try/catch`.

## Rechtliches

Eigener Nachbau der Mechanik. **Keine** Grafiken, Kartentexte, Namen oder Logos aus *Solitaire(ish)*
übernehmen. Alle Karten, Texte und Grafiken sind eigene Erfindungen. Den Namen „Stapelkette“ beibehalten.

## Offene Punkte (Backlog)

Sortiert nach Wert für das Spiel:

1. **Balancing:** Zielkurve (`targetFor`), Preise und Kartenwerte. Mit vielen Slots wird es schnell zu leicht.
   Idee: Zielkurve an `cfg.slots` koppeln oder einen Schwierigkeitsregler anbieten.
2. **Drag & Drop** zusätzlich zum Antippen (Pointer Events, Touch-tauglich).
3. **Speichern des laufenden Runs** (Fortsetzen nach Neuladen). Dafür `G.S` serialisieren und Funktionen
   in Karten über Ids auflösen.
4. **PWA:** Manifest und Service Worker (z. B. `vite-plugin-pwa`), damit es auf dem iPhone vom Homescreen offline läuft.
5. Tägliche Ziele, Streaks, Levelaufstieg und freischaltbare Hintergründe (wie im Original).
6. Freischaltung neuer Karten durch Aktionen (z. B. „Stapel mit drei Königen werten“).
7. Klären: gestrichelte Wertungslinie und „3▶“-Zähler am Nachziehstapel im Original. Bisher nicht umgesetzt.
8. Sound und Haptik (`navigator.vibrate` gibt es auf iOS nicht, also optional).
9. Schrift selbst hosten statt Google Fonts (Datenschutz, offline).
