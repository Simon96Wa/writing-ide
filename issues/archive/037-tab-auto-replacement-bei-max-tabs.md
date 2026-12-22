# 037-tab-auto-replacement-bei-max-tabs

## Problem

Wenn der Benutzer versucht, ein neues Dokument zu öffnen und die maximale Tab-Anzahl im Editor-Panel bereits erreicht wurde, kann kein neuer Tab geöffnet werden. Der Benutzer muss manuell einen Tab schließen, bevor ein neuer geöffnet werden kann.

Das frustrierende Nutzererlebnis entsteht, wenn nach Erreichen der Maximalzahl keine neuen Tabs mehr geöffnet werden können.

## Lösung

Wenn ein neues Dokument ausgewählt wird und die maximale Tab-Anzahl erreicht ist, wird automatisch der **älteste Tab** ( FIFO-Prinzip) geschlossen und durch das neue Dokument ersetzt.

Dies verhindert, dass der Benutzer manuell Tabs schließen muss und ermöglicht einen nahtlosen Workflow.

## Akzeptanzkriterien

- [ ] Wenn `maxTabs` erreicht ist und der Benutzer ein neues Dokument öffnet, wird automatisch der älteste Tab geschlossen
- [ ] Der ersetzte Tab wird aus der Tabs-Liste entfernt
- [ ] Das neue Dokument wird als letzter Tab hinzugefügt
- [ ] Die Reihenfolge der verbleibenden Tabs bleibt erhalten
- [ ] Die Änderung wird in den Persistenz-Layer übertragen

## Technische Details

### Betroffene Komponenten

- `EditorTabs` / Tab-Manager-Komponente
- `WorkspaceDB` für Persistenz

### Algorithmus

```
Wenn maxTabs erreicht UND neues Dokument ausgewählt:
    finde ältesten Tab (erster in der Liste)
    schließe diesen Tab
    öffne neuen Tab am Ende
```

### Datenfluss

1. User klickt auf Datei in Explorer
2. Prüfe ob maxTabs erreicht
3. Wenn ja → schließe ältesten Tab
4. Öffne neuen Tab mit ausgewählter Datei
5. Aktualisiere Persistenz

## Technische Details
