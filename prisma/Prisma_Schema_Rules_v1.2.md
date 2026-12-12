# Prisma Schema & Code Generation Rules

**Version:** 1.2  
**Status:** Locked specification  
**Approved through:** 8 October 2026  
**Stack:** NestJS, Prisma, PostgreSQL, Zod and Redis  
**Audience:** Backend developers, schema reviewers and code-generator maintainers

## How to use this reference

This document records the approved base-project rules. Stable IDs R01-R33 are retained. R34 adds the approved Custom Update APIs contract. These identifiers support team reviews, future conversations and schema-validation findings. This Markdown is the v1.2 reference; an earlier PDF is not a v1.2 replacement. Use the Markdown for copying code and supplying context to future tools.

MUST denotes a requirement. MUST NOT denotes prohibited behavior. Implementation decision denotes a detail not fully specified by the locked rules; it must not be silently invented. Validators and generators must implement the applicable checks described in Appendix G. The newly approved R34 and required section still need their corresponding script updates; this document does not claim that existing scripts already support them. Application runtime behavior requires its own implementation and tests; this document does not certify an application schema.

Most examples are excerpts: referenced models, enums and fields must exist in the application. Appendix B provides one complete reference model and supporting enum. Custom annotations are application metadata in comments, not native Prisma features. The Markdown retains actual inline annotation lines for copying and parser review.

Prisma syntax validation, custom-rule validation and runtime verification are separate gates. This document covers schema design, generated reads/writes, responses, codegen groups and caching, rather than implementation of email, SMS, payment or storage providers.

## Reading map

| Part | Rules | Subject |
| --- | --- | --- |
| Schema foundations | R01-R08 | Naming, sections, annotations, types, keys and ownership |
| Files and relationships | R09-R17 | File groups, exclusions, relations, deletion, normalization and indexes |
| Validation and writes | R18-R25 | Zod, defaults, arrays, dates, filters, automatic codes and history |
| Query and response contract | R26-R28 | Ten inputs, aliases, nested counts and five response types |
| Generation and caching | R29-R33 | Groups, generated metadata, cache APIs and reset behavior |
| Custom update endpoints | R34 | Explicit update API names, record selectors and editable field allowlists |
| Review tools | Appendices A-H | Catalog, reference model, validation checklist, examples, handoff and service structure |

## R01. Naming conventions

| Element | Convention | Example |
| --- | --- | --- |
| Model | PascalCase | MasterVehicle |
| Scalar field | snake_case | vehicle_number |
| Primary-key field | Descriptive snake_case | vehicle_id |
| Parent relation field | P_ModelName | P_Department |
| Child relation field | C_ModelName | C_Employee |
| Model portion of generated methods | snake_case | master_vehicle |

Relation fields are the intentional exception to scalar snake_case. When the same model appears through several parent relationships, purpose suffixes distinguish foreign keys, relation fields and normalized fields.

```prisma
employee_id_created_by String @db.Uuid
P_Employee_CreatedBy Employee @relation("Project_Employee_CreatedBy", fields: [employee_id_created_by], references: [employee_id])
employee_name_created_by String @default("") @db.VarChar(100) /// @normalise_from P_Employee_CreatedBy.employee_name
```

Use purposes such as CreatedBy, ApprovedBy, Primary and Secondary consistently. Never resolve a repeated model by guessing the first relation.

## R02. Required model skeleton

Every model MUST retain these sections in order, even when empty. This is a structural template, not a complete database model.

```prisma
model TableName {
  // Primary Field

  // File Inline

  // Main Field Details

  // Other Field Details

  // Admin Managed

  // CRUD Schema Ignore

  // Custom Update APIs

  // Metadata

  // Relations - Parent

  // Relations - Child

  // Composite Unique Constraint

  // Indexes

  // Cache APIs
}
```

Repeatable subsections sit below their base section:

```prisma
// File Inline - Profile Image (employee_profile_image)
// File Inline - Resume (employee_resume)
// Other Field Details - Contact Details
// Other Field Details - Employment Details
```

Profile Image supplies messages; employee_profile_image supplies field and generated-method prefixes. Custom Update APIs MUST appear exactly once, after CRUD Schema Ignore and before Metadata, even when it contains no annotations. It contains API declarations, not database field declarations. Cache APIs is always last, below Indexes. R34 defines the custom update annotation.

## R03. Annotation placement and parsing

Field and relation annotations MUST be inline triple-slash comments. Several directives may share one comment. Model grouping goes on the opening declaration line.

```prisma
employee_name String @default("") @db.VarChar(100) /// @search @join_direct @zod {"type":"string","required":true,"trim":true,"min_length":1,"max_length":100,"case":"title_case"}
```

```prisma
model Employee { /// @codegen EmployeeManagement
```

The second example is an opening-line excerpt. Model-level configuration uses standalone double-slash directives in its designated section: cache metadata inside Cache APIs, and @update_api inside Custom Update APIs. Do not attach these configurations to a scalar or relation field.

```prisma
// Cache APIs
// @cache_scope {"fields":[]}
```

The source parser must recognize sections, JSON payloads and relation identifiers. Unknown directives, invalid JSON, unsupported properties and contradictions are errors. Report the rule, model, field/relation and source location. Ordinary explanatory comments are not directives. Custom metadata MUST NOT be written as native attributes such as @autogenerate.

## R04. Allowed Prisma data types

| Prisma field type | Allowed @zod.type |
| --- | --- |
| String | string |
| Int | int |
| Float | float |
| Boolean | boolean |
| Declared enum | enum |
| DateTime | date, date_time, time |
| Json | json_object, json_array |
| String[] | string_array |
| Int[] | int_array |
| Float[] | float_array |
| Declared enum array | enum_array |

Nullable forms are allowed where null has intentional meaning. Native attributes must match the Prisma scalar. Model relations such as Department? and Employee[] are not scalar types.

Reject Decimal, BigInt, Bytes, Unsupported(...) and unlisted scalar arrays. Reject these Zod type names: number, double, decimal, bigint, object, json, array, boolean_array and double_array. Do not silently convert a rejected name into an allowed type.

## R05. Primary keys

Use UUID version 7 and PostgreSQL UUID storage:

```prisma
employee_id String @id @default(uuid(7)) @db.Uuid
```

The key identifies updates/deletions and is not an editable ordinary update field. Business codes and integer sequences are separate fields. A primary key may supply a stable ordering tie-breaker. UUID primary-key generation must not be confused with business-code formatting.

## R06. Main and other fields

Ordinary client-managed fields belong in Main Field Details or Other Field Details. Every ordinary field there MUST have applicable Zod metadata. Named subsections group related values.

```prisma
// Other Field Details - Contact Details
employee_email String @default("") @db.VarChar(200) /// @zod {"type":"string","required":false,"default_value":"","trim":true,"min_length":0,"max_length":200,"case":"lower"}
employee_mobile String @default("") @db.VarChar(30) /// @zod {"type":"string","required":false,"default_value":"","trim":true,"min_length":0,"max_length":30,"case":"preserve"}
```

Names do not imply semantic validation. These rules normalize and bound employee_email; they do not themselves verify email syntax. Additional format-specific syntax is not part of the locked string property set.

## R07. Admin-managed and CRUD-ignored fields

Admin Managed fields are available only through an authorized admin write schema and still need Zod metadata.

```prisma
// Admin Managed
is_featured Boolean @default(false) /// @zod {"type":"boolean","required":false,"default_value":false}
```

CRUD Schema Ignore excludes fields from ordinary generated write input. It includes sequences, computed strings and internal values.

```prisma
// CRUD Schema Ignore
internal_sequence Int @default(0)
```

Input exclusion does not imply output exclusion. Use @find_ignore for find responses. Generated fields need their dedicated metadata and must not be unrestricted client assignments. An explicitly declared custom update API may expose a non-generated, non-computed CRUD-ignored field when it has applicable @zod metadata; its ordinary CRUD exclusion still applies. Admin Managed access restrictions remain in force. Presence behavior follows R18 and R34.

## R08. Metadata and status

```prisma
// Metadata
status Status @default(Active)
added_date_time DateTime @default(now()) /// @date_time
modified_date_time DateTime @default(now()) @updatedAt() /// @date_time
```

Shared generation rules provide metadata behavior. Status changes use ordinary updates; do not automatically generate a separate update_status API. A dedicated status update exists only if it is explicitly requested by a valid @update_api declaration under R34. Enum filtering covers status. Timestamps need date annotations. Raw SQL maintenance must explicitly maintain modification timestamps when appropriate; application update behavior must not be assumed for raw statements.

## R09. Inline file groups

An inline file contains exactly eight non-nullable fields:

```prisma
// File Inline - Profile Image (employee_profile_image)
employee_profile_image_file_type FileType @default(NoFile) /// @find_ignore
employee_profile_image_url String @default("") @db.VarChar(300)
employee_profile_image_key String @default("") @db.VarChar(300) /// @file_key @find_ignore
employee_profile_image_name String @default("") @db.VarChar(300) /// @find_ignore
employee_profile_image_description String @default("") @db.VarChar(2000) /// @find_ignore
employee_profile_image_size Int @default(0) /// @find_ignore
employee_profile_image_metadata Json @default("{}") /// @find_ignore
employee_profile_image_file_provider FileProvider @default(NoFileProvider) /// @find_ignore
```

Only the URL appears in default find output. Repeat @find_ignore on the other seven fields. Absence means NoFile, NoFileProvider, empty strings, zero size and empty metadata. Do not use optional strings. Messages use the label: Profile Image updated successfully; Profile Image deleted successfully.

Shared file/storage validation replaces repeated ordinary Zod rules. The eighth field is <prefix>_file_provider of enum type FileProvider with default NoFileProvider. Provider choices are project-specific enum members. The current provider adapters target S3 and GoogleDrive; additional members such as Cloudflare require their own implementation. The storage utility reads the provider from the record; it must not infer S3 for every file.

## R10. Child file models

Multiple files use child models such as ProjectImage or VendorDocument. Their payload follows the same eight-field contract:

