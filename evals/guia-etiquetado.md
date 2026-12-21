# Guía de etiquetado — set de evaluación v1

El set (`eval-set.v1.json`) tiene 100 avisos: 20 por familia de fuente (Ashby, Get on Board, Greenhouse, Lever y We Work Remotely), elegidos por hash fijo. 84 coinciden con la muestra del benchmark de prompts del 25/11. Las etiquetas se ponen leyendo el aviso entero y los campos estructurados de la fuente (`raw_payload`), sin usar el prompt ni las salidas de los modelos.

Las etiquetas son el **dato de referencia** contra el que se mide cada combinación de prompt y modelo. No contienen texto de los avisos: las notas están escritas con palabras propias.

## Campos

| Campo | Valores | Regla |
|---|---|---|
| `modality` | `remote`, `hybrid`, `onsite`, `unknown` | Dónde se trabaja. Si el aviso dice remoto pero pide ir a una oficina algunos días, es `hybrid`. "Remoto dentro de un país" sigue siendo `remote`. |
| `remote_eligibility` | `global`, `latam`, `argentina`, `other_country`, `not_remote`, `unknown` | A quién se puede contratar. Ver la precedencia más abajo. |
| `eligible_from_argentina` | `true`, `false`, `null` | Si una persona que vive en Argentina puede postularse para trabajar **en forma remota** desde Argentina. Es la pregunta que de verdad importa para el puntaje. Híbrido o presencial = `false`, aunque la oficina esté en Argentina (eso se juzga por la ciudad). `null` si es remoto y el aviso no da elementos. |
| `office_countries`, `office_cities` | códigos ISO de país y ciudades, o `null` | Solo para híbrido o presencial: dónde queda la oficina a la que hay que ir. Lista vacía de ciudades si el aviso nombra solo el país. Remoto = `null`. |
| `office_in_argentina` | `true`, `false`, `null` | Sale de `office_countries`. Separa un híbrido en Argentina (que se juzga por la ciudad) de uno en otro país. |
| `seniority` | `junior`, `mid`, `senior`, `lead`, `unknown` | El nivel que el aviso **declara** en el título o en los requisitos. Semi Senior/SSr/Intermediate/Mid = `mid`; Staff/Principal/Lead/Head/Manager de un equipo = `lead`. No se infiere de los años. Si el título y el texto difieren, manda el título. |
| `years_required` | entero o `null` | Mínimo de años pedidos en el requisito principal. Para un rango, el mínimo. "5+ años, o 3 con maestría" → 5. |
| `ai_component` | `true`, `false` | `true` si (a) las tareas del puesto incluyen construir, diseñar u operar funciones con LLM, agentes, RAG, machine learning o automatización con IA, o (b) el producto central de la empresa es un producto de IA (es lo que vende). No cuentan: el texto institucional que llama "AI-powered" a una plataforma cuyo centro es otra cosa, ni usar herramientas de IA (para programar, prospectar o redactar). |
| `ai_tools_required`, `ai_tools_scope` | `true`/`false`; `role`, `company` o `null` | Si el aviso pide o espera que la persona use herramientas de IA en su trabajo (Claude, ChatGPT, Copilot, agentes de código, "AI fluency"), como requisito, deseable o expectativa declarada. `role` si lo pide el texto del puesto; `company` si solo lo dice un texto institucional para todo el personal. Construir funciones de IA es `ai_component`, no este campo. |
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

El texto institucional de la empresa (beneficios, "quiénes somos") tampoco define la modalidad de un puesto, igual que no define `ai_component`. Si solo ese texto habla de modalidad híbrida u oficina, y el aviso y sus campos dicen remoto, es `remote`. Ante la duda se elige la etiqueta que no descarta el aviso: un falso positivo cuesta una lectura; un falso negativo, una oportunidad perdida (decisión de Franco, 21/12/2026).

## Quién etiqueta

