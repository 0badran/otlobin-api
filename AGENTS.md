# Project Agent Guidelines

## Pre-Production Clean Deletion Policy

- This project is currently in **active pre-production development** (not yet deployed to production).
- When a feature, endpoint, field, enum value, message, or job payload is removed and is **not actively required by any other role or feature**, delete it completely across the codebase instead of leaving deprecated leftovers for backwards compatibility:
  - Routes and handlers
  - Zod validation schemas
  - Constants / enum values
  - Service/job fields and SQL expressions
  - OpenAPI and Postman docs & response schemas
  - Unused locale messages
- Keep columns, enum values, or helpers **only** when another active role/feature still uses them (for example, `STOP_STATUSES.EMERGENCY_CANCELLED` and `stores.emergencyCancelCount` remain active because **Admin** owns `POST /api/v1/admin/stops/:stopId/emergency-cancel`).
- **Transition to Production:** Once this API is deployed to production, update this policy to require backwards-compatible migrations, deprecation windows, and explicit versioning before removing public fields or endpoints.
- Any comment must be in English
