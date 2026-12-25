# Konzept: Arbeitsfläche mit bis zu zwei Bereichen

Status: Produktkonzept und technische Einschätzung. Dokument-Split und Tab-Verschieben sind in den Issues 307 und 308 umgesetzt und warten auf Review; Chat-Integration und responsive Umschaltung stehen noch aus.

## Ziel und Bedienung

Der Explorer bleibt eine eigene, ein- und ausklappbare Seitenleiste. Daneben zeigt die Arbeitsfläche höchstens zwei Inhaltsbereiche nebeneinander. Jeder Bereich hat eine eigene Tableiste; ein Tab zeigt einen Chat, ein Markdown-Dokument, ein PDF oder eine andere vorhandene Dokumentansicht. Ein verschiebbarer Trenner verändert die Breite der Bereiche.

- Es gibt höchstens einen Chat-Tab. Wird er aus geschlossenem Zustand geöffnet, startet er mit der Thread-Übersicht. Ist er bereits geöffnet, aktiviert ein erneuter Aufruf den vorhandenen Tab an seiner aktuellen Position, ohne die Unterhaltung zurückzusetzen.
- Auch Dokumente und PDFs sind in der ersten Version jeweils höchstens einmal geöffnet. Beim erneuten Öffnen wird ihr vorhandener Tab aktiviert. Zwei Ansichten derselben Datei sind später denkbar.
- Neue Dokumente und PDFs öffnen standardmäßig links, der geschlossene Chat-Tab rechts. Bereits geöffnete Tabs behalten ihre manuell gewählte Position. Ist nur ein Chat ohne Dokument geöffnet, steht er zunächst allein; beim Öffnen eines Dokuments entsteht der Split mit Dokument links und Chat rechts. Das Öffnen des geschlossenen Chats erzeugt bei Bedarf den rechten Bereich.
- Tabs lassen sich zwischen Bereichen verschieben. Beim Ziehen zeigen schmale Drop-Zonen links und rechts an, wo ein neuer Split entstehen kann. Zusätzlich bietet das Tab-Menü eine per Tastatur erreichbare Aktion zum Öffnen in einer neuen Gruppe. Maximal zwei Bereiche bleiben bestehen; wird ein Bereich durch Schließen oder Verschieben seines letzten Tabs leer, verschwindet er.
- Das bisherige Symbol zum Ausklappen des rechten Chat-Panels entfällt. Der Chat-Tab ist über das App-Menü und eine Schaltfläche an der Tableiste zu öffnen oder zu aktivieren.
- Beim ersten Start und nach einem Layout-Reset sind Explorer, Dokumentbereich und Chat-Tab mit Thread-Übersicht vorgesehen; ohne offenes Dokument steht der Chat zunächst allein.
- Auf zu schmalen Fenstern wird vorübergehend nur der zuletzt fokussierte Bereich angezeigt. Eine sichtbare Umschaltung öffnet den anderen; bei ausreichender Breite erscheinen wieder beide. Die Anordnung bleibt erhalten.
- Bereiche, Tab-Zuordnung und aktive Tabs werden gespeichert und beim Neustart wiederhergestellt. Fehlende Dateien oder Threads müssen bei der Wiederherstellung robust behandelt werden. Ungesendete Composer-Entwürfe und Anhänge bleiben wie bisher auf die App-Sitzung beschränkt.

## Interaktion mit Chat und Dokumenten

- „Auswahl an Chat senden“ verwendet den einzigen Chat-Tab. Existiert keiner, wird ein Chat-Tab mit Thread-Übersicht geöffnet; der Anhang bleibt für die anschließende Thread-Auswahl oder einen neuen Thread verfügbar. Das Ziel muss erkennbar sein.
- Dokumentbezogene Chat-Aktionen verwenden das zuletzt fokussierte Dokument, auch wenn danach der Chat fokussiert wird. Die Zuordnung soll anhand des Dokumentnamens erkennbar sein.
- Eine im Chat gewählte Quelle oder ein Dateianhang öffnet ein noch nicht geöffnetes Dokument im anderen Bereich und erzeugt bei Bedarf einen Split. Ist das Dokument bereits geöffnet, wird sein vorhandener Tab aktiviert.
- Das Schließen eines Chat-Tabs behandelt eine laufende Antwort wie das bisherige Einklappen: Die Ansicht verschwindet, der Stream läuft bei geöffneter App weiter. Die gespeicherte Unterhaltung bleibt über die Thread-Übersicht erreichbar. Ungesendete Entwürfe oder Anhänge lösen vor dem Verwerfen eine Nachfrage aus. Eine Fortsetzung nach vollständigem Beenden der App ist nicht vorgesehen.
- Für KI-Vorschläge gilt der Status quo. Ein Wechsel der aktiven Unterhaltung behält die vorhandene Schutzabfrage und deren Verwerfungsregeln bei; das bloße Schließen der Chat-Ansicht verwirft nicht selbst Vorschläge. Vorschläge dürfen keinem falschen Thread oder Dokument zugeordnet werden.

