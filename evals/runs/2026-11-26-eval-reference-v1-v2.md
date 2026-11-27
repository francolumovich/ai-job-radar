# Evaluación contra etiquetas — 2026-11-26

Etiquetas: `evals/labels/eval-set.v1.reference.jsonl` (100 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-25T15-26-44-qwen3_4b` | `2026-11-25T16-00-58-qwen3_4b-prompt-v2` |
|---|---|---|
| Avisos puntuados | 84 | 84 |
| `modality` | 98 % (alta confianza: 100 %) | 96 % (alta confianza: 98 %) |
| `remote_eligibility` | 42 % (alta confianza: 43 %) | 37 % (alta confianza: 45 %) |
| `eligible_from_argentina` | 58 % (alta confianza: 61 %) | 55 % (alta confianza: 59 %) |
| `seniority` | 54 % (alta confianza: 57 %) | 57 % (alta confianza: 59 %) |
| `years_required` | 83 % (alta confianza: 89 %) | 90 % (alta confianza: 93 %) |
| `ai_component` | 74 % (alta confianza: 80 %) | 74 % (alta confianza: 80 %) |
| `office_in_argentina` | 100 % de 27 (alta confianza: 100 %) | 100 % de 27 (alta confianza: 100 %) |
| Abiertos a Argentina por error | 34 | 37 |
| Abiertos a Argentina no detectados | 0 | 0 |

## `2026-11-25T15-26-44-qwen3_4b`

Errores de `remote_eligibility` (etiqueta → modelo):
- other_country → global: 26
- other_country → not_remote: 9
- other_country → latam: 4
- not_remote → other_country: 2
- not_remote → argentina: 2
- argentina → global: 2
- other_country → argentina: 1
- not_remote → global: 1
- unknown → global: 1
- latam → global: 1

Errores de `seniority` (etiqueta → modelo):
- unknown → mid: 10
- lead → senior: 6
- mid → unknown: 5
- senior → unknown: 5
- junior → unknown: 4
- lead → mid: 4
- unknown → junior: 3
- lead → unknown: 2

## `2026-11-25T16-00-58-qwen3_4b-prompt-v2`

Errores de `remote_eligibility` (etiqueta → modelo):
- other_country → latam: 14
- other_country → not_remote: 10
- other_country → global: 9
- other_country → argentina: 6
- not_remote → latam: 6
- global → latam: 2
- not_remote → argentina: 2
- argentina → latam: 2
- unknown → latam: 1
- latam → global: 1

Errores de `seniority` (etiqueta → modelo):
- unknown → mid: 21
- senior → mid: 5
- lead → mid: 5
- unknown → junior: 2
- lead → senior: 2
- senior → lead: 1

## Lectura

Mismas salidas que la medición del 25/11, ahora contra la referencia revisada. Franco revisó 56 avisos y corrigió 3 campos.

- **Las cifras casi no cambian:** `ai_component` sube de 71 a 74 % porque dos de las correcciones bajaron a `false` etiquetas que el modelo ya tenía en `false`. La corrección de elegibilidad (remoto solo en Chile) no mueve el total. La primera pasada era confiable, así que la conclusión del 25/11 se mantiene: la elegibilidad tiene que salir del código.
- **`office_in_argentina` (campo nuevo):** en los 27 avisos híbridos o presenciales de la muestra, los dos prompts ubican bien la oficina dentro o fuera de Argentina. La comparación se hace sobre el texto libre de `location_if_onsite`. Para el puntaje falta la ciudad, que es lo que decide si un híbrido sirve (Tandil).
