# Travian Operations Planner — Product Specification

Status: **V1.1 preview baseline**
Branch: `feature/personal-war-planner`
Product boundary: standalone application and PWP-only data model. The production Toolkit V662 and existing Alliance Operations data model remain unchanged.

## 1. Product purpose

Travian Operations Planner is a standalone tool for coordinating Travian operations between an Owner, a Planner, and invited Participants. Owner controls Planner workspaces, can inspect every Planner's operations and Participant reports through a read-only management view, and permanently deletes a Planner workspace when removing it; each Planner manages its own operations, can create a private Commander personal plan from every target in the shared Target List and their own source-village army data, and publishes separate schedules to invited Participants. All active Participants receive the same shared target list and Planner announcements, while each Participant sees only their own generated source-village schedules.

## 2. Roles and access model

- **Owner** — signs in with the existing Howard Supabase account; creates and lists Planner workspaces, directly inspects all Planner operations and Participant reports, and permanently deletes unwanted workspaces.
- **Planner** — uses a private URL to manage operations, shared targets, Participant invitations, a private Commander personal plan, generated Participant schedules, and operation-wide announcements inside their own workspace.
- **Participant** — uses a separate operation-scoped private URL; submits player/village and army data, reads operation announcements, and sees only their own schedule cards.

There is no separate Commander role or regular account registration for Planner or Participant. The Planner can create a personal plan inside their own workspace without inviting themselves as a Participant. Every private URL is an independent capability. Revoking one Participant does not affect other Participants. Deleting a Planner permanently removes its workspace, operations, saved targets, participants, announcements, task assignments, Commander data, and all private URLs below that Planner.

## 3. Core workflows

### Owner
1. Sign in with the existing Howard Owner account.
2. Create a Planner workspace and copy its private URL.
3. Select **View Plans** beside any Planner to inspect its operations and open a read-only detail view containing targets, Participant reports, assignments, announcements, and Commander personal plan data.
4. Select **Delete Planner** to permanently remove an unwanted workspace and all of its child records. Deleted workspaces do not remain in a Revoked list.

### Planner
1. Open the private Planner URL.
2. Create an operation using only **Operation Name** and **World Speed**. Server time zone is set internally to UTC; map size is an internal setting (current default: 401×401). No server label, map-size, timezone, or arrival-time fields appear in the creation form.
3. Add each Travian target once, either by pasting the full village information page, entering the target manually, or selecting a Planner-scoped Saved Target.
4. Manual target entry asks for **Village Name** and coordinates. Planners may paste a Travian coordinate pair using either separator, such as `53|5` or `53/5`, or enter **X Coordinate** and **Y Coordinate** separately. Player, alliance, tribe, and population metadata are optional imported fields and are not required for manual entry.
5. Set each target's attack type in the shared target list using the same REAL WAVE / FAKE ATTACK badge design as the Participant task cards. This setting applies to every Participant. Switching the type updates the shared target row without reloading the entire operation page.
6. Every target currently listed in the Target List is automatically included in the Planner’s own personal plan. Target List rows do not contain a direct send button; the Planner confirms the full list in the Commander plan section.
7. Invite Participants and send each Participant their own private URL.
8. Collect Participant source-village coordinates, Tournament Square level, Hero Boots, tribe, and unit counts using an Alliance Operations-style form. Multiple source-village cards are supported. Troop types are selected by tribe, with Rams and Catapults entered separately.
9. Set one shared target arrival time with a calendar date picker and selectable hour, minute, and second fields (24-hour clock), interpreted in the operation's internal UTC time zone. The selected time is previewed immediately.
10. Enter the Planner's own source-village and troop data in **Commander Source Villages**, set the shared arrival time, then press **CONFIRM TARGET LIST & BUILD MY PLAN**. Every target currently listed is included automatically. This creates private Commander task cards using the same exact arrival timestamp.
11. Press **Calculate & Publish Plans for All Participants** once. The system calculates each active Participant's schedule across all shared targets and eligible reported source villages, saves the shared arrival time, and publishes the resulting personal plans directly. There is no intermediate generated-plan preview or separate publish step.
12. Publish, edit, pin, and delete operation-wide announcements. Announcements are read-only for Participants.
13. Delete an individual target when needed; its generated schedule rows are removed with it. Revoke one Participant without affecting anyone else.

