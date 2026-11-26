# CareClarify production data migration plan

## Current runtime

The checked-in application uses the custom `@prisma/orm-sqlite` runtime and a local `dev.db` file. That runtime is SQLite-specific: `DATABASE_URL` and `DIRECT_URL` are intentionally documented but are not yet consumed by the application. Do not deploy the current database runtime to a serverless environment.

## Safe migration boundary

No database migration is included in this change. Moving to Neon/PostgreSQL requires a PostgreSQL-compatible data-access layer and a generated contract for that target. It must be approved after selecting the final Neon project and connection model, because it changes the persistence architecture.

Before that work:

1. Copy `dev.db` and the full `uploads/` directory to offline backup storage.
2. Run `node scripts/verify-local-data.mjs` and save its count-only output.
3. Provision a Neon database and provide `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) through the deployment secret manager.
4. Generate a PostgreSQL schema and use an import tool that inserts in dependency order: users, documents, analyses, chat sessions, then chat messages. It must preserve existing numeric IDs and timestamps.
5. Compare source/destination counts and run foreign-key checks before changing application traffic.
6. Keep the original SQLite file and local uploads immutable until the new deployment has been reviewed and restored from backup successfully.

## Private file migration

The storage layer now supports local development and Vercel private Blob storage without changing `Document.filePath`. Existing records continue to point to their local flat file keys. After creating a private Blob store and setting `BLOB_READ_WRITE_TOKEN`, use a one-time, reviewed migration that copies every file under `uploads/` to the private store using its existing filename. Verify each object exists before enabling production traffic. Do not delete local files as part of that migration.

## Required deployment configuration

- Create a **private** Vercel Blob store, not a public store.
- Create an Upstash Redis REST database for rate limiting.
- Configure Google OAuth redirect URL as `https://YOUR_DOMAIN/api/auth/callback/google`.
- Set `AI_PROVIDER=gemini`; production intentionally rejects Ollama.
- Set all variables listed in `.env.example` through the hosting provider, never in source control.
- Use only synthetic health data for the hackathon demonstration.
