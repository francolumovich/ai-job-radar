# Evaluación contra etiquetas — 2026-11-30

Etiquetas: `evals/labels/eval-set.v2.reference.jsonl` (50 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-28T18-58-37-qwen3_4b-prompt-v3` + reglas | `2026-11-30T20-32-16-qwen3_8b-prompt-v3` + reglas |
|---|---|---|
| Avisos puntuados | 50 | 50 |
| `modality` | – | – |
| `remote_eligibility` | – | – |
| `eligible_from_argentina` | – | – |
| `seniority` | 94 % (alta confianza: 93 %) | 94 % (alta confianza: 93 %) |
| `years_required` | 96 % (alta confianza: 95 %) | 98 % (alta confianza: 98 %) |
| `ai_component` | 74 % (alta confianza: 75 %) | 74 % (alta confianza: 73 %) |
| `ai_tools_required` | 94 % (alta confianza: 93 %) | 92 % (alta confianza: 91 %) |
| `office_in_argentina` | – | – |
| Abiertos a Argentina por error | – | – |
| Abiertos a Argentina no detectados | – | – |

## `2026-11-28T18-58-37-qwen3_4b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- unknown → lead: 2
- senior → unknown: 1

Errores de `ai_component`: 2 no detectados, 11 marcados de más.
Errores de `ai_tools_required`: 0 no detectados, 3 marcados de más.

## `2026-11-30T20-32-16-qwen3_8b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- unknown → lead: 2
- senior → unknown: 1

Errores de `ai_component`: 4 no detectados, 9 marcados de más.
Errores de `ai_tools_required`: 2 no detectados, 2 marcados de más.