```prisma
file_type FileType @default(NoFile) /// @find_ignore
file_url String @default("") @db.VarChar(300)
file_key String @default("") @db.VarChar(300) /// @file_key @find_ignore
file_name String @default("") @db.VarChar(300) /// @find_ignore
file_description String @default("") @db.VarChar(2000) /// @find_ignore
file_size Int @default(0) /// @find_ignore
file_metadata Json @default("{}") /// @find_ignore
file_provider FileProvider @default(NoFileProvider) /// @find_ignore
```

Retain the full model skeleton, key, metadata and parent relations. Classify the owning relation:

```prisma
C_ProjectImage ProjectImage[] /// @generate_child_file_schema @delete_plan_delete
```

Use provider-neutral @file_key, not the historical @awsKey. Cleanup and reset run through shared utilities, not S3-specific schema assumptions. Child file rows remain owned by their main/direct parent: no standalone general file CRUD service is generated. The owner exposes presigned, create and delete file endpoints, without a separate external-file update endpoint. Its create_update DTO can also synchronize owned file rows as described in Appendix H.

## R11. Find-output exclusion

```prisma
password_hash String @default("") @db.VarChar(300) /// @find_ignore
```

@find_ignore applies to roots, parents, children, nested children, aliases, custom fields and caches. Internal reads may fetch hidden values for joining, access checks or cleanup, but must not expose them in find responses. Internal IDs used to assemble nested results also remain hidden unless selected and readable. CRUD input ownership is independent of find exclusion.

## R12. Relationships and parent input

Use P_ for parents and C_ for children. A single occurrence needs no purpose suffix; repeated occurrences all need one.

```prisma
department_id String @db.Uuid /// @zod {"type":"string","required":true}
P_Department Department @relation("Department_Employee", fields: [department_id], references: [department_id])
```

Inverse relation:

```prisma
C_Employee Employee[] @relation("Department_Employee") /// @generate_child_other_schema @delete_plan_restrict
```

Optional relation:

```prisma
employee_id_approved_by String? @db.Uuid /// @zod {"type":"string","required":false,"default_value":null}
P_Employee_ApprovedBy Employee? @relation("Project_Employee_ApprovedBy", fields: [employee_id_approved_by], references: [employee_id])
```

Match relation identifiers on both ends. UUID structure comes from UUID/relationship metadata; services check parent existence and permitted access. In a Custom Update API, omitted parent input preserves the link; null detaches only optional links. Ordinary create_update parent input uses the same required/optional DTO contract as creation. Empty normalization follows default_value: null. Do not apply general case conversion to identifiers.

Compact runtime metadata requires every parent relation to reference exactly one parent primary-key field. Composite foreign keys and references to alternate unique fields are rejected under this compact contract; composite business unique constraints remain allowed.

The foreign key MUST be the exact parent primary-key name, optionally followed by an underscore and a scalar purpose suffix. Every normalized copy MUST preserve its exact source-field name plus that same suffix. For an unpurposed relation, the suffix is empty. Repeated parents require distinct nonempty suffixes and matching P_/C_ PascalCase purposes.

```prisma
employee_id_create_by String @db.Uuid /// @zod {"type":"string","required":true}
P_Employee_CreatedBy Employee @relation("User_CreatedBy", fields: [employee_id_create_by], references: [employee_id])
employee_name_create_by String @default("") @db.VarChar(100) /// @normalise_from P_Employee_CreatedBy.employee_name
```

This is one relationship excerpt from a model with repeated Employee parents. Its inverse on Employee is C_User_CreatedBy. The scalar suffix is create_by, extracted from employee_id_create_by. It is not guessed by converting CreatedBy to English or snake_case. The schema permits this explicit suffix spelling; the FK and every normalized copy must agree. In metadata, store suffix without its leading underscore.

Invalid examples: created_by_id, created_by_name, employee_name_modified_by attached to P_Employee_CreatedBy, or a missing required normalized copy. The validator reports these model-wise.

## R13. Child classifications and ownership

Every child relation has exactly one classification:

| Annotation | Category |
| --- | --- |
| @generate_child_file_schema | File owner |
| @generate_child_direct_schema | Direct owner |
| @generate_child_link_schema | Link owner |
| @generate_child_history_schema | History owner |
| @generate_child_other_schema | Non-owning reference |

Every model MUST have exactly one generation ownership: either one parent-level @codegen marker, or one incoming child relation classified as file, direct, link or history. These choices are mutually exclusive. Other relationships are non-owning references and do not satisfy ownership. Validate this across the complete schema and codegen groups, not just one group. Main and direct child models have their own CRUD methods inside their group. Files, links and history belong to their owner; other references generate no duplicate CRUD. A history relation must not expose arbitrary editable history CRUD. Classification does not imply a delete plan.

## R14. Delete plans

Every child relation has exactly one plan:

| Annotation | Behavior |
| --- | --- |
| @delete_plan_delete | Delete children according to their plans |
| @delete_plan_restrict | Prevent deletion while matching children exist |
| @delete_plan_detach | Remove the link and retain child records |

Detach requires nullable FKs and an optional parent relation. Set the detached FK to null and reset all associated normalized values to their declared defaults. Validate restrictions before mutation. Delete descendants according to their plans before the root, in the main delete transaction. Collect file keys and providers before row deletion, but delete storage objects only after the database commit. After commit, recompute join_details for surviving detached records and propagate their changed join values to their descendants, then refresh affected caches. Storage, join or cache cleanup failure does not undo the successful database deletion. Aggregate errors and log once at the service boundary. Traversal must prevent repeated processing and cycles, respect nested restrictions and coordinate file cleanup and invalidation. Database referential actions must be compatible with the application plan; a conflicting action is not a substitute for that plan.

## R15. Normalized parent values

@join_direct and @join_details belong on the source model. Children use @normalise_from with the exact P_ relation.

```prisma
// Main Field Details
department_code String @default("") @db.VarChar(30) /// @join_direct @zod {"type":"string","required":true,"trim":true,"min_length":1,"max_length":30,"case":"upper"}
department_name String @default("") @db.VarChar(100) /// @join_direct @zod {"type":"string","required":true,"trim":true,"min_length":1,"max_length":100,"case":"title_case"}

// CRUD Schema Ignore
department_details String @default("") @db.VarChar(150) /// @join_details department_code,department_name
```

Details use ordered source fields from the same table and join with comma plus space. Missing values become a hyphen; zero and false remain values. Compute details before propagating copies. Recompute the source model's join_details before a normalization refresh, even when it has no referencing children. When changed copies feed a child's own join fields or join_details, recalculate that child and propagate the changed values onward. Guard against cycles and repeated work. The maintenance utility accepts prisma, model and id; an empty id selects all rows, while a nonempty UUID selects that source row only.

```prisma
department_code String @default("") @db.VarChar(30) /// @normalise_from P_Department.department_code
department_name String @default("") @db.VarChar(100) /// @normalise_from P_Department.department_name
department_details String @default("") @db.VarChar(150) /// @normalise_from P_Department.department_details
```

Example output: DEP_001, Accounts or DEP_001, -. Every field marked @join_direct or @join_details MUST have exactly one correctly named @normalise_from copy in every referencing parent relation, including file, link, history and other child types. Copies must preserve source type and capacity; a nullable source requires a nullable copy so null values can be preserved. They are internally maintained, not arbitrary client overrides. Re-parenting refreshes them and detach resets them. Validate source existence, storage compatibility and target length. There is no @join_image_url; image URLs use direct copying.

## R16. Unique constraints and intentional nulls

```prisma
employee_code String? @unique @db.VarChar(50) /// @zod {"type":"string","required":false,"default_value":null,"trim":true,"min_length":1,"max_length":50,"case":"upper"}
```

```prisma
@@unique([organisation_id, employee_code])
```

Use single or composite uniqueness according to scope. Optional unique absence normally becomes null. Ordinary strings use non-null empty defaults and ordinary numbers use defaults such as zero. Use ? only when null has intentional meaning, including optional relations and dates. Update uniqueness checks exclude the current record and use the complete scope. Pre-checks improve messages; database constraints protect concurrent writes.

## R17. Explicit indexes

Declare indexes for unique fields/sets, @search, @date_filter and @number_filter. Explicit indexes alongside unique constraints are intentional even when redundant. Preserve additional manual indexes needed by finds and relationships.

```prisma
// Composite Unique Constraint
@@unique([organisation_id, employee_code])

// Indexes
@@index([organisation_id, employee_code])
@@index([employee_name])
@@index([joining_date])
@@index([salary])
```

The named fields must exist. Check ordered field sets on composite definitions. Never delete manually designed indexes simply because they were not inferred. This declaration rule does not guarantee optimal performance for every search; application query tuning remains necessary.

## R18. Zod types, presence and defaults

The complete allowlist is:

```ts
type ZodDataType =
  | 'string' | 'int' | 'float' | 'boolean' | 'enum'
  | 'date' | 'date_time' | 'time'
  | 'json_object' | 'json_array'
  | 'int_array' | 'float_array' | 'string_array' | 'enum_array';
```

Common metadata:

```json
{"type":"string","label":"Employee Code","required":false,"default_value":null}
```

Type is required on explicitly annotated fields. A label may be generated from the name. Prisma constrains nullability. The normal create_update DTO uses the same field validation rules for create and update: required scalar inputs remain required, and omitted optional scalar inputs receive the configured default. It is a full scalar write contract, not a general sparse PATCH. Omission-preserving exceptions are inline file groups, owned child lists and manual-only auto-code updates. Custom Update APIs are sparse: only supplied editable fields are validated and assigned, and omission MUST NOT materialize their defaults. Their identifying on_fields inputs are always mandatory. R34 defines this specialized contract.

| Input with default_value null | Optional-field result |
| --- | --- |
| Missing optional scalar in ordinary create_update | null |
| Explicit null | null if nullable |
| Empty string | null |
| Whitespace after enabled trimming | null |
| Numeric zero for int/float | null |
| Valid nonempty/nonzero value | Validate and retain |
| Missing editable field in Custom Update APIs | Preserve existing value |

