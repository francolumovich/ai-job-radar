# Elegibilidad por reglas — 2026-11-27

Reglas de `lib/eligibility.mjs` sobre los campos estructurados de `raw_payload`, contra `evals/labels/eval-set.v1.reference.jsonl` (100 avisos).

## Solo reglas

| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |
|---|---|---|---|---|---|---|
| ashby | 20 | 20 | 95 % | 100 % | 0 | 0 |
| getonboard | 20 | 20 | 100 % | 100 % | 0 | 0 |
| greenhouse | 20 | 20 | 100 % | 100 % | 0 | 0 |
| lever | 20 | 20 | 100 % | 100 % | 0 | 0 |
| weworkremotely | 20 | 20 | 95 % | 100 % | 0 | 0 |
| **Total** | 100 | 100 | 98 % | 100 % | 0 | 0 |

Oficina en Argentina (híbridos o presenciales decididos): 30 de 30.

Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):
- `ashby:latamcent/ba1b32b4-6361-46b9-8805-b013ec65870f`: not_remote → other_country (ashby workplaceType Remote + locations); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/wrike-staff-software-engineer`: not_remote → other_country (wwr Anywhere narrowed by country or headquarters line); abierto a Argentina coincide

Sin decidir (quedan para el modelo):

## Reglas + modelo: `2026-11-25T15-26-44-qwen3_4b`

84 avisos con salida del modelo; las reglas deciden 84 y el modelo el resto.

| | Solo modelo | Reglas + modelo |
|---|---|---|
| `remote_eligibility` correcta | 40 % | 98 % |
| Abierto a Argentina correcto | 60 % | 100 % |
| Abiertos a Argentina por error | 34 | 0 |
| Abiertos a Argentina no detectados | 0 | 0 |

## Reglas + modelo: `2026-11-25T16-00-58-qwen3_4b-prompt-v2`

84 avisos con salida del modelo; las reglas deciden 84 y el modelo el resto.

| | Solo modelo | Reglas + modelo |
|---|---|---|
| `remote_eligibility` correcta | 37 % | 98 % |
| Abierto a Argentina correcto | 56 % | 100 % |
| Abiertos a Argentina por error | 37 | 0 |
| Abiertos a Argentina no detectados | 0 | 0 |

## Lectura

El set v1 con las reglas que leen los límites de país y región de Get on Board.

- **Las reglas deciden los 100 avisos** (antes, 96) y aciertan "abierto a Argentina" en los 100.
- Combinadas con el modelo, no queda ningún aviso abierto por error sobre 84.
- **Dos etiquetas del v1 se corrigieron** (`evals/labels/eval-set.v1.corrections.json`), Niuro e Improving. La política de remoto de la página pública dice LATAM y la primera pasada no la vio, porque no viene en la descripción de la API.
- **Fuera de los sets** (1.204 avisos) las reglas deciden el 97,5 %. Quedan 30 de Greenhouse: 28 con una ubicación sin modalidad (por ejemplo "Argentina") y 2 "Remote" sin país.
