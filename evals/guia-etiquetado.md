# Guía de etiquetado — set de evaluación v1

El set (`eval-set.v1.json`) tiene 100 avisos: 20 por familia de fuente (Ashby, Get on Board, Greenhouse, Lever y We Work Remotely), elegidos por hash fijo. 84 coinciden con la muestra del benchmark de prompts del 25/11. Las etiquetas se ponen leyendo el aviso entero y los campos estructurados de la fuente (`raw_payload`), sin usar el prompt ni las salidas de los modelos.

Las etiquetas son el **dato de referencia** contra el que se mide cada combinación de prompt y modelo. No contienen texto de los avisos: las notas están escritas con palabras propias.

## Campos

| Campo | Valores | Regla |
|---|---|---|
| `modality` | `remote`, `hybrid`, `onsite`, `unknown` | Dónde se trabaja. Si el aviso dice remoto pero pide ir a una oficina algunos días, es `hybrid`. "Remoto dentro de un país" sigue siendo `remote`. |
| `remote_eligibility` | `global`, `latam`, `argentina`, `other_country`, `not_remote`, `unknown` | A quién se puede contratar. Ver la precedencia más abajo. |
| `eligible_from_argentina` | `true`, `false`, `null` | Si una persona que vive en Argentina puede postularse para trabajar **en forma remota** desde Argentina. Es la pregunta que de verdad importa para el puntaje. Híbrido o presencial = `false`, aunque la oficina esté en Argentina (eso se juzga por la ciudad). `null` si es remoto y el aviso no da elementos. |
| `seniority` | `junior`, `mid`, `senior`, `lead`, `unknown` | El nivel que el aviso **declara** en el título o en los requisitos. Semi Senior/SSr/Intermediate/Mid = `mid`; Staff/Principal/Lead/Head/Manager de un equipo = `lead`. No se infiere de los años. Si el título y el texto difieren, manda el título. |
| `years_required` | entero o `null` | Mínimo de años pedidos en el requisito principal. Para un rango, el mínimo. "5+ años, o 3 con maestría" → 5. |
| `ai_component` | `true`, `false` | `true` si (a) las tareas del puesto incluyen construir, diseñar u operar funciones con LLM, agentes, RAG, machine learning o automatización con IA, o (b) el producto central de la empresa es un producto de IA (es lo que vende). No cuentan: el texto institucional que llama "AI-powered" a una plataforma cuyo centro es otra cosa, ni usar herramientas de IA (para programar, prospectar o redactar). |
| `is_dev_role` | `true`, `false` | Puesto de desarrollo de software (backend, frontend, full stack, móvil, datos/ML como ingeniería, DevOps/SRE). Ventas, soporte, diseño, producto, QA manual, reclutamiento o gestión no técnica = `false`. Sirve para medir el filtro previo. |
| `confidence` | `high`, `low` | `low` cuando el aviso es ambiguo y otra persona podría etiquetarlo distinto. |
| `notes` | texto breve | Por qué, en los casos dudosos. |

## Precedencia de `remote_eligibility`

1. Si `modality` es `hybrid` u `onsite` → `not_remote`.
2. Si acepta cualquier país ("anywhere", "worldwide") → `global`.
3. Si acepta América Latina como región, una lista de países solo latinoamericanos que incluye a Argentina, o "las Américas" → `latam`.
4. Si nombra a Argentina como el único país, o dentro de una lista de países de varias regiones (por ejemplo Reino Unido, Polonia, Brasil y Argentina) → `argentina`.
5. Si es remoto pero limitado a países que no incluyen a Argentina ("US only", "EMEA", "remoto en Chile") → `other_country`.
6. Si es remoto y no dice nada sobre la ubicación → `unknown`.

Los campos estructurados de la fuente valen como dato del aviso. Por ejemplo, en Get on Board `remote_modality: remote_local` con `countries: [Chile]` es remoto limitado a Chile, y en We Work Remotely `region: "Anywhere in the World"` es global, salvo que el texto lo contradiga. Si el texto contradice el campo estructurado, manda el texto y se anota en `notes`.

## Quién etiqueta

- **v1, `claude-opus-5-5`, 25/11/2026:** primera pasada completa sobre los 100 avisos.
- **Revisión de Franco:** pendiente. Revisa al menos los avisos con `confidence: low` y una muestra al azar de los demás. Donde no esté de acuerdo, corrige la etiqueta y anota el motivo. Las diferencias miden qué tan confiable es la primera pasada.
