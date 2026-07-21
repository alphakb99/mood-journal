# Bei mir – Mood Journal

Eine kleine, mobile Journal-Web-App. Der erste Stand unterstützt:

- tägliche Stimmungsskala von 1 bis 100 mit Live-Anzeige
- Text und Kategorien für Einträge
- lokale Speicherung über IndexedDB mit automatischer Übernahme alter Einträge
- vollständiger JSON-Export und Import für Backups
- bis zu 6 komprimierte Bilder pro Eintrag
- bis zu 3 Sprachmemos pro Eintrag mit maximal 10 Minuten Aufnahmezeit
- tägliche To-do-Liste mit erledigten Aufgaben in der Timeline
- chronologische Timeline
- helle und dunkle Darstellung

## Lokal starten

Die App besitzt aktuell keine Build-Abhängigkeiten. `index.html` kann direkt geöffnet oder über einen lokalen Webserver ausgeliefert werden, zum Beispiel mit der VS-Code-Erweiterung Live Server.

Persönliche Einträge werden ausschließlich in IndexedDB im jeweiligen Browser gespeichert und gehören nicht in das Git-Repository. Über den Bereich „Datensicherung“ lassen sie sich als JSON-Datei exportieren und auf einem anderen Gerät wieder importieren.

## Nächste Schritte

- installierbare PWA und Offline-Modus
- Kalender und Urlaubssammlungen
- verschlüsseltes Backup
