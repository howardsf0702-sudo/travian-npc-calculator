# Personal War Planner — Product Specification

Status: **V1.1 preview baseline**
Branch: `feature/personal-war-planner`
Product boundary: standalone application and PWP-only data model. The production Toolkit V661 and existing Alliance Operations data model remain unchanged.

## 1. Product purpose

Personal War Planner is a standalone tool for coordinating Travian operations between an Owner, a Planner, and invited Participants. Owner controls Planner workspaces; each Planner manages its own operation; all active Participants in one operation receive the same shared target list and Planner announcements, while each Participant sees only their own generated source-village schedules.

## 2. Roles and access model

- **Owner** — signs in with the existing Howard Supabase account; creates, lists, and revokes Planner workspaces.
- **Planner** — uses a private URL to manage operations, shared targets, Participant invitations, generated schedules, and operation-wide announcements inside their own workspace.
- **Participant** — uses a separate operation-scoped private URL; submits player/village and army data, reads operation announcements, and sees only their own schedule cards.

There is no Commander role and no regular account registration for Planner or Participant. Every private URL is an independent revocable capability. Revoking one Participant does not affect other Participants. Revoking a Planner invalidates its own URL and cascades to all Participant URLs below that Planner.

## 3. Core workflows

### Owner
1. Sign in with the existing Howard Owner account.
2. Create a Planner workspace and copy its private URL.
3. Review Planner workspaces and revoke a workspace when necessary.

### Planner
1. Open the private Planner URL.
2. Create an operation with its name, world speed, server time zone (default UTC), and optional shared target arrival time. Server label is not required; map size is an internal setting and is not displayed in the standard setup form.
3. Add each Travian target once, either by pasting the full village information page, entering the target manually, or selecting a Planner-scoped Saved Target.
4. Set each target's attack type in the shared target list: REAL WAVE or FAKE ATTACK. This setting applies to every Participant.
5. Invite Participants and send each Participant their own private URL.
6. Collect Participant village, tribe, Arena, artifact-boots, and troop data.
7. Generate each Participant's schedule automatically across all shared targets and all eligible reported source villages. Review the derived send/arrival times, then publish or update the personal plans.
8. Publish, edit, pin, and delete operation-wide announcements. Announcements are read-only for Participants.
9. Delete an individual target when needed; the target's generated schedule rows are removed with it. Revoke one Participant without affecting anyone else.

### Participant
1. Open their private URL without a regular account login.
2. Submit or update their player/village and army/GetterTools data.
3. Read the Planner's operation-wide announcements.
4. View only their own generated schedule cards, including attack type, target and source coordinates, slowest unit, travel duration, server-time send/arrival, live send countdown, and a link to the Travian send form.
5. No task-comment or per-wave reply workflow is required.

## 4. Shared targets and multilingual import

- A target belongs to the operation, not to one Participant. There is one shared target list.
- Each target has a single operation-wide REAL / FAKE setting.
- Each active Participant's personal plan is generated from their reported source villages crossed with the shared target list.
- Travian paste accepts the complete village information page, not only manually cleaned coordinate lines.
- Parsing normalizes Unicode digits, bidi control marks, and directionality artefacts; it must support RTL Arabic text as well as common Travian language variants.
- The parser selects the primary currently viewed village near the top of the pasted page. It must not accidentally import coordinates from a player's other-village list, map panel, or unrelated links.
- Extracted fields include village label/name, coordinates, player/owner, alliance, population, and tribe whenever the source text makes those fields available. Missing fields remain blank rather than being guessed.
- Every parsed target is shown in an English preview and requires Planner confirmation before it is added.
- Saved Targets are scoped to one Planner and retain alliance/tribe metadata. An operation snapshots a Saved Target so later edits do not silently alter existing operations.

## 5. Planning and calculation rules

- Reuse the PWP movement-core parity implementation aligned with the existing Alliance Operations movement model.
- Do not replace Travian map wraparound geometry with ordinary Euclidean distance.
- World speed, source/target coordinates, tribe and troop speeds, Arena level, artifact boots, and server time zone are calculation inputs.
- The normal setup UI hides map-size selection; map size remains an internal operation setting. The current hidden default is 401×401.
- GetterTools army data and TS information are manually entered/refreshed; V1.1 does not claim a live GetterTools integration.
- Participant plans use a consistent server-time arrival target. Display send/arrival in the operation's configured time zone and update the send countdown every second.
- The Travian send action opens the normal attack send form with the target coordinates; the final in-game Rally Point remains authoritative.