Numeric string zero becomes null only through enabled numeric coercion on a numeric field. String zero remains a string. False, empty arrays and empty objects MUST NOT become null through truthiness. Explicit empty/zero updates clear the value when the null-default rule applies.

Required input cannot be satisfied silently by defaults; input normalized to null fails required validation. For a custom update, omission is permitted but a supplied required field must still satisfy its required/nonempty constraints. Non-null defaults used for optional input must pass validation. A required field may retain a database default without letting it bypass API requiredness. Invalid supplied values produce errors, not fallback defaults.

## R19. Scalar validation properties

| Type | Type-specific properties |
| --- | --- |
| string | trim, min_length, max_length, case |
| int | min_value, max_value, coerce |
| float | min_value, max_value, coerce, decimal_places, rounding |
| boolean | None |
| enum | Optional allowed_values restriction |

Allowed cases and representative outputs:

| Case | Output |
| --- | --- |
| preserve | Original text unchanged |
| lower | employee profile name |
| upper | EMPLOYEE PROFILE NAME |
| sentence_case | Employee profile name |
| camel_case | employeeProfileName |
| snake_case | employee_profile_name |
| pascal_case | EmployeeProfileName |
| title_case | Employee Profile Name |

Trim and case conversion precede length checks. Sentence case lowercases the text then capitalizes its first letter. Camel and snake conversion recognize separators and existing camel boundaries. Password inputs must not silently inherit trimming or case conversion.

```prisma
rating Float @default(0) /// @zod {"type":"float","required":false,"default_value":0,"min_value":0,"max_value":5,"decimal_places":2,"rounding":"reject","coerce":true}
```

Ints reject fractions. Numbers must be finite. Coercion must consume the complete numeric string, not accept a prefix such as 12abc. Empty/null input follows R18 rather than accidental conversion. Rounding accepts reject or round: at two places, 1.256 fails or becomes 1.26. Without decimal_places, do not restrict or round decimal places. Do not invent an unspecified rounding policy.

Booleans accept actual true/false values. Derive enums from Prisma; allowed_values must be a subset. Validate ranges and database limits. Trim on int and decimal_places on string are errors. Generic common-utils transformations do not replace request validation.

## R20. Typed arrays and JSON containers

Typed arrays use min_items, max_items, unique and an item object. The outer type determines the item type; item contains only that type's supported validations.

```prisma
tags String[] @default([]) /// @zod {"type":"string_array","required":false,"default_value":[],"min_items":0,"max_items":20,"unique":true,"item":{"trim":true,"min_length":1,"max_length":50,"case":"lower"}}
quantities Int[] @default([]) /// @zod {"type":"int_array","required":false,"default_value":[],"min_items":0,"max_items":100,"unique":false,"item":{"min_value":0,"max_value":100000,"coerce":true}}
allowed_statuses Status[] @default([]) /// @zod {"type":"enum_array","required":false,"default_value":[],"min_items":0,"max_items":10,"unique":true}
```

Request-validation uniqueness runs after normalization: [" Active ", "active"] fails with trimming, lowercase and unique enabled. Frontend/controller Zod validation rejects the duplicates. Data cleanup methods do not throw exceptions and may deduplicate already validated values when unique is enabled. Item bounds differ from array-length bounds; item defaults and validation belong inside item.

```prisma
settings Json @default("{}") /// @zod {"type":"json_object","required":false,"default_value":{}}
activity_data Json @default("[]") /// @zod {"type":"json_array","required":false,"default_value":[],"min_items":0,"max_items":100}
```

json_object requires a top-level object; json_array requires an array. Nested values must be JSON-compatible. Mixed JSON arrays are allowed; use typed arrays for typed primitive items. JSON strings are not automatically parsed. These container checks do not validate arbitrary internal business properties. Database-null handling must distinguish SQL null from JSON literal null during implementation.

## R21. Dates, times and date filters

Every date/time field needs @date, @date_time or @time matching its validation meaning.

```prisma
joining_date DateTime? @db.Date /// @date @date_filter @zod {"type":"date","required":false,"default_value":null,"min_date":"2000-01-01"}
appointment_date_time DateTime? @db.Timestamptz(3) /// @date_time @date_filter @zod {"type":"date_time","required":false,"default_value":null}
```

| Type | Range properties | Representative input |
| --- | --- | --- |
| date | min_date, max_date | 2026-10-01 |
| date_time | min_date_time, max_date_time | 2026-10-01T10:30:00+05:30 |
| time | min_time, max_time | 10:30:00 |

Date, date_time and time request inputs are always strings. Reject invalid calendars. Date-only values retain their calendar date, without timezone shifts across days. Date-time values follow shared timezone conversion. Time-only input must not invent an application date. @date_filter enables range filtering; validate bounds and convert instants through shared utilities.

Core lookup models are TimeZone and DateFormat. Explicit where ranges preserve operators such as inclusive gte and exclusive lt. Generated convenience-DTO names and naive date-time interpretation remain implementation decisions consistent with these semantics.

## R22. Search, enum and numeric filters

@search is for searchable strings, not int, float, boolean, enum or date fields. UUID identifiers use ID matching rather than substring search.

```prisma
employee_name String @default("") @db.VarChar(100) /// @search @zod {"type":"string","required":true,"trim":true,"min_length":1,"max_length":100,"case":"title_case"}
experience_years Int @default(0) /// @number_filter @zod {"type":"int","required":false,"default_value":0,"min_value":0,"max_value":60}
```

@number_filter enables numeric ranges. Reject reversed bounds. Enum filtering already covers status. Combine conditions without allowing client input to overwrite mandatory access predicates. Declare indexes according to R17.

## R23. Automatic sequences and formatted codes

Use a sequence source and a formatted field:

```prisma
// Main Field Details
device_manufacturer_code String @default("") @unique @db.VarChar(100) /// @search @auto_generate {"type":"format","source":"device_manufacturer_code_int","prefix":"MN_","pad":4,"when":"empty","on_update":"manual_only"} @zod {"type":"string","required":false,"default_value":"","trim":true,"min_length":0,"max_length":100,"case":"upper"}

// CRUD Schema Ignore
device_manufacturer_code_int Int @default(0) @unique /// @auto_generate {"type":"sequence","scope":[],"start":1}
```

Example output: MN_0001, MN_0002. No UUID is used for this code. Allocate the sequence on create even when a manual code is supplied. Empty create code generates a value; nonempty code retains its validated value. The sequence is not ordinary editable input.

On update, omitted/empty code preserves the existing code. A nonempty manual value can replace it after uniqueness checks. This specialized behavior takes precedence over ordinary empty-string assignment. The generated final value must also fit the field and constraints.

Scoped sequence example:

```prisma
vendor_sub_id Int @default(0) /// @auto_generate {"type":"sequence","scope":["user_id"],"start":1}
```

Every scope field must exist on the same model and be suitable for that scope. Enforce corresponding composite uniqueness. Allocate atomically; unprotected MAX plus one is prohibited. A zero database default does not replace allocation. Counter storage, transaction/retry details and collisions are implementation work; gapless numbering is not promised.

## R24. Default ordering and priority

Every @order_by object MUST contain field, priority and direction. priority is a positive safe integer, unique across the model. direction is asc or desc. The generated runtime entry retains all three properties.

On a scalar, field MUST equal the annotated field name:

```prisma
sub_category_name String @default("") @db.VarChar(100) /// @order_by {"field":"sub_category_name","priority":4,"direction":"asc"} @zod {"type":"string","label":"Sub Category Name","required":true,"trim":true,"min_length":1,"max_length":100,"case":"title_case"}
sub_category_code String @default("") @db.VarChar(50) /// @order_by {"field":"sub_category_code","priority":5,"direction":"asc"} @zod {"type":"string","label":"Sub Category Code","required":false,"default_value":"","trim":true,"min_length":0,"max_length":50,"case":"upper"}
```

On a P_ parent relation, field is relative to the parent model. Repeat @order_by on the same declaration to order by more than one parent field. This is the only repeatable directive on a field/relation; the parser must preserve every occurrence.

```prisma
P_UserOrganisation UserOrganisation @relation(fields: [organisation_id], references: [organisation_id]) /// @order_by {"field":"organisation_name","priority":1,"direction":"asc"}
P_MasterSparePartCategory MasterSparePartCategory @relation(fields: [spare_part_category_id], references: [spare_part_category_id]) /// @order_by {"field":"category_name","priority":2,"direction":"asc"} @order_by {"field":"category_code","priority":3,"direction":"asc"}
```

The FK scalars, inverse relations and all normalise copies must also exist; these snippets show annotation placement only. A relative nested path such as P_MasterCountry.country_name is allowed when every intermediate relation is a to-one parent. Do not repeat the annotated parent prefix inside field.

Generated metadata for MasterSparePartSubCategory:

```ts
order_by: [
  { field: 'P_UserOrganisation.organisation_name', priority: 1, direction: 'asc' },
  { field: 'P_MasterSparePartCategory.category_name', priority: 2, direction: 'asc' },
  { field: 'P_MasterSparePartCategory.category_code', priority: 3, direction: 'asc' },
  { field: 'sub_category_name', priority: 4, direction: 'asc' },
  { field: 'sub_category_code', priority: 5, direction: 'asc' },
  { field: 'spare_part_sub_category_id', priority: 6, direction: 'asc' },
]
```

Entries are sorted by priority, not declaration position. Append the root primary key ascending at max priority + 1 if it is absent. If no ordering is declared, use added_date_time ascending (priority 1), then the root primary key ascending (priority 2). Explicit root-PK ordering keeps its declared direction and position. Reserve a safe integer priority for the appended tie-breaker.

The runtime compiler converts a resolved entry to Prisma orderBy input:

```ts
// Metadata entry:
{ field: 'P_UserOrganisation.organisation_name', priority: 1, direction: 'asc' }
// Prisma orderBy item:
{ P_UserOrganisation: { organisation_name: 'asc' } }
```

