# Etapa 3 — Extracción y puntaje

Plan → desarrollo → pruebas → cierre con evidencia.

## Objetivo

Extraer los campos de cada aviso con el modelo (prompt v2, esquema validado, reintento si el JSON no es válido) y calcular el puntaje con reglas en código.

**Criterio de cierre (de la especificación):** 20 avisos procesados, con JSON válido y puntajes que coinciden con la rúbrica.

## Paso 1 — Medición de rendimiento (antes de diseñar)

Antes de decidir filtros previos y recortes, medir cuánto tarda realmente `qwen3:4b` con avisos reales.

- **Muestra:** 100 avisos de la base, repartidos entre las 6 fuentes de ese momento (Remotive incluida), con semilla fija para poder repetirla. Los ids van en `evals/benchmark-sample.json`; el texto de los avisos no se commitea.
- **Por aviso:** tiempo total, tokens de entrada y de salida (los informa Ollama), si el JSON fue válido según el esquema, y si la entrada superó el contexto.
- **Variantes:**
  - descripción completa con `num_ctx` 8192;
  - descripción recortada a 4.000 caracteres, solo para los avisos más largos que eso, para medir el ahorro de tiempo.
- **Contexto:** Ollama usa 4.096 tokens por defecto y corta en silencio lo que sobra. La medición registra cuántos avisos lo superarían.
- **Resultados:**
  - el detalle con las extracciones va en `data/benchmark/`, que Git ignora;
  - el resumen, sin texto de avisos, va en `evals/runs/`.

El tiempo por aviso, junto con la cantidad de avisos nuevos por día (se mide comparando corridas de días distintos), define si hace falta un filtro previo y qué tan agresivo debe ser el recorte.

### Resultado (25/11/2026) — [resumen completo](../evals/runs/2026-11-25-benchmark-qwen3-4b.md)

- `qwen3:4b`: **9,4 s por aviso** de media (p90 12,8 s), **100/100 JSON válidos**, ~1.760 tokens de entrada y ~220 de salida.
- El acumulado de 1.324 avisos lleva **~3,5 h una sola vez**, una corrida de noche alcanza.
- **La mitad del tiempo es generación:** lee el prompt a ~416 tokens/s y genera a ~48 tokens/s. Cada token de salida cuesta ~9 veces más que uno de entrada.
- **El recorte casi no ahorra:** ~1,2 s por aviso largo. La primera medición daba 6,4 s, pero estaba inflada porque Ollama reutilizaba el prompt ya procesado. Script corregido.
- **Contexto:** con 8.192 tokens no se corta ningún aviso de la base. El más largo ronda los 4.600 tokens, y 18 superarían el contexto por defecto de 4.096.
- **Calidad (a medir en E5):**
  - 12 de 100 extracciones tienen modalidad y elegibilidad contradictorias;
  - `seniority: unknown` aparece en 39 de 100.

### Decisiones que salen de la medición (propuestas)

1. **`num_ctx` 8192 fijo y sin recorte por ahora:** ahorra poco y puede perder información (los cambios de campos con y sin recorte los juzga E5).
2. **Achicar la salida, que es lo que más pesa:**
   - un `summary_es` corto, o generarlo solo para los avisos "para postular";
   - un tope de ítems en `stack`.
3. **Reglas de consistencia en código** después de la extracción: si la modalidad es híbrida o presencial, la elegibilidad es `not_remote`; si la modalidad es remota y la elegibilidad dice `not_remote`, el campo queda marcado como dudoso. Además, el prompt v2 explica la relación entre los dos campos.
4. **El filtro previo** deja de ser necesario por tiempo, pero sigue sirviendo para no gastar en avisos que no son de desarrollo.

## Paso 1b — Registro original y set etiquetado (25/11/2026)

- **Migración 002 y Remotive afuera** ([ADR 0006](decisions/0006-registro-original-y-sin-remotive.md)):
  - cada aviso guarda el registro de la fuente en `raw_payload` y un `content_hash` que detecta ediciones;
  - Remotive se quitó del orquestador y de la base.
