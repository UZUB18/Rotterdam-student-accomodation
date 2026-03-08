# Rotterdam Accommodation Tracker

Local-first desktop app for collecting Rotterdam accommodation options for September 2026.

## Stack

- Tauri v2
- React + TypeScript + Vite
- SQLite via Rust command layer
- Leaflet + OpenStreetMap

## Features

- Save listings with links, price, deposit, furnishing, room size, notes, and status
- Upload local listing images and keep remote image URLs
- Track tags and extra links for the same listing
- Geocode Rotterdam addresses with Nominatim and preview the pin before saving
- Browse results as a filterable list or on a synchronized map
- Archive listings by default and permanently delete when needed
- Persist UI filters and the last selected page locally

## Local setup

1. Install Node.js 20+.
2. Install Rust with the stable toolchain.
3. Install Tauri prerequisites for Windows if they are not already present.
4. From the project root, run:

```powershell
npm install
npm run tauri dev
```

## Notes

- Local uploaded images are copied into the app data directory and referenced from SQLite.
- Follow-up reminders on the overview screen are detected from notes when you include an ISO date like `2026-06-15`.
- The app defaults the city to Rotterdam for new entries.
