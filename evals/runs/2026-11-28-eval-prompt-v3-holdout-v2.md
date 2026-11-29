# Evaluación contra etiquetas — 2026-11-28

Etiquetas: `evals/labels/eval-set.v2.reference.jsonl` (50 avisos). Se puntúan solo los avisos que tienen etiqueta.

| Campo | `2026-11-28T18-58-37-qwen3_4b-prompt-v3` + reglas |
|---|---|
| Avisos puntuados | 50 |
| `modality` | – |
| `remote_eligibility` | – |
| `eligible_from_argentina` | – |
| `seniority` | 94 % (alta confianza: 93 %) |
| `years_required` | 96 % (alta confianza: 95 %) |
| `ai_component` | 74 % (alta confianza: 75 %) |
| `ai_tools_required` | 94 % (alta confianza: 93 %) |
| `office_in_argentina` | – |
| Abiertos a Argentina por error | – |
| Abiertos a Argentina no detectados | – |

## `2026-11-28T18-58-37-qwen3_4b-prompt-v3` + reglas

Errores de `seniority` (etiqueta → modelo):
- unknown → lead: 2
- senior → unknown: 1

Errores de `ai_component`: 2 no detectados, 11 marcados de más.
Errores de `ai_tools_required`: 0 no detectados, 3 marcados de más.

## Lectura

Medición sin sesgo: el v2 no se usó para ajustar las reglas de `lib/extraction-rules.mjs`. Las etiquetas de seniority, años e IA son la primera pasada de `claude-opus-5-5`, con 20 de 50 en confianza baja, y esperan la revisión de Franco.

| Campo | v1 (ajuste) | **v2 (validación)** | v2 solo modelo |
|---|---|---|---|
| `seniority` | 99 % | **94 %** | 70 % |
| `years_required` | 95 % | **96 %** | 90 % |
| `ai_component` | 87 % | **74 %** | 54 % |
| `ai_tools_required` | 95 % | **94 %** | 92 % |

- **Seniority, años y herramientas de IA se sostienen.** Las 3 fallas de seniority eran esperables:
  - "Staff Accountant", donde Staff es el nombre del puesto y no un nivel;
  - "Manager, SOX PMO", un puesto de manager sin equipo a cargo;
  - un aviso que dice "Senior" solo en el cuerpo del texto.
- **El componente de IA baja de 87 a 74 %: el ajuste sobre el v1 no se generaliza del todo.** Hay 11 marcados de más y 2 no detectados:
  - el texto institucional ("platform for the AI era", "builds software ... with AI") pasa el filtro;
  - "ML", de 2 letras, aparece en casi cualquier aviso;
  - en los 2 no detectados el modelo devolvió una lista de palabras clave en vez de una cita, y el control de citas la descarta.
- **No se ajusta nada sobre el v2,** para no perder el set de validación. Las mejoras posibles para el componente de IA son:
  - pedir una oración literal de al menos 4 palabras;
  - descartar el párrafo institucional del comienzo del aviso;
  - comparar con un modelo más grande en E5.

  Cualquiera de ellas se mide sobre un set nuevo.
- **Tiempo:** 9,6 s por aviso y 50/50 JSON válidos.

## Revisión de Franco (29/11/2026)

Revisó las etiquetas de contenido de los 50 avisos. Corrigió 3, todas en `is_dev_role`, que el modelo no extrae: un jefe de proyectos TI, un arquitecto de servicios profesionales y un solutions engineer, que piden trabajo práctico de ingeniería. Seniority, años, IA y herramientas de IA quedaron como estaban, así que las cifras de la tabla son ahora contra la referencia revisada.
