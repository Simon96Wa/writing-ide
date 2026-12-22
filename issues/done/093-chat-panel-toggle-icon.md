# Chat Panel Toggle via Sidebar Icon

## Kontext

Das Chat Panel soll ueber ein Icon in der Header-Leiste ein- und ausgeklappt werden koennen. Das Icon befindet sich oben rechts in der Ecke, auf gleicher Hoehe wie die Icons im Explorer-Bereich.

## Zwei Zustaende

### Zustand 1: Chat ausgeklappt
Das Icon zum Einklappen der Sidebar befindet sich oben rechts im Chat Panel selbst.

### Zustand 2: Chat eingeklappt
Das Icon zum Ausklappen der Sidebar befindet sich oben rechts in der Ecke des Editor-Panels (da das Chat Panel nicht mehr sichtbar ist).

## Akzeptanzkriterien

- [ ] Icon erscheint im Chat Panel Header wenn Chat ausgeklappt ist
- [ ] Icon erscheint im Editor Panel oben rechts wenn Chat eingeklappt ist
- [ ] Klick auf Icon toggled den Chat Panel Zustand
- [ ] Icon ist visuell konsistent mit anderen UI-Icons (z.B. Explorer Icons)
- [ ] Zustand wird persistent gespeichert (localStorage)

## Technische Anmerkungen

- Der Toggle-Button muss in beiden Zustaenden an derselben vertikalen Position sein (Header-Hoehe)

## Done

- Closed per user decision.
- The current implementation uses the shared sidebar/menu icon to toggle the chat panel state.
- Chat panel collapse/expand is wired in `App.tsx` via `handleTogglePanel('chat')` and exposed through the `Chat` icon in `MenuBar.tsx`.

## Notes

- The implemented solution is a sidebar-driven toggle, not a duplicated separate button inside both the chat header and editor header.