- **Verificación:**
  - primera corrida: 12 fuentes sin error, 5 avisos nuevos y 5 editados; la base queda con 1.314;
  - segunda corrida: 0 nuevos y **0 editados**, así que el hash no da falsos cambios;
  - 1.304 avisos tienen `raw_payload`. Los otros 10 ya no aparecen en la fuente y conservan los datos de la corrida anterior.
- **Set de evaluación v1** (`evals/eval-set.v1.json`):
  - 100 avisos, 20 por familia de fuente, con el mismo orden por hash del benchmark;
  - 84 coinciden con la muestra del benchmark.
- **Etiquetas:** primera pasada de `claude-opus-5-5`, hecha leyendo el aviso y los campos estructurados, sin usar el prompt ni las salidas del modelo.
  - Las reglas están en `evals/guia-etiquetado.md` y las etiquetas en `evals/labels/`.
  - 46 de las 100 tienen confianza baja. **Pendiente:** la revisión de Franco.
- **Primera medición contra las etiquetas** ([resumen](../evals/runs/2026-11-25-eval-labels-v1-v2.md)):
  - modalidad 96–98 %;
  - elegibilidad ~40 %, con 34–37 de 84 avisos marcados como abiertos a Argentina sin serlo;
  - seniority ~55 %;
  - años 83–90 %;
  - IA 71 %.
  - **Conclusión:** la elegibilidad tiene que calcularse en código desde los campos estructurados, y medirse contra las mismas etiquetas.
- **Herramientas nuevas:**
  - `scripts/eval-view.mjs` arma la vista de lectura, que va a `data/eval/` (ignorado por Git);
  - `scripts/eval-score.mjs` puntúa cualquier corrida contra las etiquetas;
  - `benchmark.mjs --sample evals/eval-set.v1.json` corre el benchmark sobre el set.

## Paso 1c — Revisión de Franco (26/11/2026)

- Revisó 56 avisos (los 46 de confianza baja y 10 de alta) y corrigió 3 campos de 336, todos en avisos de confianza baja.
- **Campos nuevos** para los avisos híbridos o presenciales: `office_countries`, `office_cities` y `office_in_argentina`. Los pidió para separar un híbrido en Argentina de uno en otro país.
- **Referencia:** `evals/labels/eval-set.v1.reference.jsonl`, que arma `scripts/eval-merge-labels.mjs`.
- **Medición** ([resumen](../evals/runs/2026-11-26-eval-reference-v1-v2.md)): las cifras se mantienen (IA 74 %), y los dos prompts ubican bien la oficina en 27 de 27 híbridos.
- **Decisión del 27/11:** pedir herramientas de IA (Claude, ChatGPT, agentes de código) va en un campo aparte, `ai_tools_required`, con `ai_tools_scope` para distinguir si lo pide el puesto o solo un texto institucional. `ai_component` sigue midiendo si el puesto o el producto construye con IA. Etiquetado en los 100 avisos: 46 lo piden, 17 de ellos de desarrollo. Todavía no se agregó al esquema de extracción; se suma cuando se defina el prompt v3.

## Paso 1d — Elegibilidad por reglas (27/11/2026)

- `lib/eligibility.mjs` y `lib/locations.mjs`, con 8 pruebas que pasan ([ADR 0007](decisions/0007-elegibilidad-por-reglas.md)).
- Contra la referencia ([resumen](../evals/runs/2026-11-27-eligibility-rules.md)):
  - las reglas deciden 96 de 100 avisos;
  - aciertan "abierto a Argentina" en los 96 y la elegibilidad exacta en 94;
  - combinadas con el modelo, los abiertos por error bajan de 34–37 a 0–1 sobre 84.
- Fuera del set deciden el 92 % de 1.204 avisos.
- **Validación con un set nuevo (`evals/eval-set.v2.json`)** ([resumen](../evals/runs/2026-11-27-eligibility-rules-holdout-v2.md)):
  - 50 avisos, otra semilla, ninguno del v1;
  - las reglas deciden 48 y aciertan "abierto a Argentina" en los 48, sin abiertos por error;
  - Franco revisó los 50 y corrigió 2, dos remotos de Get on Board limitados a Perú y Colombia, y a Chile.
