# Elegibilidad por reglas — 2026-11-27

Reglas de `lib/eligibility.mjs` sobre los campos estructurados de `raw_payload`, contra `evals/labels/eval-set.v1.reference.jsonl` (100 avisos).

## Solo reglas

| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |
|---|---|---|---|---|---|---|
| ashby | 20 | 20 | 95 % | 100 % | 0 | 0 |
| getonboard | 20 | 16 | 100 % | 100 % | 0 | 0 |
| greenhouse | 20 | 20 | 100 % | 100 % | 0 | 0 |
| lever | 20 | 20 | 100 % | 100 % | 0 | 0 |
| weworkremotely | 20 | 20 | 95 % | 100 % | 0 | 0 |
| **Total** | 100 | 96 | 98 % | 100 % | 0 | 0 |

Oficina en Argentina (híbridos o presenciales decididos): 30 de 30.

Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):
- `ashby:latamcent/ba1b32b4-6361-46b9-8805-b013ec65870f`: not_remote → other_country (ashby workplaceType Remote + locations); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/wrike-staff-software-engineer`: not_remote → other_country (wwr Anywhere narrowed by country or headquarters line); abierto a Argentina coincide

Sin decidir (quedan para el modelo):
- `getonboard/backend-developer-java-spring-boot-aws-interfell-remote`: getonboard remote_local without countries (etiqueta: other_country)
- `getonboard/senior-net-backend-developer-legacy-platform-niuro-remote`: getonboard remote_local without countries (etiqueta: global)
- `getonboard/full-stack-engineer-react-net-aws-improving-remote`: getonboard remote_local without countries (etiqueta: unknown)
- `getonboard/analista-programador-mainframe-cobol-bc-tecnologia-remote`: getonboard remote_local without countries (etiqueta: other_country)

## Reglas + modelo: `2026-11-25T15-26-44-qwen3_4b`

84 avisos con salida del modelo; las reglas deciden 81 y el modelo el resto.

| | Solo modelo | Reglas + modelo |
|---|---|---|
| `remote_eligibility` correcta | 42 % | 95 % |
| Abierto a Argentina correcto | 58 % | 98 % |
| Abiertos a Argentina por error | 34 | 1 |
| Abiertos a Argentina no detectados | 0 | 0 |

## Reglas + modelo: `2026-11-25T16-00-58-qwen3_4b-prompt-v2`

84 avisos con salida del modelo; las reglas deciden 81 y el modelo el resto.

| | Solo modelo | Reglas + modelo |
|---|---|---|
| `remote_eligibility` correcta | 37 % | 96 % |
| Abierto a Argentina correcto | 55 % | 99 % |
| Abiertos a Argentina por error | 37 | 0 |
| Abiertos a Argentina no detectados | 0 | 0 |

## Lectura

- **Sobre el set de evaluación**, las reglas deciden 96 de 100 avisos y en todos aciertan si el aviso está abierto a Argentina. Las 2 diferencias de `remote_eligibility` son avisos que el campo estructurado da como remotos y el texto como híbridos (LatamCent en México, Wrike); los dos quedan cerrados para Argentina igual.
- **Combinadas con el modelo** para los 4 que no deciden, los avisos abiertos a Argentina por error bajan de 34–37 a 0–1 sobre 84.
- **Cuidado, posible sobreajuste:** las reglas se escribieron mirando estos mismos 100 avisos. Hace falta un set nuevo, que no se haya usado para escribirlas, para medirlas sin sesgo.
- **Fuera del set** (1.204 avisos sin etiquetar) las reglas deciden el 92 %. No deciden en estos casos:
  - Get on Board `remote_local` sin país (64);
  - Greenhouse con una ubicación sin modalidad dentro de Argentina, por ejemplo "Argentina" sola (28);
  - Greenhouse "Remote" sin país (2).
- **Confianza baja:** en We Work Remotely, "Anywhere in the World" sin otra pista se toma como global (28 avisos fuera del set). Algunos nombran un país en el título, así que quedan para revisar el aviso.
