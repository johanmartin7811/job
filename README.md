# Jobbtrackr 🇸🇪

En svensk jobbansökning-tracker — håll koll på din jobbsökning utan stress.

## Kom igång

```bash
git clone https://github.com/johanmartin7811/job.git
cd job
npm install
npm run seed     # Skapa demo-konto
npm start        # Starta backend (3001) + frontend (3000)
```

Öppna `http://localhost:3000` i webbläsaren.

## Demo-inloggning

| Email | Lösenord |
|-------|----------|
| `demo@jobbtrackr.se` | `demo1234` |

## Struktur

```
├── app/              # SPA-app (Kanban-bräde, auth)
├── server/           # Express API + SQLite
├── src/              # Frontend-källkod
│   ├── app/          # Huvudapplikationen
│   └── job-link-parser.js  # URL-parser för jobbsajter
├── data/             # SQLite databas
├── index.html        # Landing page
├── seed.js           # Demo-data seeder
└── vite.config.mjs   # Vite-konfiguration
```

## Funktioner

- 📋 **Kanban-bräde** — 8 statuskolumner, drag & drop
- 🔐 **Autentisering** — registrering, inloggning med JWT
- 🔔 **Notiser** — in-app panel + påminnelser
- 🔗 **Länk-hämtning** — klistra in jobbannons-URL, auto-fyll
- 📊 **Statistik** — KPI:er, statusfördelning
- 💾 **Datahantering** — export/import JSON
- 🎨 **Mörkt tema** — #191724 bakgrund, amber #f6c177 accent
- 🇸🇪 **Svenskt UI** — genomgående

## Tech stack

- **Frontend:** Vite, vanilla JS, CSS custom properties
- **Backend:** Express.js, SQLite (better-sqlite3), JWT
- **Fonts:** Outfit (headings), JetBrains Mono (kod)