### Participant
1. Open their private URL without a regular account login.
2. Submit the first source-village report using visual fields: coordinates, Tournament Square level, Hero Boots, tribe, tribe-specific attack troops, Rams, and Catapults. Multiple source villages are added with the **Add Source Village** control. No JSON editing is required.
3. After the first successful submission, all report fields and the save action are locked. To make changes, the Participant must request permission from the Planner. The report remains locked while the request is pending or rejected.
4. The Planner can approve one edit or reject the request from the Participant card. Approval unlocks the report for one successful resubmission; that submission consumes the approval and locks the report again. The database RPC enforces this rule as well as the UI.
5. Read the Planner's operation-wide announcements.
6. View only their own Alliance Operations-style task cards, including attack type, target/source coordinates, slowest-unit time, server-time send/arrival, live send countdown, and the Travian send-form action.
7. No task-comment or per-wave reply workflow is required.

## 4. Shared targets and multilingual import

- A target belongs to the operation, not to one Participant. There is one shared target list.
- Each target has a single operation-wide REAL / FAKE setting. The Planner Target List uses the same REAL WAVE / FAKE ATTACK badge appearance as Participant task cards, with click-to-toggle behavior.
- The Target List does not provide a direct send button. It provides attack-type badges and delete actions. Every listed target is automatically included when the Planner confirms the Target List in the private Commander plan section before a personal send action is created.
- Each active Participant's personal plan is generated from their reported source villages crossed with the shared target list.
- The Planner has a separate **Commander Source Villages** area to enter their own coordinates, Tournament Square level, Hero Boots, tribe, attack troops, Rams, and Catapults.
- The Planner confirms the Target List by pressing **CONFIRM TARGET LIST & BUILD MY PLAN**; every target in the list is included automatically. This generates private Commander task cards using the same movement calculator and Alliance Operations card design as Participant tasks.
- Commander plan data is stored separately in the operation's private `settings_payload.commander_plan`; it is not inserted into `pwp.tasks` and is not included in Participant RPC responses. It is never published to Participants.
- Target import accepts the complete Travian village information page, not only manually cleaned coordinate lines.
- Manual target coordinates accept pipe- or slash-separated pairs such as `53|5` and `53/5`, as well as separate X/Y values.
- Participants add each source village through the visual **Add Source Village** control. Each village coordinate accepts either pipe (`|`) or slash (`/`) separators.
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
- Participant report data is normalized to the same logical fields used by Alliance Operations: per-village coordinates, tribe, Arena level, Hero Boots, tribe-specific attack troop counts, Rams, and Catapults.
- GetterTools army data and TS information are manually entered/refreshed; V1.1 does not claim a live GetterTools integration.
- Participant plans use a consistent shared arrival target. Display send/arrival in `YYYY-MM-DD HH:MM:SS` server time and update the send countdown every second.
- The shared arrival UI uses a calendar date picker and hour/minute/second selectors. The selected time is previewed live and saved with the one-click publication action; retain exact second precision. Do not require users to type a full timestamp.
- Plan calculation and publication are one action. Do not render intermediate per-task calculation cards in the Planner workspace.
- The Travian send action opens the normal attack send form with target coordinates; the final in-game Rally Point remains authoritative.

## 6. Operation announcements

- Announcements belong to one operation and are visible to all active Participants in that operation.
- Planner can create, edit, pin announcements to the top, set priority (Normal / Important / Urgent), and delete announcements. The control is labelled **Pin to Top** and explains that pinned posts appear before other announcements.
- Participant announcement access is read-only. There is no shared chat or Participant reply feature.
- A built-in **Gentle Reminder** card is permanently rendered at the top of the Participant announcement list, before every Planner-authored post. It is not a database announcement and cannot be edited, unpinned, or deleted through announcement management.
- The fixed reminder covers Hero Boots, Tournament Square level, hiding troops before a real attack, and keeping the Teuton Brewery active until arrival.
- Planner-authored announcements include title, body, priority, pinned state, and timestamps.

## 7. Language and interface

