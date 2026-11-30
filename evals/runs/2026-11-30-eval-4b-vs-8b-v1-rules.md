# Evaluación contra etiquetas — 2026-11-30

Etiquetas: `evals/labels/eval-set.v1.reference.jsonl` (100 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-28T18-31-36-qwen3_4b-prompt-v3` + reglas | `2026-11-30T19-46-55-qwen3_8b-prompt-v3` + reglas |
|---|---|---|
| Avisos puntuados | 100 | 100 |
| `modality` | – | – |
| `remote_eligibility` | – | – |
| `eligible_from_argentina` | – | – |
| `seniority` | 99 % (alta confianza: 100 %) | 99 % (alta confianza: 100 %) |
| `years_required` | 95 % (alta confianza: 98 %) | 99 % (alta confianza: 100 %) |
| `ai_component` | 87 % (alta confianza: 91 %) | 85 % (alta confianza: 91 %) |
| `ai_tools_required` | 95 % (alta confianza: 96 %) | 93 % (alta confianza: 98 %) |
| `office_in_argentina` | – | – |
| Abiertos a Argentina por error | – | – |
| Abiertos a Argentina no detectados | – | – |

## `2026-11-28T18-31-36-qwen3_4b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- senior → lead: 1

Errores de `ai_component`: 2 no detectados, 11 marcados de más.
Errores de `ai_tools_required`: 3 no detectados, 2 marcados de más.

## `2026-11-30T19-46-55-qwen3_8b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- senior → lead: 1

Errores de `ai_component`: 3 no detectados, 12 marcados de más.
Errores de `ai_tools_required`: 7 no detectados, 0 marcados de más.