priority belongs to metadata and must not be passed as a Prisma field. Parent ordering does not require returning the parent in the response. Child-to-many paths, JSON/scalar-list terminals, unknown fields, duplicate full paths, repeated priorities and malformed directions are errors. A parent relation annotation controls the containing model's ordering; it does not rewrite the parent model's own default.

Every loaded collection uses its own model default. Nonempty custom ordering replaces the relevant default. Alias fallback remains: nonempty alias order, then nonempty base-table order, then schema default. The ten query-composition keys remain unchanged. Do not mutate dto.order_by to add defaults; resolve the effective order separately.

## R25. History on tracked-field changes

```prisma
service_status ServiceStatus @default(Pending) /// @history_table VehicleServiceHistory @zod {"type":"enum","required":false}
C_VehicleServiceHistory VehicleServiceHistory[] /// @generate_child_history_schema @delete_plan_restrict
```

Compare persisted old/new values and insert history only when a tracked value changes. Save the main create/update first, including its owned file/link changes as applicable. Insert field history after the successful main write, outside its transaction. History insertion and join propagation MUST NOT make the successful main create/update fail or roll back. Aggregate their failures at the service boundary. The history rules identify child FK, old/new fields and change timestamp; do not invent ambiguous mappings. History is internal, not arbitrary child editing. Select its delete plan independently. An initial create does not produce an old/new change-history entry under the reviewed sample behavior. The same change tracking applies to explicitly declared Custom Update APIs.

## R26. Ten query-composition inputs

```ts
load_parents
load_parents_list
load_child
load_child_list
load_child_count
load_child_count_list
order_by
fields
where
table_aliases
```

Validate all ten composition inputs before executing any data query. Base Zod validates data shapes and primitive types; prisma_find_utils validates model/relation/alias membership, paths, readable fields and applicable operators before execution. These coexist with root search, pagination and formatting. Loading modes are No, Yes and Custom. Yes refers to applicable direct root relations, not unlimited recursion. Request deeper relations and aliases explicitly with Custom.

Loading lists use paths. Configuration entries use table/alias names only:

```json
{
  "load_parents": "No",
  "load_parents_list": [],
  "load_child": "Custom",
  "load_child_list": ["C_VehicleService", "C_VehicleService.P_Vehicle"],
  "load_child_count": "Custom",
  "load_child_count_list": ["C_VehicleService"],
  "order_by": [{"C_VehicleService": [{"field":"service_date","direction":"desc"}]}],
  "fields": [{"C_VehicleService": ["vehicle_service_id", "service_code"]}],
  "where": [{"C_VehicleService": {"status": "Active"}}],
  "table_aliases": []
}
```

Each configuration entry has one target key; duplicates fail validation. Ordering is an ordered array. Fields are readable scalars only; relations remain in loading inputs. Missing/empty fields select the applicable default. Configuration applies wherever that resolved table/alias is requested, not a path-specific override. Fields/order/where do not automatically request relation loading.

The old where_relations, include_details, include_fields, include_fields_list and include_master_data mechanism is superseded for this new contract. MongoBaseQuerySchema is removed from the PostgreSQL base schema. Migrate old DTOs rather than applying two conflicting interpretations.

## R27. Aliases, nested counts and query validation

table_aliases contains only table and alias. Base names work directly without self-mapping. Conditions, ordering and fields belong in the main keys.

```json
{
  "load_parents": "No",
  "load_parents_list": [],
  "load_child": "Custom",
  "load_child_list": ["C_VehicleService", "C_VehicleService.C_VehicleServiceTask_Pending"],
  "load_child_count": "Custom",
  "load_child_count_list": ["C_VehicleService.C_VehicleServiceTask_Pending"],
  "table_aliases": [
    {"table": "C_VehicleServiceTask", "alias": "C_VehicleServiceTask_Pending"}
  ],
  "where": [
    {"C_VehicleServiceTask": {"status": "Active"}},
    {"C_VehicleServiceTask_Pending": {"task_status": "Pending"}}
  ],
  "order_by": [
    {"C_VehicleServiceTask": [{"field":"added_date_time","direction":"desc"}]}
  ],
  "fields": [
    {"C_VehicleServiceTask_Pending": ["vehicle_service_task_id", "task_name"]}
  ]
}
```

| Setting | Resolution |
| --- | --- |
| where | Base AND alias AND mandatory access conditions |
| order_by | Nonempty alias, then base, then schema default |
| fields | Nonempty alias, then base, then default readable fields |

Pending in a name does not imply a predicate. Contradictory base/alias conditions yield empty results, not overrides. An alias must resolve to a real relationship at its loading location. It is not a Prisma schema relation: query real relationships and assemble alias keys in the utility.

The last count-path segment is counted; preceding segments locate the object receiving _count. C_VehicleService.C_VehicleServiceTask_Pending puts this inside each loaded service:

```json
{"_count":{"C_VehicleServiceTask_Pending":3}}
```

Ordinary requests explicitly load containing objects for nested counts. Deep data loading includes necessary intermediate objects. Counts do not load terminal rows. Rows/counts for one alias use the same effective filter. Zero counts are 0; absent optional parents remain null. Fields do not suppress explicitly requested relations or _count.

Validate paths, accessible fields, operators, values and traversal limits. Reject duplicate aliases, scalar/reserved-key collisions, alias chains and ambiguous sources. Use the exact real relation as table when needed, such as P_Employee_ApprovedBy; do not add a third mapping property. Filtering returned related data does not remove roots automatically; root relation predicates handle that. A filtered-out singular parent is null in this response contract.

Per-child pagination and one aggregate across several descendant levels are outside v1.2. Nested per-record counts are supported. Batch reads/counts rather than issuing one query per parent.

## R28. Five response types

| Type | Purpose | Outer fields |
| --- | --- | --- |
| CUBR | Create/update | status, message, error, id, data |
| DBR | Delete | status, message, error |
| FBR | Find | status, message, error, page_data, data |
| SBR | Simple | status, message |
| CBR | Custom | status, message, error, data |

```json
{"status":true,"message":"Employee updated successfully.","error":"","id":"employee-id","data":{}}
```

```json
{"status":true,"message":"Employee deleted successfully.","error":""}
```

```json
{
  "status": false,
  "message": "Data not found.",
  "error": "",
  "page_data": {"total_count":0,"page_count":0,"next_page":false,"page_index":0},
  "data": []
}
```

```json
{"status":true,"message":"Cache cleared successfully."}
```

```json
{"status":true,"message":"Join fields updated successfully.","error":"","data":{"total_relations":3,"total_updated_rows":120}}
```

The reviewed response_utils contract returns status false, message Data not found. and data [] for an empty find, with error empty. This is an empty-result envelope, not an exception. Nonempty finds return status true. total_count is matching roots before pagination; page_count means returned record count, not pages; page_index is zero-based. An out-of-range page may be empty with a positive total. Generated finds return arrays; internal lookups may return a record or null.

CUBR carries the affected ID and optional returned data. Bulk/custom details belong inside CBR data, not project-specific outer fields. Use typed generics, safe errors and appropriate HTTP statuses. Do not expose database errors/stacks. Enforce exclusions and formatting before wrapping output.

## R29. Manual codegen-group settings

Maintain settings, not table lists, in codegen_groups.config.ts:

```ts
export type CodegenGroupConfig = {
  generate: boolean;
  code_path: string;
  documentation_path: string;
  file_name: string;
  level: number;
};

export const only_documentation = false;
export const include_documentation = false;

export const codegenGroups = {
  master_maintenance: {
    generate: false,
    code_path: 'src/masters/master_maintenance',
    documentation_path: 'src/generated_codegen/masters',
    file_name: 'MasterMaintenance',
    level: 2,
  },
} satisfies Record<string, CodegenGroupConfig>;
```

Mark main models with opening-line @codegen MasterMaintenance. Match file_name, not the object key. File names must be unique and each main model belongs to exactly one group. An owned child uses its owner classification instead of its own parent-level marker. Non-owning references use other; they do not grant ownership. Preserve grouped controllers/services rather than assuming one service per model. output_dir is removed: code_path and documentation_path are the explicit destinations. level is retained for folder/import structure relative to the group location.

## R30. Generated config and compact table metadata

Group configuration remains separate from runtime table metadata:

```ts
export type CodegenConfig = CodegenGroupConfig & {
  table_name_array: string[];
  child_link_table_name_array: string[];
  child_file_table_name_array: string[];
  child_direct_table_name_array: string[];
  child_history_table_name_array: string[];
  child_other_table_name_array: string[];
};
```

Generate main arrays from model markers and child arrays from direct child classifications. All five child arrays use actual source and target model names, such as MasterMaintenancePropertyType.MasterMaintenanceServiceCategory or CatalogCategory.CatalogItem. Do not include C_ or relation purpose suffixes in these generated configuration entries; those remain in the Prisma schema and runtime relationship metadata. Preserve schema order and empty arrays. Do not recursively promote reachable models into main arrays. generate=false and documentation-only controls apply to their group artifacts; shared runtime metadata includes all validated models.

MYTABLE has exactly 14 properties per model:

| Property | Runtime purpose |
| --- | --- |
| primary_key | Scalar primary-key field name |
| fields_list | All scalar names, including enum, JSON and scalar arrays; no relations |
| find_ignore_fields | Exclusions for every find projection |
| search_list | Fields marked @search |
| parents_list | Exact P_ relation names |
| child_list | Exact C_ relation names |
| date_fields | Fields marked @date |
| date_time_fields | Fields marked @date_time |
| time_fields | Fields marked @time |
| order_by | Resolved field paths, priority and direction |
| file_keys | key_field and provider_field pairs |
| join_fields | Parent @join_direct and @join_details field names, once per model |
| join_details | Computed field name mapped to its ordered same-model source-field names |
| update_joins | Child relation names and exact scalar suffixes |

Keep empty arrays. No duplicate root table_name, relation_targets map or per-child normalized-field mapping is stored. Example shape (referenced target models must also have metadata):

