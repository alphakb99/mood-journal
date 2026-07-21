# Bei mir – Mood Journal

Eine kleine, mobile Journal-Web-App. Der erste Stand unterstützt:

- tägliche Stimmungsskala von 1 bis 100 mit Live-Anzeige
- Text und Kategorien für Einträge
- lokale Speicherung im Browser
- chronologische Timeline
- helle und dunkle Darstellung

## Lokal starten

Die App besitzt aktuell keine Build-Abhängigkeiten. `index.html` kann direkt geöffnet oder über einen lokalen Webserver ausgeliefert werden, zum Beispiel mit der VS-Code-Erweiterung Live Server.

Persönliche Einträge werden ausschließlich im `localStorage` des jeweiligen Browsers gespeichert und gehören nicht in das Git-Repository.

## Nächste Schritte

- installierbare PWA und Offline-Modus
- Bilder über Kamera oder Dateiauswahl
- Sprachnotizen über `MediaRecorder`
- Kalender und Urlaubssammlungen
- verschlüsselter Export und Backup
