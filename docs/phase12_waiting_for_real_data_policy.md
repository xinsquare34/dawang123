# Phase 12 Waiting For Real Data Policy

When `data/user_offline/` contains no user-provided CSV and meta.json pair, Hermes must remain in waiting mode.

Allowed:
- Unit and integration tests may use synthetic fixtures.
- Strategy Lab bridge code may be tested without real market claims.
- audit-research may return WARNING for `no_real_offline_data_candidates`.

Forbidden:
- Synthetic fixtures must not be presented as real offline data.
- Strategy lab output from synthetic fixtures must not be described as market edge.
- Paper replay must not be described as live trading.
- Candidate ranking must not be described as investment advice.

Required dossier notice:

`No real user offline data was provided; all synthetic tests are not evidence of market edge.`