- **v1, `claude-opus-5-5`, 25/11/2026:** primera pasada completa sobre los 100 avisos.
- **Revisión de Franco, 26/11/2026** (`labels/eval-set.v1.review-franco.json`): 56 avisos revisados, los 46 de confianza baja y 10 de alta.
  - Corrigió 3 campos de 336, todos en avisos de confianza baja. Fueron una elegibilidad que el texto restringía a Chile y dos `ai_component` en `true` sin base en el aviso.
  - Una corrección más no se aplicó: marcar `ai_component` cuando el aviso pide usar herramientas de IA generativa. El 27/11 Franco decidió registrarlo en un campo aparte, `ai_tools_required`, que `claude-opus-5-5` etiquetó en los 100 avisos: 46 lo piden (37 en el puesto, 9 solo en el texto institucional), y entre los 38 de desarrollo lo piden 17.
  - Pidió distinguir los híbridos en Argentina de los de otros países. De ahí salen los campos de oficina, que completó `claude-opus-5-5` para los 32 avisos no remotos.
- **Referencia:** `labels/eval-set.v1.reference.jsonl`, generada con `node scripts/eval-merge-labels.mjs` a partir de la primera pasada, las oficinas y la revisión. Es la que usa `eval-score.mjs` por defecto.
- **Set de validación v2** (`eval-set.v2.json`, 27/11/2026): 50 avisos fuera del v1, con semilla `holdout-v2`. `claude-opus-5-5` etiquetó solo los campos de ubicación (`modality`, `remote_eligibility`, `office_countries`, `office_cities`) para medir las reglas de elegibilidad. Revisión de Franco pendiente.
- **Contenido del v2** (`labels/eval-set.v2.content.claude-opus-5-5.json`, 28/11/2026): seniority, años, IA, herramientas de IA y desarrollo. Franco revisó los 50 el 29/11 y corrigió 3 de `is_dev_role`. Su criterio: un puesto técnico que pide trabajo práctico de ingeniería (APIs, CI/CD, migraciones, bases de datos) cuenta como desarrollo aunque no sea de producto. En el v1 hay casos parecidos marcados como `false` (servicios profesionales de GitLab); falta decidir si se alinean.
- **Set de validación final v3** (`eval-set.v3.json`, 9/12/2026): 50 avisos que **llegaron al modelo** en el pipeline v3.1 y no están en v1 ni v2, elegidos con semilla `holdout-v3`. Por fuente: 19 de Get on Board, 11 de Ashby, 9 de We Work Remotely, 7 de Greenhouse y 4 de Lever. `claude-opus-5-5` etiquetó ubicación (`labels/eval-set.v3.claude-opus-5-5.jsonl`) y contenido (`labels/eval-set.v3.content.claude-opus-5-5.json`) sin mirar salidas de modelos. Se congela: nadie mira las salidas de los modelos sobre el v3 hasta la medición final de E5.
  - Criterios aplicados, iguales a los del v1 y el v2: grados como "II" o "L5" no son un nivel declarado; el nivel de Get on Board vale como dato del aviso; los preventas técnicos (solutions engineer o architect) no son desarrollo, y posicionar una plataforma de datos e IA no es `ai_component`.
  - 25 avisos tienen confianza baja en ubicación o contenido.
- **Revisión de Franco del v3, 21/12/2026** (`labels/eval-set.v3.review-franco.json` y `labels/eval-set.v3.review-franco-content.json`): 35 avisos, los 25 de confianza baja y 10 de alta, en el Google Sheet "ai-job-radar — revisión de etiquetas v3 (validación final)".
  - 17 ya no estaban en línea y se revisaron contra la copia guardada el 9/12 (`data/eval/v3-review-17.html`, fuera de git).
  - Propuso 2 correcciones, que no se aplicaron: pasar a híbrido dos avisos de BC Tecnología por un párrafo sobre modalidad híbrida en Las Condes. El mismo párrafo está en los 9 avisos de esa consultora del set, y en los 9 el campo de Get on Board dice `fully_remote`. Franco decidió dejar los 9 remotos; de ahí sale la regla del texto institucional para la modalidad.
  - Referencia: `labels/eval-set.v3.reference.jsonl`. **Congelado el 21/12/2026.**
