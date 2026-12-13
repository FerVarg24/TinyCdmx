# STATE

Phase: execution
Updated: 1797132627
AVAILABLE: -
CLAIMED: TCX-040 
BLOCKED: -
REVIEW: -
INTEGRATED: (39; last 12) ... TCX-028 TCX-029 TCX-030 TCX-031 TCX-032 TCX-033 TCX-034 TCX-035 TCX-036 TCX-037 TCX-038 TCX-039 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
TCX-040 | CLAIMED | fer-3 | until 1797135244

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1797129301 | TCX-037 | voice.init fuera de MODULES para no romper main.test | Why: main.test fija el orden
- 1797131267 | TCX-038 | follow-up of TCX-037 by fer-1: Voz: Haiku 5.5 piensa por defecto y con max_tokens 300 no deja texto (stop_reason max_tokens) → thinking disabled + effort
- 1797131275 | TCX-039 | follow-up of TCX-032 by fer-1: Cámara choca al rotar: en focused orbitGoal=yaw persigue la isla y deshace el giro (rig.ts:316); la zona muerta de drag acu
- 1797132473 | TCX-040 | follow-up of TCX-038 by fer-1: Voz con búsqueda web: Sonnet 5.5 + web_search_20260209 (máx 2 búsquedas, ubicación CDMX), thinking between_tools, effort
- 1797132627 | deadline decision/TCX-038-1797131725/1797132625 | REVERSIBLE_AND_LOG | Option: editar aserción max_tokens 300→1024; Why: el criterio exige 1024; sin allow --tests

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
