# Offline-App-Toggle und sicherer Cache-Lebenszyklus in den Settings

## Status

Archiviert – implementiert und anschließend wieder entfernt.

## Ursprüngliches Ziel

Ein Settings-Toggle sollte den app-eigenen Offline-App-Zustand darstellen. Nach erfolgreicher browsernativer Installation sollte er aktiv sein. Eine Deaktivierung sollte nach Bestätigung den kontrollierten Service Worker und die App-Shell-Caches entfernen, ohne lokale Einstellungen, Chats oder Workspace-Berechtigungen zu löschen.

## Ergebnis

Die Funktion wurde zunächst umgesetzt, einschließlich Toggle, Installationsstatus, Bestätigungsdialog sowie selektivem Worker-/Cache-Rückbau. Bei der manuellen Prüfung zeigte sich jedoch, dass Desktop-Installation, Taskleisten-Symbol und Browser-PWA-Daten unterschiedliche, vom Browser bzw. Betriebssystem kontrollierte Lebenszyklen haben.

Auf Produktentscheidung wurde Issue 126 deshalb vollständig zurückgebaut. Die Anwendung verwaltet keine eigene Deinstallations- oder Cache-Cleanup-Aktion mehr. Das Entfernen einer installierten App sowie das Aufräumen von Website-Daten erfolgt wieder ausschließlich über Browser und Betriebssystem.

## Entfernte Bestandteile

- Offline-App-Toggle und Bestätigungsdialog in den Assistant Settings
- Selektives Unregister des Service Workers und Löschen von App-Shell-Caches
- Dazugehörige Orchestrator-, Komponenten- und App-Tests
- Konzeptanforderungen zum Toggle und zum Cache-Lebenszyklus

## Verbleibender Umfang

Die PWA-Installations-, Offline- und Update-Funktionen aus Issues 124, 125 und 127 bleiben bestehen. Insbesondere ist der gespeicherte Installationszustand weiterhin erforderlich, damit das Header-Installationsbanner nach erfolgreicher browsernativer Installation korrekt verborgen bleibt; er ist kein Rest der archivierten Settings-Funktion.
