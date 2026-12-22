# Personal War Planner — Product Specification

Status: **V1 specification baseline**
Branch: `feature/personal-war-planner`
Product boundary: standalone application and data model; shares the existing Supabase project only.

## 1. Product purpose

Personal War Planner is a standalone tool for planning Travian operations between an operation planner and invited participants. It is not a second interface for the existing Alliance Operations feature and must not read, write, or depend on Alliance Operations records.

## 2. Roles and access model

Only three roles exist:

- **Howard / Owner** — the system-level owner. Can create, inspect, manage, and revoke Planner access; can inspect all Planner workspaces and operations.
- **Planner** — can create and manage operations, targets, participant invitations, and assignments inside their own workspace only.
- **Participant** — can see and update only the task data explicitly assigned to them in the operation for which their private URL was issued.

There is no Commander role and no general username/password account flow for Planner or Participant. Owner uses the existing authenticated Howard account. Planner and Participant access is through independent, revocable private URLs.

A Participant may be invited by more than one Planner. Each Planner's workspace, operation, participant identity, token, and task records remain isolated; sharing the same display name does not join those records.

## 3. Core workflows

### Owner
1. Sign in with the existing Owner account.
2. Create a Planner entry and issue a private Planner URL.
3. View or copy the original URL again; revoke it when necessary.
4. Inspect and manage all Planner workspaces and operations.

### Planner
1. Open their private Planner URL.
2. Create an operation and set its server/world parameters.
3. Add targets by pasting Travian village information (preferred), entering coordinates manually (fallback), or selecting from Saved Targets.
4. Add Participants and issue one private task URL per Participant per operation.
5. Assign only the target/task rows intended for each Participant.
6. Review submitted Participant data and revise/publish task assignments.
7. Revoke a Participant URL without affecting other Participants or another Planner.

### Participant
1. Open their individual private URL without a normal account login.
2. View only their own assigned task rows for that operation.
3. Submit or update the requested profile, village, army, and planning information for those tasks.
4. Never see another Participant's assignments, another Planner's workspace, or unassigned operation data.

## 4. Target handling

Target entry supports:
1. Paste a Travian village-information block and parse available player/village/coordinate/population fields.
2. Manual coordinate entry as a fallback.
3. A Planner-scoped Saved Targets collection for reuse.

Saved Targets belong to exactly one Planner and are never globally shared. An operation may snapshot a Saved Target so later edits to the saved entry do not silently change an already-planned operation.

## 5. Planning and calculation rules

- Reuse the existing Toolkit's authoritative Travian movement calculation and map-geometry implementation where applicable.
- Do not replace Travian map distance/wraparound geometry with a simple Euclidean-distance formula.
- World speed, server settings, origin village coordinates, destination coordinates, troop speed, Arena level, and the relevant artifact-boots multiplier must remain explicit calculation inputs.
- GetterTools (GT) army data and TS information are manually refreshed/entered by the player; V1 does not promise a live GetterTools connection or automatic TS polling.
- Show enough calculation inputs and derived dispatch/arrival times for a Planner to audit a task before publishing it.
- Final in-game Rally Point timing remains authoritative.

## 6. Security and data isolation

- Use a dedicated PWP schema and PWP-prefixed database objects. Do not reuse Alliance Operations tables, RPCs, tokens, or JSON payloads.
- Store only a cryptographic hash for token verification. Store separately encrypted token material only where Owner/Planner must be able to reveal the same original URL again.
- Use a dedicated encryption secret in Supabase Vault; never return the encryption key to a browser.
- All PWP tables have RLS enabled. Browser roles receive no direct table privileges; access is mediated by narrow RPCs.
- High-privilege implementation functions live in a non-exposed schema, pin `search_path = ''`, and validate either the authenticated Owner identity or the appropriate Planner/Participant token on every call.
- Public RPC wrappers are invoker functions with explicit grants. They do not become an alternate route around the token and ownership checks.
- A Planner token is scoped to one Planner. A Participant token is scoped to one operation-participant row. Revoking a Planner also revokes every Participant URL within that Planner workspace; revocation immediately blocks subsequent access.
- Enforce Planner-to-operation and Participant-to-task relationships in the database with foreign keys/unique constraints as well as in application code.

## 7. Product and implementation boundary

- Separate application entry point, UI assets, JavaScript modules, Supabase schema, RPCs, policies, and tests.
- Reuse only stable, pure calculation utilities from the existing Toolkit after verifying their inputs/outputs; do not import the Alliance Operations controller.
- Mobile-first layout inspired by the existing Punch palette: deep espresso surfaces, restrained bronze/champagne-gold accents, high-contrast text, compact controls.
- Keep Planner and Participant interfaces intentionally smaller than the Toolkit. Do not add unrelated Toolkit navigation or alter its V661 production entry point as part of the initial PWP build.

## 8. Initial data model (implementation baseline)

Dedicated schema tables:
- `pwp.system_owners`
- `pwp.planners`
- `pwp.operations`
- `pwp.saved_targets`
- `pwp.operation_targets`
- `pwp.operation_participants`
- `pwp.tasks`

The final column set and RPC signatures are defined by the versioned SQL migrations. Every child row must retain a Planner or Operation scope that is verifiable without trusting client-supplied IDs.

## 9. Acceptance tests

1. Owner can create, list, inspect, and revoke Planner URLs.
2. Planner A cannot read, update, delete, or infer Planner B's workspace, operations, targets, participants, tokens, or tasks by changing an ID.
3. A Participant can access only their assigned tasks and cannot enumerate another Participant or unassigned task IDs.
4. The same Participant name invited by two Planners produces separate identities and data.
5. Revoking a Planner URL or Participant URL blocks future RPC calls using that URL.
6. Saved Targets are Planner-scoped; using a target from Planner A in Planner B fails.
7. Paste import, manual coordinate entry, and Saved Targets all produce the same normalized target shape.
8. Movement calculations call the existing map-geometry logic and never substitute Euclidean distance.
9. Mobile and desktop layouts support Owner, Planner, and Participant workflows.
10. Existing Toolkit and Alliance Operations regression tests remain green.

## 10. Explicit non-goals for V1

- No Commander role.
- No general account registration/password management for Planner or Participant.
- No automatic GetterTools login/scraping or live TS polling.
- No shared/global Saved Targets.
- No shared visibility between Planners.
- No兵力庫存扣除或跨 Planner 兵力池；the tool records and presents planning information, while the Planner decides assignments.
- No changes to the existing Alliance Operations data model or workflow.