- **Get on Board, límites de país y región:** la API trae `location_tenants` y `location_regions` como ids, sin nombre. Su significado sale de la línea "must reside in…" de las páginas públicas, leída en avisos que no están en el v2:
  - países: 1 CL, 2 AR, 3 PE, 5 US, 6 CO, 7 MX, 12 BR, 20 UY, 21 VE, 24 CR, 27 EC, 29 SV, 114 DO;
  - regiones: 6 Sudamérica, 9 Centroamérica.
- **Resultado con esos límites:**
  - v2 revisado: 50 de 50 decididos y "abierto a Argentina" correcto en los 50 ([resumen](../evals/runs/2026-11-27-eligibility-rules-holdout-v2-reviewed.md));
  - v1: 100 de 100, después de corregir 2 etiquetas que la primera pasada no podía ver ([resumen](../evals/runs/2026-11-27-eligibility-rules-v1-gob-limits.md));
  - fuera de los sets se decide el 97,5 %.
- **Qué falta:** solo Greenhouse con una ubicación sin modalidad. El modelo queda para esos y para el resto de los campos.

## Paso 2b — Prompt v3 con citas (28/11/2026)

- Esquema y prompt v3, más `lib/extraction-rules.mjs` con 14 pruebas que pasan ([ADR 0008](decisions/0008-prompt-v3-con-citas.md)).
- **Contra la referencia v1** ([resumen](../evals/runs/2026-11-28-eval-prompt-v3-with-rules.md)):
  - seniority 99 % (antes ~55 %);
  - años 95 %;
  - IA 87 % (antes 74 %);
  - herramientas de IA 95 %;
  - 100/100 JSON válidos y 8,8 s por aviso.
- **Validación en el v2** ([resumen](../evals/runs/2026-11-28-eval-prompt-v3-holdout-v2.md)), con etiquetas de contenido de `claude-opus-5-5` pendientes de revisión:
  - seniority 94 %;
  - años 96 %;
  - herramientas de IA 94 %;
  - **IA 74 %**, contra el 87 % del v1: el filtro de citas no separa bien el texto institucional. Queda como el campo débil; se mejora y se mide en un set nuevo, o con otro modelo en E5.
- Franco revisó las 50 etiquetas de contenido el 29/11 y corrigió 3 de `is_dev_role`. Las cifras quedan confirmadas contra la referencia revisada.

## Paso 5 — Reglas de puntaje (29/11/2026)

- `lib/scoring.mjs` aplica la rúbrica de la skill de búsqueda con los criterios de `config/criteria.local.json`. Ese archivo Git lo ignora; `criteria.example.json` es la plantilla.
  - **Descartes:** híbrido o presencial fuera de Tandil, remoto limitado a otro país, Senior o más, 5 años o más.
  - **Puntaje:** IA 0–3 (construye con IA 3, solo pide herramientas 1), stack 0–3 (principal 1, secundario 0,5, sobre las primeras 6 tecnologías), años 2/1/1, remoto verificado 1, salario 1.
  - 19 pruebas en total en `lib/`.
- **Pipeline contra rúbrica** (`scripts/eval-scoring.mjs`): misma decisión en 99 de 100 avisos del v1 y en 49 de 50 del v2, y mismo puntaje en todos los no descartados ([v1](../evals/runs/2026-11-29-scoring-v1.md), [v2](../evals/runs/2026-11-29-scoring-v2.md)).
- **Puestos que no son de desarrollo:** Franco decidió descartarlos (29/11). `lib/role-rules.mjs` lo decide por el título, de forma conservadora: no descarta ningún puesto de desarrollo de los dos sets, y descarta 382 de los 1.314 de la base. Con eso, pipeline y rúbrica coinciden en el 100 % de los avisos del v1 y del v2. En total hay 20 pruebas en `lib/`.

## Paso 4 — Tabla `extractions` y workflow de extracción (29/11/2026)

