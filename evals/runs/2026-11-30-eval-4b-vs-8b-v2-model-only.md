# Evaluación contra etiquetas — 2026-11-30

Etiquetas: `evals/labels/eval-set.v2.reference.jsonl` (50 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-28T18-58-37-qwen3_4b-prompt-v3` | `2026-11-30T20-32-16-qwen3_8b-prompt-v3` |
|---|---|---|
| Avisos puntuados | 50 | 50 |
| `modality` | – | – |
| `remote_eligibility` | – | – |
| `eligible_from_argentina` | – | – |
| `seniority` | 70 % (alta confianza: 68 %) | 84 % (alta confianza: 82 %) |
| `years_required` | 90 % (alta confianza: 89 %) | 92 % (alta confianza: 91 %) |
| `ai_component` | 54 % (alta confianza: 52 %) | 54 % (alta confianza: 52 %) |
| `ai_tools_required` | 92 % (alta confianza: 95 %) | 84 % (alta confianza: 82 %) |
| `office_in_argentina` | – | – |
| Abiertos a Argentina por error | – | – |
| Abiertos a Argentina no detectados | – | – |

## `2026-11-28T18-58-37-qwen3_4b-prompt-v3`

Errores de `seniority` (etiqueta → modelo):
- unknown → mid: 6
- unknown → junior: 4
- unknown → senior: 3
- mid → unknown: 1
- unknown → lead: 1

Errores de `ai_component`: 0 no detectados, 23 marcados de más.
Errores de `ai_tools_required`: 0 no detectados, 4 marcados de más.

## `2026-11-30T20-32-16-qwen3_8b-prompt-v3`

Errores de `seniority` (etiqueta → modelo):
- mid → unknown: 3
- lead → unknown: 2
- unknown → senior: 1
- unknown → junior: 1
- junior → unknown: 1

Errores de `ai_component`: 0 no detectados, 23 marcados de más.
Errores de `ai_tools_required`: 6 no detectados, 2 marcados de más.