```ts
Employee: {
  primary_key: 'employee_id',
  fields_list: [
    'employee_id', 'employee_name', 'employee_details',
    'status', 'added_date_time', 'modified_date_time',
  ],
  find_ignore_fields: [],
  search_list: ['employee_name'],
  parents_list: [],
  child_list: ['C_UserOrganisation', 'C_User_Created', 'C_User_ModifiedBy'],
  date_fields: [],
  date_time_fields: ['added_date_time', 'modified_date_time'],
  time_fields: [],
  order_by: [
    { field: 'employee_name', priority: 1, direction: 'asc' },
    { field: 'employee_id', priority: 2, direction: 'asc' },
  ],
  file_keys: [],
  join_fields: ['employee_name', 'employee_details'],
  join_details: { employee_details: ['employee_name'] },
  update_joins: [
    { table_name: 'C_UserOrganisation', suffix: '' },
    { table_name: 'C_User_Created', suffix: 'created' },
    { table_name: 'C_User_ModifiedBy', suffix: 'modified_by' },
  ],
}
```

In update_joins, table_name intentionally means the exact child relation identifier, not a physical SQL table name. Resolve C_User_ModifiedBy to model User using the validated C_Model_Purpose convention. A model name is PascalCase with no underscores. The inverse P_ and C_ purpose strings must match exactly. Runtime aliases must first resolve to an existing relation.

For Employee -> C_User_ModifiedBy, reference_key is employee_id; child_key is employee_id_modified_by. For each source in Employee.join_fields, child_field is source + _modified_by. The target primary key comes from MYTABLE.User.primary_key. An empty suffix preserves the source name. Include an update_joins entry only when there are join_fields to propagate; all referencing relations must contain the required copies.

File mappings, for inline and child files respectively:

```ts
file_keys: [
  {
    key_field: 'employee_profile_image_key',
    provider_field: 'employee_profile_image_file_provider',
  },
]
// On a child file model:
file_keys: [
  { key_field: 'file_key', provider_field: 'file_provider' },
]
```

provider_field is a field name. Obtain the actual provider from row[mapping.provider_field]. Read the old record's key/provider for replacement or deletion. The eight-field schema defaults are independent of the storage adapter implementation.

Keep exactly these responsibilities in src/core_table:

| File | Responsibility |
| --- | --- |
| table_config.ts | Shared types, metadata helpers and list maps; imports and re-exports MYTABLE |
| table_meta_data.ts | Generated MYTABLE object only, with a type-only TableMeta import |
| table_delete_plan.ts | Generated model delete plans and DELETE_PLANS registry |

Services import metadata/types/helpers from table_config and delete plans directly from table_delete_plan. Do not re-export DELETE_PLANS or individual *_DP constants from table_config; this avoids a runtime import cycle and per-model manual barrel edits. Generate delete plan objects from MYTABLE and use type-only imports from table_config, rather than calling a helper through a cyclic runtime import. The metadata generator writes table_meta_data.ts; the delete-plan generator writes table_delete_plan.ts. table_config.ts contains the reusable types and methods. Objects are typed read-only; this is compile-time protection, not runtime deep-freezing. Import the shared module once through normal application imports; never re-read/rebuild it per request. Derive lookup sets once if needed.

Name lists validate existence and paths. They do not encode scalar operator types, relation cardinality, permissions or filter values. Full query validation must obtain these constraints from generated query schemas/code before executing data queries. In particular, getRelationModel validates naming/target existence but does not prove that a relation belongs to the current model; check parents_list/child_list at every path segment. Counts are allowed only on to-many relations, as enforced by generated query validation.

Do not put Zod definitions, delete plans, codegen settings, history mappings, auto-generation rules, custom update declarations or cache implementations in MYTABLE. Their generators read Prisma directly. The compact SQL convention assumes physical table and column names equal Prisma names in the configured default schema. Renaming @map/@@map is rejected by the metadata generator until a separately approved mapping mechanism exists; composite/non-primary FKs are rejected by the validator. No silently guessed SQL identifiers are permitted.

The new output is not a drop-in replacement for old update_join_utils that reads childs/normalise_updates, or old date/delete utilities expecting removed properties. Those consumers must be adapted to this contract before adoption. Computing join_details, handling null/default values and propagating changes transitively remain responsibilities of generated write/shared update code.

## R31. Cache annotations and API names

```prisma
// Cache APIs
// @cache_scope {"fields":["organisation_id"]}
// @cache {"simple_fields":["vehicle_id","vehicle_number"],"child_count_list":["C_VehicleService"],"child_data_list":["C_VehicleDocument"]}
// @cache_apis ["cache_simple","cache","cache_child_count","cache_child_data","cache_multiple","cache_child_count_multiple","cache_child_data_multiple"]
// @cache_refresh {"parents":["P_UserOrganisation"],"childs":["C_VehicleService","C_VehicleDocument"]}
```

| Enabled API | Controller/service method for MasterVehicle |
| --- | --- |
| cache_simple | get_master_vehicle_cache_simple |
| cache | get_master_vehicle_cache |
| cache_child_count | get_master_vehicle_cache_child_count |
| cache_child_data | get_master_vehicle_cache_child_data |
| cache_multiple | get_master_vehicle_cache_multiple |
| cache_child_count_multiple | get_master_vehicle_cache_child_count_multiple |
| cache_child_data_multiple | get_master_vehicle_cache_child_data_multiple |

Reset is reset_cache_master_vehicle. Templates are get_{table_name_snake_case}_{cache_api} and reset_cache_{table_name_snake_case}. Methods and cache namespaces remain model-specific even in shared group services.

Generate only listed APIs. Reject duplicate/unknown entries. Require nonempty readable simple_fields for cache_simple. Empty refresh lists are valid. Remove old individual @cache_api lines and @cache_options: TTL is a shared runtime setting.

## R32. Cache scopes and nested presets

Empty fields mean direct caching:

```prisma
// @cache_scope {"fields":[]}
```

A configured ID field partitions by that primary key or parent FK. Multiple APIs request several values of the configured field. Validate/deduplicate IDs. Empty IDs yield empty results, never all records. Check access before returning cache data. Apply ordering/pagination to combined results, not concatenated separately paginated partitions.

```json
{
  "simple_fields": ["vehicle_id", "vehicle_number"],
  "child_count_list": [
    "C_VehicleService",
    "C_VehicleService.C_VehicleServiceTask"
  ],
  "child_data_list": [
    "C_VehicleService",
    "C_VehicleService.C_VehicleServiceTask",
    "C_VehicleDocument"
  ]
}
```

Simple fields configure cache_simple. Count/data lists configure both corresponding single/multiple variants. Cache and cache_multiple return default readable root fields without these child presets. Simple projection may be narrowed, not expanded.

Nested count presets generate the ancestor loading needed to hold counts. This exception for preset expansion does not change ordinary explicit ancestor loading in R27. Do not load counted terminal rows unless requested as data. Data presets do not automatically request counts. Apply ordering and exclusions at every level.

Keys distinguish application/environment, generated method, scope, effective query, access context and formatting when formatted output is cached. Account for aliases, fields, conditions, ordering and pagination. Cache successful empty results, not failures. On cache-read failure use the database. Missing cached IDs must still receive database results. Protect current entries against stale in-flight fills after invalidation.

## R33. Cache reset and write dependencies

Invalidate affected current-model variants after database commit. Reviewed wrapper pattern using redis_utils:

```ts
async reset_cache_master_vehicle(
  organisation_id: string,
  parents: boolean = false,
  childs: boolean = false,
) {
  await reset_cache_model(
    this.redis,
    'MasterVehicle',
    organisation_id ? [organisation_id] : [],
    parents,
    childs,
  );
}
```

Adapt signatures to scope; direct caches need no artificial organisation ID. Enabled flags process only listed @cache_refresh real relations. Skip valid targets without cache APIs; invalid relation names are errors. Resolve each target's own scope. If precision cannot be established safely, invalidate the target more broadly instead of skipping it.

| Mutation | Reset coverage |
| --- | --- |
| Create | New matching lists, scopes and dependencies |
| Update | Old/new values, scopes and changed membership |
| Delete | Previous scope and dependent results |
| Status change | Lists, aliases and conditional counts |
| Inline file update/remove | Owner and results containing file data |
| Child-file mutation | Child and affected parent results |
| Normalization or bulk change | All affected scopes/tables; broaden if needed |

Capture old IDs before reassignment/deletion. Moving a service from vendor A to B resets both. A presigned URL without a record change does not reset record caches.

Explicit lists control additional propagation; query dependencies still require invalidation for related data, filters, ordering and counts. Prevent cycles and repeated resets. Use redis_utils with generated cache configuration, rather than circular injections between group services. Main metadata stays compact.

Generic caching has no master_admin_id, MAIN_ADMIN_ID or MAIN_ORGANISATION_ID exceptions. Enforce access restrictions. Use TTL and reliable invalidation retries. A reset failure does not undo a committed database write. Do not assume atomic database/Redis writes.

## R34. Custom Update APIs

### Required section and annotation

Every model MUST contain `// Custom Update APIs` after `// CRUD Schema Ignore` and before `// Metadata`, even when it has no custom APIs. Keep this section once per model. It holds configuration comments only; it does not declare database fields or change where the fields themselves belong.

Use one standalone double-slash annotation per API:

```prisma
  // CRUD Schema Ignore

  // Custom Update APIs
  // @update_api {"api_name":"update_vendor_contact_details","on_fields":["vendor_id"],"fields":["business_email","business_mobile"]}
  // @update_api {"api_name":"update_vendor_credit_limit","on_fields":["vendor_organisation_id","vendor_id"],"fields":["credit_limit","payment_days"]}
  // @update_api {"api_name":"update_vendor_category","on_fields":["vendor_id"],"fields":["vendor_category_id"]}

  // Metadata
```

These examples are excerpts from Vendor; every named field must exist on that model. The first annotation permits only contact fields; the second additionally requires organisation scope; the third changes a parent relationship through its FK.

An empty section remains present:

```prisma
  // CRUD Schema Ignore

  // Custom Update APIs

  // Metadata
```

The annotation has exactly three properties:

