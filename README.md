# Posilování

Osobní evidence cvičení pro telefon: zápis sérií, historie, pokrok a upravitelné plány.
Web běží na https://pskyrik.github.io/posilovani/ a publikuje se z větve `main`.

- Čisté HTML, CSS a JavaScript, bez sestavení a bez závislostí.
- Záznamy jsou jen v prohlížeči telefonu (`localStorage`). Do repozitáře nepatří žádné osobní záznamy ani zálohy.
- Nabídka cviků je v `exercises.js`. Nové cviky se do telefonu doplní samy, uložené záznamy se nemění.
- Citáty na úvodní obrazovku jsou v `quotes.js`, u každého je autor, zdroj a původní znění.
- Po každé změně souborů zvyšte verzi `CACHE` v `sw.js`, jinak telefon zůstane u staré verze.
- Místní spuštění: `python3 -m http.server` a http://localhost:8000.
- Písmo Barlow Condensed je pod licencí SIL OFL, viz `fonts/LICENSE.txt`.
- Ranky, normy pro jednotlivé cviky a postava jsou v `ranks.js`. Rank se vždy počítá ze záznamů, nikam se neukládá.
