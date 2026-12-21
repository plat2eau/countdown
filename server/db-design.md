# Backyard HQ database design

## Scope

PostgreSQL is the source of truth for event setup, ticket issuance, and customer passes. The browser admin uses authenticated Next.js routes. Customers read a limited pass projection using a random token. Category entitlements are editable configuration, and each ticket stores an entitlement snapshot so later category edits do not rewrite an issued pass.

## Entities

- `events` owns dates, venue, and overall capacity.
- `ticket_categories` belongs to an event and stores its display name, category capacity, and optional face value. Overbooking is allowed by the application, so capacity is informational rather than a rejecting constraint.
- `event_entitlements` is the event-level entitlement catalog managed by administrators.
- `category_entitlements` assigns catalog entitlements and quantities to each category.
- `tickets` belongs to an event and category. `ticket_code` is staff-facing. `public_token` is a random 192-bit opaque customer link token. The ticket stores guest name, phone, food preference, status, and a JSON snapshot of inclusions at issue time.
- `entitlement_claims` stores redemption against the ticket snapshot identifier and audit details.
- `admin_profiles` maps Supabase Auth users to a role. `event_admins` scopes access to events. These are added in the SQL patch.
- `audit_log` records ticket issuance and status or claim changes with the acting Auth user.

## Access model

Admin data is accessed through server routes that verify the Supabase session and event assignment. The database connection string is server-only. RLS is enabled as defense in depth. The service connection is used only after application authorization. Public pass lookup returns only guest-facing fields and requires a valid random token. It never returns phone numbers or admin notes.

## Capacity behavior

Ticket creation does not reject when category capacity is reached. A category capacity may be `NULL`, which means that category has no separate limit. All issued tickets, including tickets in unlimited categories, count toward the event's overall `events.capacity`. Event capacity is an operational total and does not prevent overbooking. For limited categories, reads calculate `remaining = greatest(capacity - issued_count, 0)` and `overbooked = greatest(issued_count - capacity, 0)`; unlimited categories have no remaining or overbooked value.

## Changes after issue

Ticket entitlements are copied into `tickets.entitlement_snapshot` on issuance. Edits to category inclusions apply to future tickets. Claims reference the stable entitlement snapshot ID stored on the ticket.

Entitlements are created in the event-level catalog, then selected by ticket categories. Deleting an entitlement that is assigned to any category is rejected until it is removed from those categories.
