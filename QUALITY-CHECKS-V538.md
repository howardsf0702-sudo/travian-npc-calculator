# Travian Toolkit — Quality Checks (rolling file)

Current release: V542 — NPC top resource-icon mapping.

- JavaScript syntax and repository references checked.
- NPC village parser regression uses the copied Travian top-bar icon order.
- Expected stocks from the current supplied example: wood 4,500; clay 3,422; iron 13,223; crop/NPC 米 129,974.
- Warehouse capacity 240,000 and granary capacity 245,000 are metadata only, never stock values.
- Additional crop-bar icon value 4,794 is shown separately and not written into a stock field.
- Labeled hourly-production values remain parsed separately from current stock.
- Static QA does not replace an authenticated in-browser Travian smoke test.
