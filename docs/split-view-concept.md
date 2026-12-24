# Konzept: Arbeitsfläche mit bis zu zwei Bereichen

Status: Anforderungsklärung und technische Einschätzung; noch keine Implementierungs- oder Architekturentscheidung.

## Ziel und Bedienung

Der Explorer bleibt eine eigene, ein- und ausklappbare Seitenleiste. Daneben zeigt die Arbeitsfläche höchstens zwei Inhaltsbereiche nebeneinander. Jeder Bereich hat eine eigene Tableiste; ein Tab zeigt einen Chat, ein Markdown-Dokument, ein PDF oder eine andere vorhandene Dokumentansicht. Ein verschiebbarer Trenner verändert die Breite der Bereiche.

- Ein neuer Chat-Tab startet mit der Thread-Übersicht. Mehrere Chat-Tabs sind möglich; dieselbe Unterhaltung ist höchstens einmal geöffnet. Wird eine bereits offene Unterhaltung in einem neuen Übersichts-Tab ausgewählt, wechselt die App zu ihrem vorhandenen Tab und schließt den überflüssigen Tab. Für ungesendete Inhalte wird vorher nachgefragt.
- Auch Dokumente und PDFs sind in der ersten Version jeweils höchstens einmal geöffnet. Beim erneuten Öffnen wird ihr vorhandener Tab aktiviert. Zwei Ansichten derselben Datei sind später denkbar.
- Neue Dokumente und PDFs öffnen standardmäßig links, neue Chat-Tabs rechts, unabhängig davon, wie vorhandene Tabs manuell angeordnet wurden. Ist nur ein Chat ohne Dokument geöffnet, steht er zunächst allein; beim Öffnen eines Dokuments entsteht der Split mit Dokument links und Chat rechts. Ein neuer Chat erzeugt bei Bedarf den rechten Bereich.
- Tabs lassen sich zwischen Bereichen verschieben. Beim Ziehen zeigen schmale Drop-Zonen links und rechts an, wo ein neuer Split entstehen kann. Zusätzlich bietet das Tab-Menü eine per Tastatur erreichbare Aktion zum Öffnen in einer neuen Gruppe. Maximal zwei Bereiche bleiben bestehen; wird ein Bereich durch Schließen oder Verschieben seines letzten Tabs leer, verschwindet er.
- Das bisherige Symbol zum Ausklappen des rechten Chat-Panels entfällt. Ein neuer Chat-Tab ist über das App-Menü und eine Schaltfläche an der Tableiste erreichbar.
- Beim ersten Start und nach einem Layout-Reset sind Explorer, Dokumentbereich und Chat-Tab mit Thread-Übersicht vorgesehen; ohne offenes Dokument steht der Chat zunächst allein.
- Auf zu schmalen Fenstern wird vorübergehend nur der zuletzt fokussierte Bereich angezeigt. Eine sichtbare Umschaltung öffnet den anderen; bei ausreichender Breite erscheinen wieder beide. Die Anordnung bleibt erhalten.
- Bereiche, Tab-Zuordnung und aktive Tabs werden gespeichert und beim Neustart wiederhergestellt. Fehlende Dateien oder Threads müssen bei der Wiederherstellung robust behandelt werden. Ungesendete Composer-Entwürfe und Anhänge bleiben wie bisher auf die App-Sitzung beschränkt.

## Interaktion mit Chat und Dokumenten

- „Auswahl an Chat senden“ verwendet den zuletzt verwendeten Chat-Tab. Existiert keiner, wird ein neuer Chat-Tab mit Thread-Übersicht geöffnet; der Anhang bleibt für die anschließende Thread-Auswahl oder einen neuen Thread verfügbar. Das Ziel muss erkennbar sein.
- Dokumentbezogene Chat-Aktionen verwenden das zuletzt fokussierte Dokument, auch wenn danach der Chat fokussiert wird. Die Zuordnung soll anhand des Dokumentnamens erkennbar sein.
- Eine im Chat gewählte Quelle oder ein Dateianhang öffnet ein noch nicht geöffnetes Dokument im anderen Bereich und erzeugt bei Bedarf einen Split. Ist das Dokument bereits geöffnet, wird sein vorhandener Tab aktiviert.
- Das Schließen eines Chat-Tabs behandelt eine laufende Antwort wie das bisherige Einklappen: Die Ansicht verschwindet, der Stream läuft bei geöffneter App weiter. Die gespeicherte Unterhaltung bleibt über die Thread-Übersicht erreichbar. Ungesendete Entwürfe oder Anhänge lösen vor dem Verwerfen eine Nachfrage aus. Eine Fortsetzung nach vollständigem Beenden der App ist nicht vorgesehen.
- Für KI-Vorschläge gilt der Status quo. Ein Wechsel der aktiven Unterhaltung behält die vorhandene Schutzabfrage und deren Verwerfungsregeln bei; das bloße Schließen der Chat-Ansicht verwirft nicht selbst Vorschläge. Insbesondere dürfen durch mehrere Tabs keine Vorschläge dem falschen Thread oder Dokument zugeordnet werden.

## Bestehende Architektur und technische Einschätzung

