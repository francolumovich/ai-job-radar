# Elegibilidad por reglas — 2026-11-27

Reglas de `lib/eligibility.mjs` sobre los campos estructurados de `raw_payload`, contra `evals/labels/eval-set.v2.claude-opus-5-5.jsonl` (50 avisos).

## Solo reglas

| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |
|---|---|---|---|---|---|---|
| ashby | 10 | 10 | 100 % | 100 % | 0 | 0 |
| getonboard | 10 | 8 | 100 % | 100 % | 0 | 0 |
| greenhouse | 10 | 10 | 100 % | 100 % | 0 | 0 |
| lever | 10 | 10 | 80 % | 100 % | 0 | 0 |
| weworkremotely | 10 | 10 | 90 % | 100 % | 0 | 0 |
| **Total** | 50 | 48 | 94 % | 100 % | 0 | 0 |

Oficina en Argentina (híbridos o presenciales decididos): 16 de 16.

Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):
- `lever:ryzlabs/c0c4753d-098b-466e-ad15-c02133f58035`: latam → argentina (lever workplaceType remote + country); abierto a Argentina coincide
- `lever:ryzlabs/4a9dffab-061b-4ae6-891b-8a12f4cb5842`: latam → argentina (lever workplaceType remote + country); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/fin-forward-deployed-engineer`: not_remote → other_country (wwr Anywhere narrowed by country or headquarters line); abierto a Argentina coincide

Sin decidir (quedan para el modelo):
- `getonboard/senior-product-engineer-chipax-remote`: getonboard remote_local without countries (etiqueta: latam)
- `getonboard/desarrollador-sap-abap-senior-factor-it-remote`: getonboard remote_local without countries (etiqueta: unknown)

## Lectura

Set de validación v2: 50 avisos, 10 por familia, elegidos con otra semilla (`holdout-v2`) y sin ningún aviso del v1, que es el set con el que se escribieron las reglas. Las etiquetas son de `claude-opus-5-5`, solo de los campos de ubicación, y están pendientes de la revisión de Franco.

- **Las reglas se sostienen fuera del set con el que se escribieron:** deciden 48 de 50 y aciertan "abierto a Argentina" en los 48. No abren ninguno por error ni dejan afuera uno abierto. La oficina en Argentina sale bien en los 16 híbridos o presenciales.
- **Las 3 diferencias de `remote_eligibility` no cambian si el aviso está abierto a Argentina:**
  - dos avisos de Ryz Labs tienen `country: AR` en el campo estructurado, pero el texto dice "solo candidatos de LatAm" (`latam`, no `argentina`);
  - Fin es híbrido según el texto, aunque la línea "Headquarters" diga remoto.
- **Sin decidir:** los 2 casos de Get on Board `remote_local` sin país, el mismo patrón que en el v1.
- **Sesgo posible:** quien etiquetó conocía las reglas. Por eso hace falta la revisión de Franco antes de dar la cifra por buena.
