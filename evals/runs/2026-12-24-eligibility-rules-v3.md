# Elegibilidad por reglas — 2026-12-24

Reglas de `lib/eligibility.mjs` sobre los campos estructurados de `raw_payload`, contra `evals/labels/eval-set.v3.reference.jsonl` (50 avisos).

## Solo reglas

| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |
|---|---|---|---|---|---|---|
| ashby | 11 | 11 | 100 % | 100 % | 0 | 0 |
| getonboard | 19 | 18 | 72 % | 100 % | 0 | 0 |
| greenhouse | 7 | 6 | 100 % | 100 % | 0 | 0 |
| lever | 4 | 4 | 75 % | 100 % | 0 | 0 |
| weworkremotely | 9 | 9 | 44 % | 56 % | 4 | 0 |
| **Total** | 50 | 48 | 77 % | 92 % | 4 | 0 |

Oficina en Argentina (híbridos o presenciales decididos): 0 de 0.

Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):
- `getonboard/dataops-engineer-bc-tecnologia-remote`: latam → global (getonboard fully_remote); abierto a Argentina coincide
- `getonboard/desarrollador-semi-senior-automatizaciones-e-integraciones-iboost-social-remote`: latam → global (getonboard fully_remote); abierto a Argentina coincide
- `lever:ryzlabs/6552a869-7f1f-4281-b598-503bddb3d0be`: latam → argentina (lever workplaceType remote + country); abierto a Argentina coincide
- `getonboard/software-engineer-mlstacksolutions-remote`: latam → global (getonboard fully_remote); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/databricks-solutions-architect-banking-and-capital-markets-fins`: other_country → global (wwr region Anywhere in the World)
- `weworkremotely/https://weworkremotely.com/remote-jobs/maven-clinic-resolution-response-specialist`: other_country → global (wwr region Anywhere in the World)
- `getonboard/desarrollador-a-full-stack-jr-bc-tecnologia-remote`: latam → global (getonboard fully_remote); abierto a Argentina coincide
- `getonboard/desarrollador-a-full-stack-remote-argentina-lira-development-remote`: argentina → latam (getonboard remote_local + location limits); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/snowflake-solution-engineer`: argentina → latam (wwr region Latin America Only); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/databricks-solutions-architect-communications-media-entertainment-and-games`: other_country → global (wwr region Anywhere in the World)
- `weworkremotely/https://weworkremotely.com/remote-jobs/databricks-solutions-architect-digital-native-business-geo`: other_country → global (wwr region Anywhere in the World)

Sin decidir (quedan para el modelo):
- `greenhouse:gitlab/8943104002`: greenhouse remote without a known location (etiqueta: other_country)
- `getonboard/backend-engineer-python-fren-one-remote`: getonboard remote_local with unmapped tenants 105+114+8+7, regions 9+6 (etiqueta: latam)

