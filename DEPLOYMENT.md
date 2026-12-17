# Verdexa Deployment Guide — Eta Helix

## Environment Variables
Configure the following secrets in your hosting environment (never commit real secrets):
- `GEMINI_API_KEY`: Server-side Google GenAI key for species identification, plant health diagnosis, and the multilingual BioCam AI Assistant.
- `ADMIN_PASSCODE`: Optional administrator passcode for the Eta Helix Admin Portal (if omitted, the first-run inline claim flow establishes an scrypt-hashed admin credential).
- `SESSION_SECRET`: Optional HMAC token signing secret (defaults to a cryptographically random 32-byte key on boot).
- `APP_URL`: Public URL of the deployed service.

## Production Build & Start
```bash
npm install
npm run build
npm run start
```
The Express server listens on port `3000`, serves the Vite-built PWA assets from `dist/`, and exposes all `/api/*` endpoints.

## Database Migrations
- Local / self-hosted relational deployments can apply `migrations/001_initial_schema.sql` to PostgreSQL 15+.
- The built-in persistent store automatically initializes `data/verdexa-db.json` with verified botanical reference species and daily/weekly challenges.