- All application UI, buttons, field labels, help copy, status text, error messages, empty states, confirmation prompts, and date/time formatting are English.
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
- `operation_targets` (including shared REAL / FAKE setting and imported alliance/tribe metadata)
- `operation_participants`
- `tasks` (generated Participant × source-village × shared-target schedule rows)
- `operations.settings_payload.commander_plan` (Planner-only source-village data, the IDs of all targets included in the Commander plan, and personal task rows; read only through the Planner-token operation RPC)
- `announcements`

Participant source-village data is stored in the existing JSON profile/army payloads with normalized `villages[]` arrays. Commander source-village data and personal task rows are stored separately in the operation's Planner-only `settings_payload.commander_plan`. Participant task RPCs return an explicit operation-field allow-list and never return `settings_payload`; no direct browser table access is introduced. The versioned SQL migrations define the authoritative column set, RPC signatures, grants, and relationships. All child rows retain verifiable Planner or Operation scope.

## 10. Acceptance tests

1. Owner can sign in, create/list Planner workspaces, open each Planner's operations and read-only operation details, and permanently delete a Planner with all cascading records.
2. Planner A cannot access Planner B's workspace, operations, targets, participants, tokens, or schedules.
3. A Participant can access only their own generated assignments and the shared operation announcements.
4. The same Participant name invited by two Planners produces separate identities and data.
5. Revoking one Participant does not affect other Participants. Deleting a Planner permanently cascades to its operations, saved targets, Participants, announcements, assignments, Commander data, and every private URL below it; deleted workspaces are not retained as Revoked entries.
6. Saved Targets are Planner-scoped and retain imported alliance/tribe metadata.
7. Full Travian page import supports multiple languages and Arabic/RTL/Unicode digits, and selects only the primary viewed village.
8. Manual target entry accepts village name plus either a pasted Travian coordinate pair using `|` or `/`, or separate X/Y values; both Add Shared Target and Add and Save Target use the same parser.
9. REAL / FAKE is stored on the shared target and is consistent for every Participant; the Planner Target List uses the same badge design as Participant task cards, changes without reloading the whole Planner page, and automatically includes every listed target without requiring individual selection controls.
10. Participant plan generation covers every eligible active Participant source village against every shared target; movement uses wraparound map geometry and unit/world/boots/Arena settings.
11. The Planner can enter private Commander source villages, select shared targets, and confirm a private personal plan. Commander task cards use the Alliance Operations layout and the same movement calculator. Commander assignments are stored separately from Participant tasks and are not exposed by Participant RPCs.
12. Participant source-village forms support multiple manually added source villages, tribe-specific troops, Rams, Catapults, TS level, and Hero Boots without requiring JSON input.
13. The first participant report submission locks all report fields. Later changes require an explicit request and Planner approval. Approval is consumed by exactly one successful resubmission, after which the report locks again.
14. Participant task cards reuse the Alliance Operations participant layout and responsive grid, including REAL WAVE / FAKE ATTACK emphasis, target-coordinate badge, source village, slowest-unit time, send/arrival timestamps, live countdown, and matching dispatch button.
15. Planner announcements can be created, edited, pinned, prioritized, and deleted; Participant view is read-only. The permanent Gentle Reminder always appears before database-backed announcements and cannot be removed through Planner controls.
16. Planner participant reports are shown as readable village cards (coordinates, tribe, Tournament Square, boots, attack troops, Rams and Catapults); raw JSON and expandable JSON editors are not shown.
17. All PWP UI and date/time input formats are English on Owner, Planner, Participant, and invalid-link pages.
18. Republishing assignments preserves task IDs and unchanged task data; per-task comments are not part of the V1.1 Participant workflow.
19. Planner calculates and publishes every eligible assignment from one action; no intermediate schedule preview is shown.
20. The Participant task layout is visually aligned with the latest Alliance Operations compact task-card implementation on desktop and mobile.
21. Production Toolkit V662 and existing Alliance Operations regression tests remain unchanged and green.

## 11. Explicit non-goals for V1.1

- No separate Commander role or self-invitation. The Planner can create a private personal plan inside their own workspace.
- No general account registration/password management for Planner or Participant.
- No automatic GetterTools login/scraping or live TS polling.
- No shared/global Saved Targets.
- No cross-Planner data visibility or shared troop inventory.
- No Participant chat, task comments, or per-wave completion replies.
- No modifications to the existing Alliance Operations database or production interface.
