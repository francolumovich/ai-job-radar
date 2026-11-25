# Evaluación contra etiquetas — 2026-11-25

Etiquetas: `evals/labels/eval-set.v1.claude-opus-5-5.jsonl` (100 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-25T15-26-44-qwen3_4b` | `2026-11-25T16-00-58-qwen3_4b-prompt-v2` |
|---|---|---|
| Avisos puntuados | 84 | 84 |
| `modality` | 98 % (alta confianza: 100 %) | 96 % (alta confianza: 98 %) |
| `remote_eligibility` | 42 % (alta confianza: 43 %) | 37 % (alta confianza: 45 %) |
| `eligible_from_argentina` | 58 % (alta confianza: 61 %) | 55 % (alta confianza: 59 %) |
| `seniority` | 54 % (alta confianza: 57 %) | 57 % (alta confianza: 59 %) |
| `years_required` | 83 % (alta confianza: 89 %) | 90 % (alta confianza: 93 %) |
| `ai_component` | 71 % (alta confianza: 80 %) | 71 % (alta confianza: 80 %) |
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

Las salidas son las del benchmark del 25/11 (`qwen3:4b`, sin recorte). Se puntúan los 84 avisos de esa muestra que también están en el set v1; los 15 de Remotive quedan afuera. Las etiquetas son la primera pasada de `claude-opus-5-5` según [la guía](../guia-etiquetado.md). 46 de 100 tienen confianza baja y la revisión de Franco está pendiente, así que las cifras son una primera señal y no un resultado cerrado.

1. **La elegibilidad es el problema principal, con los dos prompts.** El modelo acierta `remote_eligibility` en ~40 % de los casos. Peor todavía, **marca como abiertos a Argentina entre 34 y 37 avisos que no lo están** y no deja afuera ninguno que sí lo esté. Para el puntaje es el peor error posible: el radar recomendaría postularse a avisos que no aceptan candidatos desde Argentina.
   - v1 convierte casi cualquier remoto restringido en `global` (26 casos de `other_country → global`).
   - v2 lo convierte en `latam` (14 casos) y además marca `latam` en 6 híbridos. Confirma el sesgo que había mostrado la revisión manual.
   - Las dos casi nunca usan `other_country`.
2. **La modalidad está resuelta:** 96–98 %.
3. **Seniority:** ~55 % con los dos prompts. v1 se equivoca más con `unknown`; v2 **inventa `mid`** en 21 avisos que no declaran nivel. El glosario empuja hacia `mid`.
4. **Años de experiencia:** v2 mejora (83 → 90 %).
5. **`ai_component`:** 71 % con los dos prompts. Falla en los dos sentidos: confunde el texto institucional sobre IA con un puesto de IA, y no detecta los productos de IA cuando el aviso no lo dice en la parte de requisitos.

## Consecuencias para E3

- La elegibilidad no debe salir del modelo cuando la fuente trae el dato estructurado (ADR 0006). Hay que medir una regla en código contra estas mismas etiquetas antes de decidir.
- Ninguno de los dos prompts gana con claridad. v2 es más rápido y mejor en años; v1 es mejor en elegibilidad y no inventa seniority. El próximo prompt sale de estos errores concretos, no de un glosario más largo.