## 6. Operation announcements

- Announcements belong to one operation and are visible to all active Participants in that operation.
- Planner can create, edit, pin, set priority (Normal / Important / Urgent), and delete announcements.
- Participant announcement access is read-only. There is no shared chat or Participant reply feature.
- Announcements include title, body, priority, pinned state, and timestamps.

## 7. Language and interface

- All application UI, buttons, field labels, help copy, status text, error messages, empty states, and confirmation prompts are English.
- User-entered names and imported Travian values remain in their original language.
- The paste parser remains multilingual; local-language source labels are accepted as input but never displayed as translated interface labels.

## 8. Security and data isolation

- Use a dedicated PWP schema and PWP-prefixed database objects. Do not reuse Alliance Operations tables, RPCs, tokens, or JSON payloads.
- Store only a cryptographic hash for token verification. Store separately encrypted token material only where Owner must be able to retrieve the original private URL.
- Use a dedicated encryption secret in Supabase Vault; never return the encryption key to a browser.
- All PWP tables have RLS enabled and FORCE RLS. Browser roles receive no direct table privileges; access is mediated by narrow RPCs.
- High-privilege implementation functions live in a non-exposed schema, pin `search_path = ''`, and validate the authenticated Owner or appropriate Planner/Participant token on every call.
- Public RPC wrappers remain invoker functions with explicit grants and delegate to protected functions.
- A Planner token is scoped to one Planner. A Participant token is scoped to one operation-participant row. Planner revocation cascades to its Participants and clears all recoverable token ciphertext.
- A Participant RPC only returns that Participant's generated tasks and the operation's shared announcements; it does not return another Participant's profile, army data, or schedule.

## 9. Data model

Dedicated `pwp` schema:
- `system_owners`
- `planners`
- `operations`
- `saved_targets`
- `operation_targets` (including the shared REAL / FAKE target setting and imported alliance/tribe metadata)
- `operation_participants`
- `tasks` (generated Participant × source-village × shared-target schedule rows)
- `announcements`

The versioned SQL migrations define the authoritative column set, RPC signatures, grants, and relationships. All child rows retain verifiable Planner or Operation scope.

## 10. Acceptance tests

1. Owner can sign in, create/list/revoke Planner workspaces.
2. Planner A cannot access Planner B's workspace, operations, targets, participants, tokens, or schedules.
3. A Participant can access only their own generated assignments and the shared operation announcements.
4. The same Participant name invited by two Planners produces separate identities and data.
5. Revoking one Participant does not affect other Participants; revoking a Planner invalidates every URL below it.
6. Saved Targets are Planner-scoped and retain imported alliance/tribe metadata.
7. Full Travian page import supports multiple languages and Arabic/RTL/Unicode digits, and selects only the primary viewed village.
8. Manual target entry, paste import, and Saved Targets produce the same normalized target shape.
9. REAL / FAKE is stored on the shared target and is consistent for every Participant.
10. Plan generation covers every eligible active Participant source village against every shared target; movement uses wraparound map geometry and unit/world/boots/Arena settings.
11. Participant cards display attack type, source/target, slowest unit, travel duration, send/arrival server time, live countdown, and the Travian send-form action.
12. Planner announcements can be created, edited, pinned, prioritized, and deleted; Participant view is read-only.
13. Republishing assignments preserves task IDs and Participant task report data where applicable; task comments are no longer part of the V1.1 Participant workflow.
14. All PWP UI is English on Owner, Planner, Participant, and invalid-link pages.
15. Production Toolkit V661 and existing Alliance Operations regression tests remain unchanged and green.

## 11. Explicit non-goals for V1.1

- No Commander role.
- No general account registration/password management for Planner or Participant.
- No automatic GetterTools login/scraping or live TS polling.
- No shared/global Saved Targets.
- No cross-Planner data visibility or shared troop inventory.
- No Participant chat, task comments, or per-wave completion replies.
- No modifications to the existing Alliance Operations database or production interface.
