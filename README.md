# Stapelkette

Ein Solitär-Roguelike für den Browser, angelehnt an *Solitaire(ish)*. Du baust Stapel nach Klondike-Regeln,
wertest sie und knackst mit Vorteilskarten immer höhere Punktziele. Der Unterschied zum Original: Die Zahl der
Slots für Vorteilskarten ist frei einstellbar (1–20 statt 5). So sind deutlich längere Kettenreaktionen möglich.

> Eigener Nachbau zu privaten Zwecken. Karten, Texte, Werte und Grafiken sind frei erfunden und stammen nicht aus dem Original.

## Spielprinzip

- **Stapeln:** absteigend und in abwechselnden Farben. Verschieben geht so: Karte antippen, dann das Ziel antippen.
- **Werten:** Eine gültige Folge auswählen und „Werten“ tippen. Die Punkte sind **Chips × Mult**. Chips ergeben sich aus den Kartenwerten (Ass 11, Bildkarten 10), der Grund-Mult ist die Kartenanzahl.
- **Runden:** 3 Wertungen pro Runde, das Ziel steigt. Jede 3. Runde ist eine Boss-Runde, in der der König die Regeln verflucht. Wer Runde 9 schafft, hat den König besiegt, danach geht es endlos weiter.
- **Laden:** Nach jeder Runde gibt es Geld plus Zinsen. Pro Laden sind bis zu 4 Käufe möglich, dazu Neu würfeln, Überraschungspakete und Verkaufen.

### Kartenarten

| Art | Belegt | Wirkung |
|---|---|---|
| Vorteilskarten (Wertung, Kette, Geld) | Vorteils-Slot | Boni bei der Wertung. Kettenkarten reagieren auf ihre Nachbarn, die Reihenfolge zählt. |
| Regelkarten | nichts | Ändern die Legeregeln dauerhaft, z. B. Farbenblind oder Treppauf |
| Tickets | nichts | Dauerhafte passive Verbesserungen, z. B. Zinsticket oder Zweites Fach |
| Power-Karten | Power-Slot | Einmalige Effekte, z. B. Joker (virtuelle Karte) oder Nachspielzeit |
| Schalter | Power-Slot | Ändern Wert oder Farbe einer liegenden Karte |

Außerdem gibt es ein **Haltefach** zum Parken einer Karte und den **Solidex** mit allen entdeckten Karten.
Spielmodi: Einfaches Stapeln, Verdeckte Karten, Halbes Deck, Keine Zehner und Täglich (gleiches Mischen für alle an einem Tag).

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # Tests der Spiellogik (Vitest)
npm run build     # Build nach dist/
npm run preview   # Build lokal ansehen
```

Aufbau und Konventionen stehen in [`CLAUDE.md`](CLAUDE.md).

```
src/game/   Spiellogik ohne DOM (Karten, Regeln, Wertung, Run/Laden)
src/ui/     Darstellung und Bedienung
tests/      Vitest
```

## Veröffentlichen auf GitHub Pages

1. Neues Repository auf GitHub anlegen, z. B. `stapelkette`, und den Code nach `main` pushen:
   ```bash
   git init
   git add .
   git commit -m "Stapelkette: Vite-Projekt"
   git branch -M main
   git remote add origin git@github.com:<dein-name>/stapelkette.git
   git push -u origin main
   ```
2. Auf GitHub unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen.
3. Der Workflow `.github/workflows/deploy.yml` testet, baut und veröffentlicht bei jedem Push auf `main`.
   Danach ist das Spiel unter `https://<dein-name>.github.io/stapelkette/` erreichbar.

`vite.config.js` nutzt `base: './'`. Dadurch funktioniert der Build unabhängig vom Repo-Namen, auch mit eigener Domain.

**Auf dem iPhone:** Seite in Safari öffnen, dann Teilen → „Zum Home-Bildschirm“.

## Übergabe an Claude Code

Im Projektordner `claude` starten. Ein guter erster Auftrag:

> Lies CLAUDE.md und README.md. Führe `npm install`, `npm test` und `npm run build` aus und prüfe, dass alles grün ist.
> Richte dann das Git-Repository ein und bereite den ersten Push für GitHub Pages vor. Danach arbeiten wir den
> Backlog in CLAUDE.md ab, beginnend mit Drag & Drop und dem Speichern des laufenden Runs.

## Lizenz

Noch offen, privates Projekt.
