# Database change policy

- Make every database schema or data-shape change through a numbered, checked-in SQL migration under `server/migrations/`.
- Do not apply ad hoc schema changes directly to Supabase. Review the migration in the repository first, then apply it as an explicit task step.
- Keep migrations ordered and additive where practical. Never rewrite a migration that has already been applied. Add a follow-up migration for corrections.
- Record database design decisions in `server/db-design.md` when tables, relationships, access rules, or important data behavior change.
- Keep credentials in ignored local environment files. Never put secrets in migrations, source files, commits, or logs.
