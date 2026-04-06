# HAAZIQ

## Database Migration and Data Portability

To make sure another local system can get both schema and data after pulling your code, use the workflow below.

### 1) Run schema + base data locally

```bash
npm run db:setup
```

If you also want the larger clinical demo dataset:

```bash
npm run db:setup:demo
```

### 2) Export current DB values into a tracked SQL snapshot

```bash
npm run db:snapshot:export
```

This generates:

- `src/db/snapshots/data.sql`

Commit this file to git when you want to share current database values with the team.

### 3) Restore DB values on another local machine

After pulling latest code and setting the same `DATABASE_URL` style for that machine:

```bash
npm run migrate
npm run db:snapshot:import
```

## Notes

- `migrate` keeps schema changes versioned in `src/migrations`.
- `db:snapshot:*` shares actual row data across machines.
- Importing snapshot data assumes target tables already exist (run migrations first).