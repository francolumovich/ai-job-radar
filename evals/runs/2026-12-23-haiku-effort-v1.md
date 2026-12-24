# Comparación de modelos — 2026-12-23

Prompt v3. "Solo → con reglas": aciertos de la respuesta del modelo, y después de `lib/extraction-rules.mjs`. La rúbrica decide con las etiquetas y con el stack que extrajo cada modelo, porque el stack no está etiquetado.

## Set v1 (100 avisos)

| | claude-haiku-5-5 (low) | claude-haiku-5-5 (medium) |
|---|---|---|
| JSON válido | 100 de 100 | 100 de 100 |
| `seniority`, solo → con reglas | 77 % → 99 % | 79 % → 99 % |
| `years_required`, solo → con reglas | 98 % → 98 % | 99 % → 99 % |
| `ai_component`, solo → con reglas | 87 % → 91 % | 88 % → 89 % |
| `ai_tools_required`, solo → con reglas | 96 % → 98 % | 96 % → 99 % |
| Componente de IA con reglas: de más / no detectados | 8 / 1 | 10 / 1 |
| Misma decisión que la rúbrica | 100 de 100 | 100 de 100 |
| Para postular o revisar según la rúbrica | 7 | 7 |
| … que el pipeline perdió | 0 | 0 |
| … que el pipeline agregó de más | 0 | 0 |
| Segundos por aviso, media / p90 | 1.3 / 1.8 | 1.6 / 2.8 |
| Costo por aviso (USD) | 0.000304 | 0.000335 |

Avisos donde acierta solo claude-haiku-5-5 (low) / solo claude-haiku-5-5 (medium), con reglas: `seniority` 0 / 0, `years_required` 0 / 1, `ai_component` 3 / 1, `ai_tools_required` 0 / 1, decisión 0 / 0.

Errores con reglas, solo del v1:

- claude-haiku-5-5 (low), `seniority`: `ashby:kraken.com/d8012425-f007-43db-b48d-3b456812f940`
- claude-haiku-5-5 (low), `years_required`: `greenhouse:sezzle/8044541003`, `lever:despegar/bab41cf5-bed8-4143-9b44-49cca3919672`
- claude-haiku-5-5 (low), `ai_component`: `weworkremotely/https://weworkremotely.com/remote-jobs/fixd-automotive-vehicle-condition-inspector-remote`, `ashby:canals/54128b8e-91b8-49d8-a71f-cf99b72cafbf`, `ashby:canals/aa16e377-1992-4c0a-8fde-7fc840e4ce1c`, `greenhouse:sezzle/8010086003`, `weworkremotely/https://weworkremotely.com/remote-jobs/gitlab-backend-engineer-python-ai-engineering-agent-foundations`, `ashby:kraken.com/feb54ac3-0bff-44bf-a6a2-b56f6db1fc83`, `getonboard/desarrollador-a-full-stack-java-angular-bc-tecnologia-santiago`, `getonboard/senior-software-engineer-solvo-global-ciudad-de-mexico-552f`, `greenhouse:gitlab/8859224002`
- claude-haiku-5-5 (low), `ai_tools_required`: `lever:despegar/3fbc1dd3-9fee-4dbc-be9a-63787bd658ad`, `ashby:kraken.com/e0230515-9bbe-4fbd-a183-9444bcd8c56f`
- claude-haiku-5-5 (medium), `seniority`: `ashby:kraken.com/d8012425-f007-43db-b48d-3b456812f940`
- claude-haiku-5-5 (medium), `years_required`: `lever:despegar/bab41cf5-bed8-4143-9b44-49cca3919672`
- claude-haiku-5-5 (medium), `ai_component`: `weworkremotely/https://weworkremotely.com/remote-jobs/fixd-automotive-vehicle-condition-inspector-remote`, `ashby:canals/54128b8e-91b8-49d8-a71f-cf99b72cafbf`, `ashby:canals/aa16e377-1992-4c0a-8fde-7fc840e4ce1c`, `ashby:canals/f1feaeed-45cf-41e6-bb29-ef4aa7450bd9`, `weworkremotely/https://weworkremotely.com/remote-jobs/descript-software-engineer-product`, `greenhouse:sezzle/8010086003`, `weworkremotely/https://weworkremotely.com/remote-jobs/wrike-staff-software-engineer`, `ashby:kraken.com/feb54ac3-0bff-44bf-a6a2-b56f6db1fc83`, `getonboard/desarrollador-a-full-stack-java-angular-bc-tecnologia-santiago`, `getonboard/senior-software-engineer-solvo-global-ciudad-de-mexico-552f`, `greenhouse:gitlab/8859224002`
- claude-haiku-5-5 (medium), `ai_tools_required`: `lever:despegar/3fbc1dd3-9fee-4dbc-be9a-63787bd658ad`
