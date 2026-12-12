# acv_base_postgre_nest_api — Project Standards

This file is the main reference for how this project is built. Read it, plus `prisma/prisma_rules.md`, before making any schema or codegen changes.

## Stack

- **Framework**: NestJS 11 (Fastify platform, not Express)
- **ORM**: Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`), PostgreSQL via `pg`
- **Validation**: Zod v4, via `nestjs-zod`
- **Auth**: `@nestjs/jwt`, `@nestjs/passport`, `argon2`, API key header auth (`passport-headerapikey`)
- **Cache/Queue**: Redis via `ioredis` / `@nestjs-modules/ioredis`
- **Files**: AWS S3 (`@aws-sdk/client-s3`, presigned URLs)
- **Realtime**: Socket.IO (`@nestjs/platform-socket.io`)
- **Scheduling**: `@nestjs/schedule`, `cron-parser`
- **Push/notifications**: `firebase-admin`
- **Error tracking**: `@sentry/nestjs`
- **Docs**: `@nestjs/swagger`
- **Config**: `@nestjs/config`
- **TypeScript**: target ES2021, decorators enabled, `strictNullChecks: false`, `noImplicitAny: false` (project intentionally runs a looser strict mode — don't add stricter types unless asked)
- **Lint/format**: ESLint (flat config) + Prettier — single quotes, trailing commas, `endOfLine: auto`

Exact dependency versions live in `package.json` — check it directly rather than assuming a version.

## Project structure

```
prisma/
  schema.prisma          # single schema file, source of truth for all models
  prisma.config.ts        # prisma config (schema path, migrations path, datasource url from env)
prisma_scripts/           # standalone codegen scripts (own package.json, own node_modules)
  codegen_configs.ts       # per-module config for generate_controller_service.ts
  generate_table_meta.ts
  generate_document_enums_db.ts
  generate_document_interfaces.ts
  generate_document_zod_schemas.ts
  generate_delete_plan.ts
  generate_controller_service.ts
  generate_cache_controller_service.ts
src/
  core_document/          # generated: EnumsDB.ts, Models.ts, ZodSchemas.ts
  core_table/              # generated: table_config.ts (MYTABLE, search/date/parent/child lists)
  core_delete_plan/        # generated: delete_plan.ts
  cache/                    # generated: cache.controller.ts, cache.service.ts
  generated_codegen/       # generated: per-module controller/service + documentation helpers
  <domain>/<module>/       # hand-written controllers/services for custom (non-CRUD) endpoints
```

**Never hand-edit files under `core_document/`, `core_table/`, `core_delete_plan/`, `cache/`, or `generated_codegen/`** — they're overwritten by the generators (`--force`). Custom logic belongs in separate files alongside the generated ones, or in hand-written modules.

## The codegen workflow (this is the core of this project)

Everything downstream of `prisma/schema.prisma` is generated from annotations in the schema (see `prisma/prisma_rules.md` for the full annotation reference: `@search`, `@awsKey`, `@date_time`, `@crud_schema_ignore`, `@delete_plan`, `@cache`, `@zod`, etc.).

**Standard flow after any schema change:**

1. Edit `prisma/schema.prisma` (following `prisma/prisma_rules.md`)
2. Discuss/update any other models affected by the change (parent/child relations, `@normalise_from` copies, `@delete_plan` on new child relations, indexes)
3. Once schema changes are approved: run `npx prisma generate` and `npx prisma db push`
4. Run the generators, in this exact order (later ones depend on earlier output):
   ```bash
   npm run generate_document_enums_db
   npm run generate_table_meta
   npm run generate_document_interfaces
   npm run generate_document_zod_schemas
   npm run generate_delete_plan
   npm run generate_cache_controller_service
   npm run generate_controller_service
   ```
5. For a table's basic CRUD controller/service: `generate_controller_service` reads `prisma_scripts/codegen_configs.ts` — a table must be added there (with `generate: true`) before this script will touch it. It flips `generate` back to `false` after running.
6. Discuss and hand-write any **custom (non-CRUD) endpoints** separately — they are not part of the generator flow.
7. `npm run format && npm run lint && npm run build && npm run test`

All generator scripts run with `--force` and will overwrite existing output without asking.

## Conventions the generators depend on

- Every field name that maps to a generated feature relies on `///` doc comments directly above (or inline after) the field — see `prisma/prisma_rules.md` for the full list and exact placement rules. Getting comment placement wrong silently breaks generation.
- AWS file/image field groups **must** be `*_url`, `*_key`, `*_name` together, with a descriptive `//` section comment (e.g. `// Profile Image`) directly above the group — the generator uses that comment text to name the generated schema.
- Every child list relation (`Child Child[]`) **must** have exactly one `/// @delete_plan delete|detach|restrict` — the delete-plan generator throws if any are missing or duplicated.

## Env / secrets

`.env` holds real credentials (DB URL, AWS keys, Redis password, Firebase key, etc.) and is gitignored. Never print, log, or write these values into any generated file, doc, or commit. Reference them only by variable name (e.g. `process.env.MAIN_POSTGRE_DATABASE_URL`).

## Standing workflow rules for schema work

- Discuss a schema change and its cascade impact on related tables **before** editing `schema.prisma`.
- Only run `npx prisma generate` / `npx prisma db push` after the schema edit has been explicitly approved.
- Only run the generator scripts after `db push` has succeeded.
- Basic CRUD is generated; custom/non-standard endpoints are discussed and written by hand in a separate controller/service.