| Property | Type | Contract |
| --- | --- | --- |
| api_name | Nonempty snake_case string | Exact controller and service method name; do not add another model-name prefix |
| on_fields | Nonempty string array | Identifying fields on this model; all must be supplied and combined with AND |
| fields | Nonempty string array | Editable field allowlist for this API; only supplied values are updated |

`on_fields` is always an array, including for one field. `on_field`, `name`, `table`, `where` and other extra properties are not substitutes. Unknown properties are errors. Preserve annotation declaration order and each field-list order when generating code.

### Record identification

Every selector field must be a scalar field on the same model. The selector set MUST contain a complete primary key, a single-field unique key or all fields of a composite unique constraint. Additional selector fields may restrict the operation further. The supplied identifying values must establish uniqueness; a nullable unique field matched as null does not establish a single-record match.

All selectors are mandatory independently of their ordinary create_update `required` setting. Validate their data types and supported identifier constraints. UUID fields receive UUID validation; do not apply name/title case conversion to UUID identifiers. Never use a default identifying value to broaden or silently change the target.

Combine selectors and applicable service access constraints with AND. Do not drop organisation or other selector values after finding the primary key. A selector mismatch returns the normal not-found create/update response. A non-unique selector is a schema error, not permission to generate updateMany.

| on_fields example | Meaning |
| --- | --- |
| ["vendor_id"] | Identify by the primary key |
| ["vendor_organisation_id", "vendor_id"] | Identify the primary-key row within the supplied organisation |
| ["vendor_organisation_id", "vendor_code"] | Valid only if the complete pair has a declared unique constraint |
| ["vendor_organisation_id"] | Invalid unless that field itself uniquely identifies a row |

For composite identification, retain all conditions through the actual write. Resolve the persisted primary key for uniqueness exclusion, history, join propagation, cache refresh and the returned CUBR id.

### Request validation and omission

The DTO accepts only the identifying `on_fields` and the editable `fields`. Unknown input keys are rejected. All identifying fields and at least one editable field must be supplied. Optional-in-this-API means omission is allowed; it does not mean an invalid supplied value is accepted.

Reuse the declared `@zod` rules for each supplied editable field and the corresponding `d_*` cleanup method. Supplied required fields must still pass their nonempty/required validation. Preserve explicit `false`, `0`, empty arrays and empty objects when their rules allow them. A configured null default may convert an explicit empty string or numeric zero to null as defined in R18.

Do not apply defaults to an omitted editable field. Do not construct this schema by taking a defaulted full create_update schema and blindly calling partial: remove omission-triggered defaults so unprovided fields do not appear in the parsed update data. Distinguish key absence from an explicit nullable value.

Example complete custom update:

```json
{
  "vendor_organisation_id": "0199e550-5a70-7000-8000-000000000001",
  "vendor_id": "0199e550-5a70-7000-8000-000000000002",
  "credit_limit": 50000,
  "payment_days": 30
}
```

Example sparse custom update using the same API:

```json
{
  "vendor_organisation_id": "0199e550-5a70-7000-8000-000000000001",
  "vendor_id": "0199e550-5a70-7000-8000-000000000002",
  "payment_days": 45
}
```

The second request changes only payment_days; credit_limit remains its persisted value. An identifier-only request is rejected rather than treated as an update.

### Editable field eligibility

The `fields` entries are existing scalar fields on the model. A parent FK is supported: resolve and validate the referenced parent, enforce required/optional relationship behavior, connect or disconnect as appropriate, and populate every required normalized copy. Clearing an optional parent clears its FK and resets its normalized fields according to the approved defaults. Required parents cannot be detached.

Relations themselves, normalized copies, primary keys, automatic sequence/format fields, computed join_details fields and managed timestamps MUST NOT be directly writable. Inline file groups and child file/link/history mutations remain in their existing owner/file APIs, not this scalar custom-update annotation.

Ordinary writable fields reuse their @zod rules. Metadata status uses the shared enum rule when explicitly listed. A non-generated, non-computed field under CRUD Schema Ignore may be exposed by an explicit custom update declaration only when it has applicable @zod metadata. Admin Managed fields retain their existing access restrictions; declaring an API does not grant authorization.

### Save and secondary effects

1. Validate input before querying data; retain only supplied editable values.
2. Find the existing record with all on_fields and mandatory service constraints.
3. Resolve any supplied parent FK and clean supplied values through the datatype methods.
4. Merge old values with proposed changes for complete unique-scope checks. Exclude the current primary-key row. Keep database unique constraints as the final concurrent-write protection.
5. Recalculate affected join_details from the resulting record values and save the main update while retaining all target conditions.
6. After main-write success, insert tracked-field history and propagate changed direct/details joins. These independent secondary operations must not roll back or turn the committed main update into a failed write.
7. Refresh affected cache variants and dependencies, covering old and new scopes when they differ. Aggregate secondary errors and log once at the service boundary.
8. Return the existing CUBR envelope with the persisted primary key and the established optional-data behavior. A failed secondary operation may be reported without changing the successful main-write status.

Do not regenerate omitted manual-only codes or renumber sequence fields. If an API changes a field used as an automatic sequence scope, resolve that invariant explicitly before generating the operation; R34 does not define a new reassignment policy.

### Schema-validation obligations

Reject missing/misplaced/duplicate sections, annotations outside this section, malformed JSON, missing or unknown properties, invalid API names, empty arrays, duplicate selector/update fields, unknown fields, incomplete unique selectors, protected editable fields and missing validation rules. API names must not collide with another method generated in the same codegen group, including standard CRUD, file, cache and maintenance methods.

Custom update APIs are generated for main/direct child models that own ordinary service methods. They do not give file/link/history/other models a second CRUD ownership. Read these declarations directly from Prisma during schema/code generation; do not enlarge MYTABLE with custom API definitions.

## Appendix A. Annotation catalog

This is the approved custom vocabulary. Native Prisma attributes and ordinary section labels are separate.

| Annotation | Placement | Meaning / payload |
| --- | --- | --- |
| @codegen | Model opening line | Group file_name |
| @zod | Field inline | Type-specific JSON |
| @search | Field inline | Searchable string |
| @date_filter | Field inline | Date range filter |
| @number_filter | Field inline | Numeric range filter |
| @date | Field inline | Calendar date |
| @date_time | Field inline | Date-time value |
| @time | Field inline | Time of day |
| @find_ignore | Field inline | Find-output exclusion |
| @file_key | File key inline | Storage object key |
| @join_direct | Source field inline | Direct normalized copy |
| @join_details | Computed source inline | Ordered same-model source fields |
| @normalise_from | Child copy inline | P_relation.source_field |
| @generate_child_file_schema | Child relation inline | File owner |
| @generate_child_direct_schema | Child relation inline | Direct owner |
| @generate_child_link_schema | Child relation inline | Link owner |
| @generate_child_history_schema | Child relation inline | History owner |
| @generate_child_other_schema | Child relation inline | Non-owning reference |
| @delete_plan_delete | Child relation inline | Delete children |
| @delete_plan_restrict | Child relation inline | Restrict deletion |
| @delete_plan_detach | Child relation inline | Detach optional FK |
| @auto_generate | Field inline | Sequence/format JSON |
| @order_by | Scalar or P_ relation inline; repeatable | field/priority/direction JSON |
| @history_table | Tracked field inline | History child model |
| @update_api | Standalone // comment inside Custom Update APIs | api_name, on_fields and fields JSON |
| @cache_scope | Cache section | fields array |
| @cache | Cache section | simple_fields, child_count_list, child_data_list |
| @cache_apis | Cache section | Enabled API array |
| @cache_refresh | Cache section | parents and childs lists |

Do not revive @awsKey, @join_image_url, individual @cache_api, @cache_options, @child_views or dummy conditional relations. table_aliases is request metadata, not a Prisma annotation. The old cache_count/cache_child naming is superseded by the exact R31 names.

## Appendix B. Complete reference model

This direct-cache example retains every section. It is a reference model, not a production geography dataset. Configure its generation group:

```ts
export const codegenGroups = {
  master_geography: {
    generate: true,
    code_path: 'src/masters/master_geography',
    documentation_path: 'src/generated_codegen/masters',
    file_name: 'MasterGeography',
    level: 2,
  },
};
```

```prisma
enum Status {
  Active
  Inactive
}

model MasterCountry { /// @codegen MasterGeography
  // Primary Field
  country_id String @id @default(uuid(7)) @db.Uuid

  // File Inline

  // Main Field Details
  country_name String @default("") @db.VarChar(100) /// @search @order_by {"field":"country_name","priority":1,"direction":"asc"} @zod {"type":"string","label":"Country Name","required":true,"trim":true,"min_length":1,"max_length":100,"case":"title_case"}
  country_code String @unique @default("") @db.VarChar(10) /// @search @zod {"type":"string","label":"Country Code","required":true,"trim":true,"min_length":1,"max_length":10,"case":"upper"}

  // Other Field Details

  // Admin Managed

  // CRUD Schema Ignore

  // Custom Update APIs
  // @update_api {"api_name":"update_master_country_name","on_fields":["country_id"],"fields":["country_name"]}

  // Metadata
  status Status @default(Active)
  added_date_time DateTime @default(now()) /// @date_time
  modified_date_time DateTime @default(now()) @updatedAt() /// @date_time

  // Relations - Parent

  // Relations - Child

  // Composite Unique Constraint

  // Indexes
  @@index([country_name])
  @@index([country_code])

  // Cache APIs
  // @cache_scope {"fields":[]}
  // @cache {"simple_fields":["country_id","country_name"],"child_count_list":[],"child_data_list":[]}
  // @cache_apis ["cache_simple","cache"]
  // @cache_refresh {"parents":[],"childs":[]}
}
```

Expected methods include update_master_country_name, get_master_country_cache_simple, get_master_country_cache and reset_cache_master_country. There is no scope ID or administrator-ID dependency. Create input still requires name/code despite their database defaults. Metadata uses shared rules. Datasource/generator blocks belong to the target project and are not included here.

## Appendix C. Schema-validation checklist