- **Migración 003:** la tabla `extractions` y la vista `job_scores`. El workflow "Extract new jobs" lo genera `scripts/build-extract-workflow.mjs` desde `lib/` y el prompt v3 ([ADR 0009](decisions/0009-workflow-de-extraccion.md)).
- **Descarte previo al modelo** por ubicación, puesto y seniority del título: el modelo solo procesa lo que puede servir.
- **Verificación sobre los 150 avisos etiquetados:**
  - misma decisión que la rúbrica aplicada a las etiquetas en 150 de 150, y mismo puntaje en los 11 no descartados ([v1](../evals/runs/2026-11-29-workflow-v1.md), [v2](../evals/runs/2026-11-29-workflow-v2.md));
  - antes de importarlo, el código de los nodos se ejecutó fuera de n8n y dio las mismas 150 decisiones que la pipeline en Node.
- **Acumulado completo:**
  - 1.304 avisos en 4 corridas, unos 11 minutos en total;
  - 1.224 descartados por reglas sin modelo, los motivos más frecuentes:
    - remoto limitado a otro país: 506;
    - puesto que no es de desarrollo: 376;
    - híbrido o presencial fuera de Tandil: 209;
    - Senior o Lead por título: 133;
  - 80 pasaron por el modelo, todos con JSON válido; quedaron 32 para postular, 16 para revisar, 26 por debajo del umbral y 6 descartados por años o por la cita.

## Cierre de E3

**Criterio de la especificación:** 20 avisos procesados, con JSON válido y puntajes que coinciden con la rúbrica.

- **Cumplido:** 80 de 80 extracciones del modelo con JSON válido en el acumulado, y 150 avisos etiquetados con la misma decisión que la rúbrica.
- **Quedan como hallazgos para E4 y E5:**
  1. **La rúbrica de la skill descarta "plataformas de microtareas o entrenamiento de IA", y el código todavía no.** Aparecen como candidatos tareas para laboratorios de IA (Toptal), revisores de código (Careerflow.ai) y pasantías de ingeniería de IA. Falta una regla.
  2. **Componente de IA:** 74 % en el v2. Es el campo débil y se mide de nuevo en E5.
  3. **Disparo:** el workflow se dispara por webhook local o a mano. La programación diaria y la planilla quedan para E4.
  4. **Proveedor configurable** (ADR 0005): por ahora solo Ollama. La comparación con modelos por API queda para E5.

## Pipeline v3.1 — descartes que faltaban (30/11/2026)

- **Entrenamiento de IA y microtareas,** como pide la skill de búsqueda: se detecta por título y descripción (`aiTrainingWork` en `lib/role-rules.mjs`).
  - Marca 14 avisos de la base: tareas para laboratorios de IA (Toptal), revisión de cómo un LLM arregla bugs (Careerflow.ai), raters y anotadores (Welocalize) y data labeling.
  - El único puesto real que menciona RLHF ya estaba descartado por otro motivo.
- **Modalidad desde el título:** si la fuente no alcanza para decidir, un título que dice "Hybrid" o "presencial" lo resuelve. Arregla "React Software Engineer - Barcelona - (Hybrid)", que había llegado a revisar porque la ubicación era solo la ciudad.
- **Pasantías:** se mantienen; Franco decidió no descartarlas.
- **Reprocesamiento de los 1.304 avisos:**
  - 1.233 descartados por reglas;
  - 71 pasaron por el modelo, todos con JSON válido: 27 para postular, 15 para revisar.
  - En los 150 etiquetados, misma decisión que la rúbrica en todos ([v1](../evals/runs/2026-11-30-workflow-v3.1-v1.md), [v2](../evals/runs/2026-11-30-workflow-v3.1-v2.md)).
- **Queda por ver:** "Marketplace Operations & Experimentation Specialist" (Sezzle) llega a revisar. El título no nombra un puesto que la regla reconozca como "no desarrollo".

## Pasos que quedaron del plan original

Todos se hicieron (pasos 2b, 3 a 5), salvo el proveedor configurable, que pasa a E5.

2. Prompt v2: glosario de seniority, defensa contra inyección y el esquema con un `description` por campo, cargado desde los archivos (hallazgos de E0).
3. Proveedor configurable (ADR 0005): Ollama por defecto.
4. Tabla `extractions` y workflow de extracción de los avisos nuevos.
5. Reglas de puntaje en código, con pruebas propias.