Die Arbeitsfläche in `App` besteht aktuell aus fest zugeordneten Explorer-, Editor- und Chat-Panels. Der `workspace-panel-state`-Controller verwaltet deren Größen, Sichtbarkeit, Responsive-Regeln, Fokus und Persistenz. Der bisherige responsive Zwei-Panel-Modus wählt feste Panels aus und ist kein frei belegbarer Split. Das neue Verhalten benötigt daher ein Arbeitsflächenmodell für bis zu zwei Tab-Gruppen und eine Anpassung der bestehenden Controller- und Speicherregeln, einschließlich der Migration alter Layout- und Tab-Daten.

Die Dokument-Tabs und eine globale aktive Dokument-ID liegen heute im App-Zustand; das EditorPanel verwendet die ID unter anderem für Toolbar und aktive Ansicht. Zwei gleichzeitig sichtbare Dokumente erfordern eine aktive Ansicht pro Gruppe und eine eindeutige zuletzt fokussierte Dokumentidentität. Bestehende Dokumentidentität, Änderungs-, Speichern-, Quellen- und Schließvorgänge bleiben maßgeblich. PDF-Laden, Rendering, Annotationen, Serialisierung und Speichern bleiben auf den bestehenden PDF.js-Grenzen; kein zweites PDF-Modell oder -Speicherpfad ist vorgesehen (ADR 0013).

Die installierte Bibliothek `react-resizable-panels` 4.11.0 stellt Gruppen, horizontale Trenner, Größenänderung und Tastaturbedienung des Trenners bereit. Sie verwaltet nicht die hier benötigte Zuordnung oder das Verschieben von Tabs. Der vorhandene Drag-and-drop-Mechanismus von `react-complex-tree` 2.6.1 ist für den Explorer-Baum integriert; seine Eignung für Tab-Gruppen ist gesondert zu prüfen. Drag-and-drop braucht eine zugängliche Alternative.

Tiptap 3.31.3 und PDF.js 6.3.289 bleiben für ihre bestehenden Inhaltsansichten zuständig. Für jede gleichzeitig sichtbare Ansicht sind Lebensdauer, Fokus und dokumentbezogene Aktionen zu prüfen, ohne die bestehende Dokumentinfrastruktur zu duplizieren.

Die bestehende assistant-ui-Integration (`@assistant-ui/react` 0.15.17, `@assistant-ui/ai-sdk` 0.0.4) hat eine zentral ausgewählte Unterhaltung und zentral verwaltete ausstehende Chat-Anhänge. Ihre Runtime verwendet bereits `backgroundThreads: true`; ein Integrationstest belegt, dass ein Stream nach einem Thread-Wechsel weiterlaufen kann. Das belegt noch nicht, dass zwei Chat-Threads gleichzeitig sichtbar sein können oder ein geschlossener Tab denselben Lebenszyklus erhält. Beides muss mit den installierten öffentlichen SDK-Schnittstellen und der bestehenden Integration geprüft werden. ADR 0014 begrenzt die bestehende Übergangsbrücke ausdrücklich: keine neuen Abhängigkeiten von ihren privaten SDK-Schnittstellen einführen. Thread-Historie bleibt im bestehenden IndexedDB-Adapter; keine parallele Chat-Runtime oder Persistenz auf Verdacht schaffen.

Die technische Machbarkeit ist grundsätzlich gegeben; der genaue Aufwand für gleichzeitige Chat-Ansichten, threadbezogene Entwürfe und Vorschlagsverhalten bleibt bis zur SDK-Prüfung offen. Der Umbau betrifft mehr als die Tableiste: Navigation, Fokus, Wiederherstellung, Anhänge, Vorschläge und laufende Streams müssen mit mehreren Ansichten konsistent zusammenspielen.

## Prüf- und Umsetzungsfragen

- Welche öffentlichen assistant-ui-Schnittstellen der installierten Version erlauben zwei gleichzeitig sichtbare, unabhängig bedienbare Threads mit bestehender Thread-Liste und Hintergrundverarbeitung, ohne ADR 0014 zu verletzen?
- Wie werden aktuelle globale Zustände für Thread-Auswahl, Nachrichten, Entwürfe, Anhänge und Vorschlags-Schutz den jeweiligen Tabs bzw. Threads zugeordnet, ohne SDK-Verhalten oder Persistenz zu duplizieren?
- Wie bleiben bestehende Dokument- und PDF-Instanzen beim Verschieben erhalten oder werden sicher wieder eingebunden, insbesondere bei ungespeicherten Änderungen, laufenden Requests und aktiver Quellennavigation?
- Wie werden alte Layout- und Tab-Daten migriert und Wiederherstellungen behandelt, wenn Dokumente oder Threads nicht mehr erreichbar sind?
- Wie interagieren Vorschlags-Schutz und die existierende Nachfrage beim Wechsel der aktiven Unterhaltung mit gleichzeitig sichtbaren Chat-Tabs? Maßgeblich ist das bestehende Verhalten, keine neue Vorschlagslogik.

Die Verifikation soll bestehende Controller- und App-Integrations-Seams nutzen und insbesondere Tab-Zuordnung, zugängliches Verschieben, Wiederherstellung, Dokumentziel, Hintergrund-Stream beim Schließen und die bestehenden Vorschlags- und Speicherverträge abdecken. Tests sollen WritingIDE-Verhalten prüfen, nicht SDK-Interna nachtesten.