This checklist covers both static schema checks and runtime review obligations. The accompanying validator implements the static checks; test runtime behavior separately. Do not claim an application schema passes simply because this reference exists.

| Check | Rule | Required result |
| --- | --- | --- |
| Names and purpose suffixes | R01, R12 | FK = parent PK + exact scalar suffix; inverse purpose names match |
| Sections, order and empty sections | R02 | Full skeleton retained |
| Annotation placement and payload | R03 | Valid source metadata |
| Scalar and Zod type allowlists | R04, R18 | Reject unsupported types |
| Primary key | R05 | UUID-v7 and UUID storage |
| Ordinary/admin field validation | R06-R07 | Applicable annotations present |
| Internal/generated input exclusion | R07 | Not ordinary client assignments |
| Metadata and timestamp semantics | R08 | Shared behavior retained |
| File group shape | R09-R10 | Eight non-null fields including provider, with locked defaults |
| Find exclusion | R11 | Enforced at every output level |
| Parent input and optionality | R12 | Compatible FK/relation contract |
| Child classifications | R13 | Exactly one per relation |
| Generation owner | R13 | Exactly one parent marker or file/direct/link/history owner per model; other excluded |
| Delete plan and detach | R14 | Exactly one compatible plan |
| Normalization | R15 | Every marked source copied once per relation with exact source name + suffix |
| Unique scope/null handling | R16 | Correct constraints and input |
| Required explicit indexes | R17 | Declared and preserved |
| Defaults and write presence | R18, R34 | Full scalar create_update versus sparse custom update distinguished |
| Property/type compatibility | R19-R21 | Unknown property is an error |
| Arrays and JSON shapes | R20 | Correct item/count/root checks |
| Search and range eligibility | R21-R22 | Valid field types/ranges |
| Auto-code source and scope | R23 | Resolved atomic-generation plan |
| Ordering | R24 | field/priority/direction; valid parent paths and deterministic fallback |
| History | R25 | Changed persisted values recorded after successful main write; failure does not roll it back |
| Query inputs and paths | R26-R27 | Validated metadata-driven plan |
| Aliases and counts | R27 | Inheritance and placement correct |
| Responses | R28 | Correct envelope and reviewed empty-result behavior |
| Generation groups | R29-R30 | Unique resolved group mappings |
| Cache API names | R31 | Only approved names |
| Cache selections/scopes | R32 | Valid fields and paths |
| Resets and dependencies | R33 | Both old/new scopes covered |
| Custom update section | R02, R34 | Always present in the locked position, even empty |
| Custom update declaration | R34 | Exact three-key JSON; unique API name; valid scalar selector/update fields |
| Custom update selector | R34 | All on_fields supplied and combined with AND; complete unique identification |
| Custom update data | R34 | At least one supplied allowed field; unknown fields rejected; omitted fields preserved |

Suggested finding format:

```json
{
  "rule_id": "R18",
  "severity": "error",
  "model": "Employee",
  "field_or_relation": "employee_code",
  "message": "default_value null requires nullable Prisma storage.",
  "suggested_change": "Use String? if absence is intended, or a non-null default."
}
```

Report unresolved implementation choices as decision-required, not as invented locked rules. Reports must state which inputs were examined, what was unavailable and whether executable checks actually ran. Syntax validity alone does not establish compliance with custom comments or runtime behavior.

## Appendix D. Edge-case acceptance examples

| Case | Expected behavior |
| --- | --- |
| type double_array | Generation error |
| File provider missing in inline/child group | Schema error |
| created_by_id instead of employee_id_create_by | Schema error |
| Missing one parent @join_details copy | Schema error |
| Parent order field category_name | Resolve P_Parent.category_name |
| Parent name and code ordering | Two inline @order_by objects with distinct priorities |
| Child-list ordering path | Schema error |
| Duplicate order priority or full path | Schema error |
| case title_case | Accepted string option |
| min_lenagh instead of min_length | Unknown-property error |
| trim on int | Generation error |
| Required string omitted in ordinary create_update | Validation error |
| Optional nullable string, null default, empty input | Store null |
| Optional numeric null default, input 0 | Store null |
| Numeric default 0 and valid zero input | Retain 0 |
| Boolean false | Retain false |
| Omitted editable field in Custom Update APIs | Preserve current value; do not apply its default |
| Omitted optional ordinary scalar in full create_update | Apply its schema default |
| Omitted inline file group or owned child array | Preserve existing group/rows |
| Numeric coercion of 12abc | Reject |
| Duplicate normalized array values with unique true | Reject |
| Detach with required parent FK | Configuration error |
| Completed base plus Pending alias condition | Empty result, no override |
| Nested count without loaded ancestor | Ordinary request error |
| Nested cache count preset | Generate required ancestor loading |
| Count-only terminal relation | No terminal rows loaded |
| Hidden field explicitly requested | Never expose it |
| Duplicate alias or alias named _count | Request error |
| Empty multiple-cache ID list | Empty result, not unrestricted data |
| Record moved between parents | Reset old and new scopes |
| Presigned URL issued without record update | No record-cache reset |
| Find with no matches | status false, Data not found., data [] and error empty |
| Multiple models in one codegen group | Distinct model methods/namespaces |
| Missing Custom Update APIs section | R02/R34 schema error, even if no custom APIs are declared |
| @update_api using on_field instead of on_fields | Unknown-property error |
| Custom on_fields [vendor_organisation_id, vendor_id] | Require both; match with AND and the primary-key uniqueness |
| Custom on_fields complete composite unique field set | Accepted when supplied identifying values establish uniqueness |
| Custom selector with no complete unique key | Schema error; never broaden to updateMany |
| Unknown or duplicate custom update field | Schema error |
| Custom update with identifier only | Request validation error: no editable field supplied |
| Supplied empty nullable unique field | Normalize according to default_value null and check complete unique scope |
| Custom update of parent FK | Validate parent, connect/disconnect as allowed, refresh every normalized copy |
| Custom update of join_details or sequence source | Schema error: computed/generated field is protected |
| History/join failure after successful main update | Preserve main success and report the secondary failure |

These cases guide static and runtime tests. Appendix G identifies what the supplied scripts cover; runtime query, write and cache behavior remains outside their verification scope.

## Appendix E. Reuse in future conversations

Attach this Markdown with the current schema, codegen settings and relevant utilities, then use:

```text
Use Prisma_Schema_Rules_v1.2.md as the locked baseline.
Review the current schema against R01-R34 and Appendix C.
Do not silently rename annotations, change the allowed types,
add APIs or replace the locked defaults and alias inheritance.
Report each finding with rule_id, model, field_or_relation,
severity, explanation and a proposed correction.
Separate locked-rule errors from Appendix F decisions.
State which files/checks were actually reviewed or executed.
Do not claim runtime or Prisma validation unless performed.
When edits are requested, preserve required sections and
unrelated application behavior. Apply later explicitly
approved amendments rather than reviving earlier proposals.
```

The Markdown is the editable reference. A future PDF must be regenerated from this version before it is called v1.2. Use stable rule IDs in review comments, generator diagnostics and future discussions.

## Appendix F. Implementation boundaries

The rules are locked. The following details remain implementation decisions and MUST NOT be silently invented.

| Topic | Locked behavior and remaining decision |
| --- | --- |
| Composite cache scopes | Configurable scope fields; multiple-ID shape for several fields is not finalized |
| Direct cache with multiple variants | Direct cache is defined; multiple lookup must identify the actual ID field |
| Conditional aliases in fixed cache presets | Request aliases are supported; current @cache uses simple fields and real relation paths |
| Dynamic annotation defaults | Literal default_value is defined; dynamic-now syntax is not. Prisma now() remains available |
| Storage providers | Eight fields include file_provider; concrete provider adapters and cleanup retries remain runtime work |
| Cache runtime policy | Default TTL is centralized at 7200 seconds in current redis_utils; production retry persistence and race verification remain runtime work |
| Sequence storage | Scope/format and atomic allocation are required; the reviewed utility allocates with the main write. Verify production transaction/retry behavior; gapless numbering is not required |
| History inference | Target annotation is fixed; ambiguous FK/old/new/timestamp mappings need resolution |
| Date convenience input | Semantics are fixed; convenience DTO names and naive timestamp policy need agreement |
| Rounding omission | Round/reject are explicit options; do not guess when decimal_places is set but rounding is absent |
| Semantic string formats | Core properties are fixed; email/URL/password extensions require separate approval |
| Additional query features | Per-child pagination and aggregated descendant totals are outside v1.2 |
| Custom API HTTP routes | Exact api_name and behavior are locked; review controller route/decorator style before generating code |
| Custom selector also edited | Old/new input naming for the same field in on_fields and fields is not specified; do not invent an ambiguous flat DTO. Resolve before accepting such a declaration |
| Custom updates changing auto-code scope | Keep auto-generated sequence/code invariants; any scope-reassignment policy must be resolved before accepting that operation |

These boundaries do not reopen the rules. They prevent hidden project-specific assumptions from entering the generator. This documentation does not implement these mechanisms.


## Appendix G. Scripts, compatibility and verification

All schema scripts live under `prisma_scripts/` at the project root. Keep shared parser/validator imports local to that directory. Use the current project script layout:

```json
{
  "validate_primsa_schema": "npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts",
  "generate_table_meta": "npx --prefix prisma_scripts tsx prisma_scripts/generate_table_meta.ts --force",
  "generate_enums": "npx --prefix prisma_scripts tsx prisma_scripts/generate_enums.ts --force",
  "generate_models": "npx --prefix prisma_scripts tsx prisma_scripts/generate_models.ts --force",
  "generate_delete_plan": "npx --prefix prisma_scripts tsx prisma_scripts/generate_delete_plan.ts --force",
  "generate_codegen_configs": "npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts --force",
  "generate_document_zod_schemas": "npx --prefix prisma_scripts tsx prisma_scripts/generate_document_zod_schemas.ts --force",
  "generate_controller_service": "npx --prefix prisma_scripts tsx prisma_scripts/generate_controller_service.ts --force"
}
```

