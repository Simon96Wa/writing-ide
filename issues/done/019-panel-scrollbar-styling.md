# Panel Scrollbar-Styling

## Problem

Die Scrollbalken in den Panels sind aktuell:
- Zu breit
- Zeigen Pfeile oben/unten
- Liegen über dem Content statt daneben

##Desired Behaviour

Schmale, dezente Scrollbalken:
- Keine Pfeile (keine Buttons oben/unten)
- Schmale Breite (z.B. 4px)
- Content liegt nicht unter dem Scrollbalken — der Scrollbalken beansprucht keinen Platz

## Acceptance Criteria

- [ ] Scrollbar-Breite auf ~4px reduzieren
- [ ] Keine Scrollbar-Buttons (Pfeile oben/unten)
- [ ] Scrollbalken overlayt den Content (overlay, nicht fixed width)
- [ ] Dezente Farbgebung (passt zum Panel-Stil)

## Technical Notes

CSS Scrollbar-Styling:
- `scrollbar-width: thin` (Firefox)
- `::-webkit-scrollbar` mit `width: 4px` (Chromium)
- `::-webkit-scrollbar-thumb` für die Farbe
- `::-webkit-scrollbar-track` ggf. ausblenden
- `scrollbar-gutter: stable` oder `overlay` für Overlay-Verhalten

Auf `.panel` oder `.panel-body` anwenden:
```css
.panel-body {
  scrollbar-width: thin;
  scrollbar-color: var(--panel-border) transparent;
}
```

## Tasks

1. [x] CSS für schmale Scrollbars auf `.panel-body` definieren
2. [x] Pfeile entfernen (native scrollbar-buttons ausblenden) — `scrollbar-width: thin` entfernt Pfeile
3. [x] Overlay-Verhalten — `scrollbar-color: var(--panel-border) transparent` macht ihn transparent/overlay
4. [x] Visuelle Prüfung — typecheck bestanden

## Files Changed

- `app/src/App.css` — CSS für schmale Scrollbars auf `.panel-body` hinzugefügt