## Bestehende Architektur und technische Einschätzung

Die Arbeitsfläche in `App` enthält Explorer, Dokument-Arbeitsfläche und ein bislang eigenes Chat-Panel. Die Issues 307 und 308 haben zwei Dokument-Tab-Gruppen mit Verschieben, Fokus und Wiederherstellung eingeführt. Der `workspace-panel-state`-Controller verwaltet bestehende Größen, Sichtbarkeit, Responsive-Regeln und Persistenz. Chat-Ansicht und responsive Umschaltung müssen auf die vorhandenen Gruppen aufbauen.

Das EditorPanel verwaltet die Gruppenzuordnung und aktiven Ansichten; die globale aktive Dokument-ID bestimmt unter anderem dokumentbezogene Aktionen. Zwei gleichzeitig sichtbare Dokumente erfordern weiterhin eine eindeutige zuletzt fokussierte Dokumentidentität. Bestehende Dokumentidentität, Änderungs-, Speichern-, Quellen- und Schließvorgänge bleiben maßgeblich. PDF-Laden, Rendering, Annotationen, Serialisierung und Speichern bleiben auf den bestehenden PDF.js-Grenzen; kein zweites PDF-Modell oder -Speicherpfad ist vorgesehen (ADR 0013).

Die installierte Bibliothek `react-resizable-panels` 4.11.0 stellt Gruppen, horizontale Trenner, Größenänderung und Tastaturbedienung des Trenners bereit. Sie verwaltet nicht die hier benötigte Zuordnung oder das Verschieben von Tabs. Issue 308 verwendet native Drag-Ereignisse und dieselben Gruppentransitionen wie das zugängliche Tab-Menü. Diese Wege sollen auch für Chat gelten.

Tiptap 3.31.3 und PDF.js 6.3.289 bleiben für ihre bestehenden Inhaltsansichten zuständig. Für jede gleichzeitig sichtbare Ansicht sind Lebensdauer, Fokus und dokumentbezogene Aktionen zu prüfen, ohne die bestehende Dokumentinfrastruktur zu duplizieren.

Die bestehende assistant-ui-Integration (`@assistant-ui/react` 0.15.17, `@assistant-ui/ai-sdk` 0.0.4) hat eine zentral ausgewählte Unterhaltung und zentral verwaltete ausstehende Chat-Anhänge. Ihre Runtime verwendet bereits `backgroundThreads: true`; ein Integrationstest belegt, dass ein Stream nach einem Thread-Wechsel weiterlaufen kann. Das belegt noch nicht, dass ein geschlossener Chat-Tab denselben Lebenszyklus erhält. Schließen und Wiederöffnen müssen mit den installierten öffentlichen SDK-Schnittstellen und der bestehenden Integration geprüft werden. ADR 0014 begrenzt die bestehende Übergangsbrücke: keine neuen Abhängigkeiten von ihren privaten SDK-Schnittstellen einführen. Thread-Historie bleibt im bestehenden IndexedDB-Adapter; keine parallele Chat-Runtime oder Persistenz auf Verdacht schaffen.

Die technische Machbarkeit ist grundsätzlich gegeben. Der einzelne Chat reduziert den Integrationsaufwand; offen bleibt insbesondere der Lebenszyklus laufender Streams beim Schließen und Wiederöffnen. Navigation, Fokus, Wiederherstellung, Anhänge und Vorschlags-Schutz müssen mit den Dokumentgruppen konsistent zusammenspielen.

## Prüf- und Umsetzungsfragen

- Wie bleibt die bestehende assistant-ui-Runtime beim Schließen und Wiederöffnen des einzigen Chat-Tabs erhalten, ohne ADR 0014 zu verletzen oder eine zweite Runtime einzuführen?
- Wie bleiben bestehende Dokument- und PDF-Instanzen beim Verschieben erhalten oder werden sicher wieder eingebunden, insbesondere bei ungespeicherten Änderungen, laufenden Requests und aktiver Quellennavigation?
- Wie werden alte Layout- und Tab-Daten migriert und Wiederherstellungen behandelt, wenn Dokumente oder Threads nicht mehr erreichbar sind?
- Wie bleiben Vorschlags-Schutz und die existierende Nachfrage beim Wechsel der aktiven Unterhaltung erhalten? Maßgeblich ist das bestehende Verhalten, keine neue Vorschlagslogik.

Die Verifikation soll bestehende Controller- und App-Integrations-Seams nutzen und insbesondere Tab-Zuordnung, zugängliches Verschieben, Wiederherstellung, Dokumentziel, Hintergrund-Stream beim Schließen und die bestehenden Vorschlags- und Speicherverträge abdecken. Tests sollen WritingIDE-Verhalten prüfen, nicht SDK-Interna nachtesten.