The last two entries describe the intended generation commands; the user will confirm service/API testing before their final scripts are generated. Updating this specification does not execute these commands, change the application schema, or certify those generators.

The validator must examine both native Prisma validity and custom schema/codegen ownership rules by default, reporting all issues model-wise. Group configuration lives at `prisma_scripts/codegen_groups.config.ts`. Native validity alone is not compliance with the custom comments. Native Prisma tooling and @prisma/internals must be compatible with the application's installed Prisma version; do not silently install a different version.

| Script / output | Responsibility |
| --- | --- |
| validate_primsa_schema.ts | Native and custom schema checks, including group ownership; add R34 and the required section |
| generate_table_meta.ts | Compact MYTABLE output at src/core_table/table_meta_data.ts |
| generate_delete_plan.ts | Delete plan objects and DELETE_PLANS registry at src/core_table/table_delete_plan.ts |
| table_config.ts | Reusable metadata/delete types, helpers and list maps; no per-model plan re-exports |
| generate_codegen_configs.ts | Group settings plus inferred actual-model child arrays; no output_dir |
| generate_enums.ts / generate_models.ts | Database enum/model documents following allowed types and complete model structure |
| generate_document_zod_schemas.ts | Central schemas at src/core_document/ZodSchemas.ts, including omission-safe custom update DTOs |
| generate_controller_service.ts | Reviewed grouped modules/controllers/services, explicit custom update methods and locked formatting |

Validators should be read-only. Generators must validate their inputs before replacing output and preserve previous output when validation fails. Existing --force behavior remains explicit. Preserve manual table_config utilities when generating metadata or plans. Do not reintroduce the deleted self-contained table_config output.

Target TypeScript ES2021 and CommonJS as configured by the application. Avoid Array.at and Object.hasOwn dependencies. Generated services should use the exported model type for ordinary scalar results, for example `let result: Vendor;`, rather than `Prisma.VendorGetPayload<{}>`, which violates the team's empty-object-type lint rule. Select/include payloads still require the corresponding shaped Prisma types.

The previous vendor review package compiled and passed local review checks before R34 was added. Those checks do not verify the newly proposed endpoints, live PostgreSQL/Redis/storage integrations, or the application team's API tests. Existing scripts must be updated for the mandatory new section and R34 before v1.2 schema compliance can be claimed. Do not run a formatter that moves required sections/model annotations without rerunning the custom-rule checks.

## Appendix H. Locked service and utility structure

This appendix records the reviewed structure used for the next generator iteration. It does not replace field-level schema rules.

### Grouping and method order

Use grouped modules/controllers/services. Every main/direct model keeps this sequence:

1. Table declarations, with exact model names and reusable constants.
2. Find API.
3. Create/update API, including owned inline files, child files and links.
4. Delete API.
5. Inline file sets: presigned, update and delete; no separate inline create.
6. External child file APIs: presigned, create and delete; no separate external update.
7. Enabled cache APIs and model-specific reset methods.
8. The next direct child repeats the same pattern.
9. Join-maintenance cron and additional methods follow the model blocks.

Custom Update API behavior and exact api_name values are locked by R34. Their placement in the controller/service method blocks and exact route/decorator presentation will be reviewed with the upcoming code changes; this schema amendment does not silently lock a new service method order. Child link/history models have no standalone CRUD endpoints. Child file APIs are owner operations. Other child references do not generate another copy of already owned code. There is no controller find-one route: use the find API with the primary-key filter.

### Declarations and find

Use exact table constants and fetch that table's metadata once:

```ts
const Vendor_name = 'Vendor';
const Vendor_meta = getTableMeta(Vendor_name);
export const Vendor_SF = Vendor_meta.search_list;
const Vendor_order_by = [...Vendor_meta.order_by]
  .sort((a, b) => a.priority - b.priority)
  .map(({ field, direction }) => ({ field, direction }));
```

Prepare fixed search paths, default orders, unique rules, auto-generation rules, history rules and delete plans above the service methods. Reuse these constants rather than rederiving fixed metadata on each request. Validate all ten find-composition inputs before query execution. Use nonempty requested order when provided; otherwise use the declared/default metadata order. Do not mutate the incoming DTO to insert defaults. Process returned data with process_query_result, including dates, date_time, time and find-ignore exclusions.

### Constructor

Every grouped service uses the reviewed dependency names and paths:

```ts
constructor(
  private readonly prisma: PrismaPostgreDBService,
  @InjectRedis() private readonly redis: Redis,
  @Inject(forwardRef(() => CoreCronJobCustomService))
  private readonly _cron: CoreCronJobCustomService,
  @Inject(forwardRef(() => CoreStorageFileCustomService))
  private readonly _storage_file: CoreStorageFileCustomService,
  @Inject(forwardRef(() => DateFormatCustomService))
  private readonly _format: DateFormatCustomService,
  @Inject(forwardRef(() => TimeZoneCustomService))
  private readonly _timezone: TimeZoneCustomService,
) {}
```

The corresponding service paths are core/core_database_connection, core/core_cron_job, core/core_storage_file, and core/core_date_time/date_format or time_zone under src. Shared logic belongs in prisma_utils, zod_utils, redis_utils, date_utils, common_utils, swagger_utils or response_utils. Do not create src/shared for generated common code.

### Full create/update and child input behavior

The normal scalar DTO is full create/update input with the same field rules on create and update. Omitted optional ordinary scalars use their schema defaults. Custom Update APIs alone use the sparse editable-field behavior in R34.

An omitted inline group preserves the existing group. A supplied group carries all eight file values; a partial group is invalid. Supplying the empty default group clears the inline file. Inline values are accepted in the owner's create_update DTO as well as its explicit inline-update endpoint.

Omitted child file/link arrays preserve their existing rows. An explicit empty array clears the owned list. A supplied nonempty list is the owner's desired snapshot: synchronize its rows and preserve unchanged link IDs. Validate every supplied child ID against its owner; callers cannot override owner FKs or normalized copies. Do not allow independently owned records to reuse the same storage key/provider identity under the reviewed file-ownership checks. Live concurrent attachment ownership still needs production verification.

Main writes and their owned file/link changes may use a transaction. Post-save history, join propagation, cache refresh and obsolete-file cleanup are independent secondary phases; their failures do not invalidate the successful main write. Collect the failures and log once at the service boundary. Preserve the existing CUBR/DBR envelope behavior.

### Utility responsibilities

| Utility | Responsibility |
| --- | --- |
| prisma_find_utils.ts | Validate/compile ten inputs, scopes, projections, ordering, aliases and nested counts; execute reads |
| prisma_create_update_utils.ts | find_one_by_id, check_unique, generate_auto_fields, create_field_history and join-details write support |
| prisma_update_join_utils.ts | Recompute details, copy joins and propagate dependent changes; id empty means all source rows |
| prisma_delete_utils.ts | Restrict/delete/detach plan execution, file collection, surviving-row results and transaction boundaries |
| prisma_file_utils.ts | Inline/file cleaning, owned file synchronization, storage ownership and post-commit cleanup |
| prisma_child_utils.ts | Owned link synchronization |
| zod_schema_utils.ts | Mandatory/optional helpers synchronized with the allowed data types, plus single/multi-select helpers |
| zod_data_utils.ts | d_string, d_int, d_float and matching datatype cleanup methods; no thrown validation exceptions |
| zod_base_schema.ts | Datatype/shape validation for common query and eight-field file contracts |
| zod_validation.pipe.ts | Controller-level Zod parsing and validation errors |
| redis_utils.ts | Cache retrieval/fill, configured dependency resets and shared TTL policy |
| date_utils.ts | Query-result date/time processing and formatting support |
| response_utils.ts | CUBR, DBR, FBR, SBR and CBR envelopes |

find_one_by_id accepts optional scalar field selection; an invalid UUID or field name returns null. UUID/relationship validation remains at the relevant controller/query boundary, not in generic datatype cleanup methods. Arrays use outer array settings followed by item settings; item transformations/defaults remain at item level. Date cleanup inputs are strings.

### Formatting

Use a blank line before each operation/section comment, then its code immediately below. Retain empty section comments with spacing, even when there is no parent/file/link work. Keep call arguments, object properties, arrays and imports compact within their block; do not insert blank lines between each property.

```ts
const parent = await find_one_by_id({
  prisma: this.prisma,
  model: 'VendorCategory',
  id: dto.vendor_category_id,
  fields: ['vendor_category_id', 'category_name'],
});

// Cache Refresh
try {
  await reset_cache_rows(this.redis, Vendor_name, [old_data, result]);
} catch (error: any) {
  errors.push(error?.message || 'Cache refresh failed.');
}

// Storage Cleanup
// The storage cleanup code follows directly here.
```

Comments remain minimal and describe the phase. Preserve the code behavior while changing formatting. The current service samples remain subject to the user's application testing before the final code generators are produced.

## Version 1.2 changes

| Area | Approved contract |
| --- | --- |
| Required skeleton | Custom Update APIs between CRUD Schema Ignore and Metadata, always retained |
| New annotation | @update_api with exactly api_name, on_fields and fields |
| Custom selector | Mandatory single/multiple identifying values, AND matching and complete unique identification |
| Custom update | Supplied fields only; existing validation, normalization, uniqueness, history/joins and cache effects |
| Files | Eight fields including provider; owner inline/external endpoint distinctions preserved |
| Groups | No output_dir; actual model names in all five child arrays; exactly one generation ownership |
| Runtime metadata | Fourteen properties, including join_details; config/meta/delete plan files separated |
| Writes/history | Full scalar create_update distinguished from sparse custom APIs; post-success history/joins independent |
| Responses | Five reviewed envelopes and current response_utils empty-find behavior |
| Service presentation | Generated model result types, compact property spacing and blank line before each operation comment |
| Tooling | prisma_scripts root directory; new-rule implementation and API testing remain explicit follow-up work |

---

End of specification v1.2. Authority: approved rules and amendments through 8 October 2026. This document is the schema/code-generation contract; it does not itself modify the application schema or execute its validators, generators or APIs.
