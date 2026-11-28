# Evaluación contra etiquetas — 2026-11-28

Etiquetas: `evals/labels/eval-set.v1.reference.jsonl` (100 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-25T15-26-44-qwen3_4b` + reglas | `2026-11-25T16-00-58-qwen3_4b-prompt-v2` + reglas | `2026-11-28T18-31-36-qwen3_4b-prompt-v3` + reglas |
|---|---|---|---|
| Avisos puntuados | 84 | 84 | 100 |
| `modality` | 98 % (alta confianza: 100 %) | 96 % (alta confianza: 98 %) | – |
| `remote_eligibility` | 40 % (alta confianza: 43 %) | 37 % (alta confianza: 45 %) | – |
| `eligible_from_argentina` | 60 % (alta confianza: 61 %) | 56 % (alta confianza: 59 %) | – |
| `seniority` | 99 % (alta confianza: 100 %) | 99 % (alta confianza: 100 %) | 99 % (alta confianza: 100 %) |
| `years_required` | 85 % (alta confianza: 89 %) | 96 % (alta confianza: 100 %) | 95 % (alta confianza: 98 %) |
| `ai_component` | 81 % (alta confianza: 82 %) | 82 % (alta confianza: 84 %) | 87 % (alta confianza: 91 %) |
| `ai_tools_required` | 69 % (alta confianza: 75 %) | 67 % (alta confianza: 70 %) | 95 % (alta confianza: 96 %) |
| `office_in_argentina` | 100 % de 27 (alta confianza: 100 %) | 100 % de 27 (alta confianza: 100 %) | – |
| Abiertos a Argentina por error | 34 | 37 | – |
| Abiertos a Argentina no detectados | 0 | 0 | – |

## `2026-11-25T15-26-44-qwen3_4b` + reglas

Errores de `remote_eligibility` (etiqueta → modelo):
- other_country → global: 26
- other_country → not_remote: 9
- other_country → latam: 4
- latam → global: 3
- not_remote → other_country: 2
- not_remote → argentina: 2
- argentina → global: 2
- other_country → argentina: 1
- not_remote → global: 1

Errores de `seniority` (etiqueta → modelo):
- senior → lead: 1

Errores de `ai_component`: 2 no detectados, 14 marcados de más.
Errores de `ai_tools_required`: 26 no detectados, 0 marcados de más.

## `2026-11-25T16-00-58-qwen3_4b-prompt-v2` + reglas

Errores de `remote_eligibility` (etiqueta → modelo):
- other_country → latam: 14
- other_country → not_remote: 10
- other_country → global: 9
- other_country → argentina: 6
- not_remote → latam: 6
- global → latam: 2
- latam → global: 2
- not_remote → argentina: 2
- argentina → latam: 2

Errores de `seniority` (etiqueta → modelo):
- senior → lead: 1

Errores de `ai_component`: 1 no detectados, 14 marcados de más.
Errores de `ai_tools_required`: 28 no detectados, 0 marcados de más.

## `2026-11-28T18-31-36-qwen3_4b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- senior → lead: 1

Errores de `ai_component`: 2 no detectados, 11 marcados de más.
Errores de `ai_tools_required`: 3 no detectados, 2 marcados de más.

## Lectura

Las tres corridas de `qwen3:4b` se puntúan con `lib/extraction-rules.mjs` aplicado (`--finalize`) contra la referencia v1. Las de v1 y v2 cubren 84 avisos; la de v3, los 100.

| Campo | v3 solo modelo | v3 + reglas | Mejor de v1/v2 + reglas |
|---|---|---|---|
| `seniority` | 69 % | **99 %** | 99 % |
| `years_required` | 85 % | 95 % | 96 % (v2) |
| `ai_component` | 60 % | **87 %** | 82 % (v2) |
| `ai_tools_required` | 89 % | **95 %** | 69 % (v1) |

- **Seniority:** casi todo sale del título y del nivel estructurado de Get on Board. De la cita del modelo solo se acepta semi senior, intermedio o junior. En la primera versión de las reglas, la cita acertó 1 de 5: "senior" y "lead" en el cuerpo del aviso suelen ser adjetivos o verbos ("senior stakeholders", "lead the codebase").
- **IA:** el modelo sigue mezclando "usar herramientas de IA" con "construir con IA". El código descarta las citas que solo hablan de herramientas, y quedan 11 marcados de más (texto institucional como "builds software ... with AI") y 2 no detectados.
- **Años:** el modelo escribe 0 cuando el aviso no dice nada; el código lo toma como "no lo dice".
- **Tiempo:** v3 tarda 8,8 s por aviso, igual que v2 (8,3 s). La salida no se achicó porque las citas ocupan lo que liberaron los campos de ubicación.
- **Cuidado, posible sobreajuste:** estas reglas se ajustaron mirando los errores sobre el v1. El v2 solo tiene etiquetas de ubicación, así que todavía no hay medición sin sesgo de seniority, años e IA.
