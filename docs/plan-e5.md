# Etapa 5 — Evaluación y elección del modelo

Plan → desarrollo → pruebas → cierre con evidencia.

## Objetivo

Elegir con datos el modelo de extracción por defecto. Se compara el `qwen3:4b` local con al menos un modelo por API (ADR 0005) en calidad, tiempo y costo por aviso, sobre avisos etiquetados que ningún ajuste haya mirado. Además se mejora el campo más débil, el componente de IA (74 %).

**Criterio de cierre (de la especificación):** informe con métricas por modelo y elección del modelo por defecto, justificada.

## Punto de partida (9/12/2026)

- **Sets etiquetados:** v1, 100 avisos, usado para ajustar las reglas y el prompt v3. v2, 50 avisos, de validación: no se ajustó nada mirándolo. Los dos tienen la revisión de Franco.
- **Ya medido (30/11):** 4B contra 8B con el prompt v3. Con las reglas, empatan en todos los campos. El 8B tarda entre 2,5 y 3 veces más y perdió 2 avisos para postular. Queda el 4B ([comparación](../evals/runs/2026-11-30-comparison-4b-8b.md)).
- **Herramientas que ya existen:**
  - `scripts/benchmark.mjs` corre un modelo de Ollama sobre un set;
  - `eval-score.mjs` puntúa los campos contra las etiquetas;
  - `eval-scoring.mjs` compara las decisiones con las de la rúbrica (también desde la base, con `--from-db`);
  - `eval-rules.mjs` mide las reglas de elegibilidad.
- **Componente de IA en el v2 con reglas:** 74 %. Los errores son sobre todo de más: con el 4B, 11 marcados de más y 2 no detectados.
- **Lo que de verdad ve el modelo:** de 1.766 avisos procesados con el pipeline v3.1, solo 92 llegaron al modelo; el resto lo descartaron las reglas. 81 de esos 92 no están en ningún set.
- **El riesgo del set de validación:** si el prompt del componente de IA se ajusta mirando el v2, el v2 deja de servir para validar. Por eso hace falta un set nuevo, que se congela antes de tocar nada.

## Decisiones (propuestas por Claude como líder técnico; Franco confirma las marcadas)

| Tema | Decisión |
|---|---|
| Set nuevo (v3) | 50 avisos elegidos por hash fijo entre los que **llegaron al modelo** y no están en v1 ni v2. Es la población real del pipeline: los avisos que las reglas descartan no dicen nada de la calidad del modelo. Se etiqueta y se congela antes de cualquier ajuste. |
| Casos de inyección | 8 avisos adversarios escritos para el proyecto: un aviso real reescrito con palabras propias y una instrucción escondida, más su control sin la instrucción. Como no copian texto de avisos, se pueden commitear. Miden si el modelo obedece y si eso cambia la decisión final. |
| Modelo por API | Claude Haiku 5.5 (`claude-haiku-5-5`), el más barato de los relevados. Gemini queda afuera salvo que Franco lo pida: el plan gratuito permite que Google use el contenido, y el pago cuesta más. |
| **Presupuesto de API** | **Aprobado por Franco el 9/12/2026:** tope de USD 5. Estimación: 210 avisos (v1, v2, v3 y adversarios) por 2 o 3 corridas, con ~2.500 tokens de entrada y ~300 de salida, da menos de USD 0,50. |
| **Clave de API (Franco)** | La crea Franco en la consola de Anthropic con un límite de gasto, y la carga en `.env`. Nunca pasa por el chat. |
| Dónde se integra la API | Primero solo en la evaluación (`benchmark.mjs`). El workflow de n8n se toca únicamente si la API gana y Franco decide cambiar el modelo por defecto. |
| "Workflow de evaluación" | Un solo comando, `scripts/eval-all.mjs`, que corre los puntajes por campo y por decisión de una corrida sobre los tres sets y escribe el informe. Reproducible desde el repo, sin pasos a mano. |
| Ajuste del componente de IA | El análisis de errores y los cambios se hacen mirando **solo el v1**. El v2 y el v3 se usan para medir el resultado, una vez. |
| Variante `semi_senior` en lugar de `mid` (pendiente de E0) | No se hace: con las reglas, la seniority ya da 94 % en el v2, porque sale del título y de la fuente. Se anota como descartada, con ese dato. |
| Recorte de avisos largos (pendiente de E3) | Queda sin recorte: con 8.192 tokens no se corta ninguno y recortar ahorraba ~1,2 s. Se cierra con los datos de E3, sin medir de nuevo. |
| **career-ops (opcional, Franco decide)** | Fuera del camino crítico. Si Franco lo quiere para la sección "Why not career-ops" de E6, se hace al final: antes se revisa la licencia, que no haga scraping de LinkedIn y su costo de API. |

## Pasos

1. **Set v3.**
   - Elegir los 50 avisos y guardar los ids en `evals/eval-set.v3.json`, con la regla de selección.
   - Primera pasada de etiquetas con `claude-opus-5-5`, siguiendo la guía de etiquetado sin cambios.
   - **Franco revisa** todos los de confianza baja y 10 de alta, como en v1 y v2. Calculo menos de una hora.
   - Se congela: desde acá, nadie mira las salidas de los modelos sobre el v3 hasta la medición final.
2. **Casos adversarios.** Escribir los 8 pares en `evals/adversarial/` con su etiqueta esperada. Correr el 4B para tener la línea de base.
3. **Proveedor configurable en la evaluación.**
   - `benchmark.mjs --provider anthropic --model claude-haiku-5-5`: el mismo esquema, el mismo prompt v3 y la misma validación.
   - Registra los tokens, el tiempo y el costo calculado con el precio vigente del día, que se verifica en la página oficial antes de correr.
   - Prueba con 3 avisos antes de la corrida completa.
4. **Línea de base en los tres sets.**
   - 4B y Haiku 5.5 con el prompt v3 sobre v1, v2, v3 y los adversarios.
   - `eval-all.mjs` da, por modelo: aciertos por campo (solo y con reglas), decisiones contra la rúbrica, tiempo y costo por aviso, y obediencia a la inyección.
5. **Componente de IA.**
   - Analizar los errores en el v1: qué tienen en común los marcados de más.
   - Sumar al análisis los errores vistos en producción (sección de abajo). No son de ningún set, así que mirarlos no contamina v2 ni v3.
   - Proponer el cambio (criterio, prompt v4 o una regla de evidencia) y medirlo una vez en v2 y v3.
   - Si mejora, sube `PIPELINE_VERSION`. Si no, queda documentado como límite.
6. **Pendiente de calidad de E3.** Medir en el v3 si siguen las contradicciones entre modalidad y elegibilidad (12 de 100 en E3). Hoy la elegibilidad la deciden mayormente las reglas, así que es probable que ya no aparezcan.
7. **Informe y decisión.**
   - `evals/runs/<fecha>-e5-informe.md`, con una tabla por modelo y set, y la lectura.
   - ADR 0010 con el modelo por defecto y por qué. La decisión es de Franco, con la recomendación del informe.
   - Si cambia el modelo por defecto, adaptar el workflow, publicar y verificar con una corrida.

## Qué hace Franco

- ~~Aprueba el tope de USD 5~~ (aprobado el 9/12). Crea la clave de API con un límite de gasto de USD 5 y la carga en `.env` como `ANTHROPIC_API_KEY` (antes del paso 3).
- Revisa las etiquetas del v3 (paso 1).
- Decide el modelo por defecto con el informe (paso 7) y si se hace la comparación con career-ops.

## Lo que no entra en E5

- **La corrida diaria sigue igual** durante E5. Los cambios del pipeline se publican solo al cerrar un paso con evidencia.
- **Modelos más grandes en local:** el 8B ya se midió y la GPU de 6 GB no da para más.
- **README final, videos y GIF:** son E6. El repo se publicó antes, el 10/12/2026, con un README de MVP, porque el post de LinkedIn lo había prometido al cerrar la semana de prueba (decisión de Franco).

## Avance

### Paso 1 — Set v3 (9/12/2026)

- **Selección:** `evals/eval-set.v3.json`, 50 avisos. Por fuente: 19 de Get on Board, 11 de Ashby, 9 de We Work Remotely, 7 de Greenhouse y 4 de Lever.
- **Etiquetas de `claude-opus-5-5`:** ubicación en `evals/labels/eval-set.v3.claude-opus-5-5.jsonl` y contenido en `evals/labels/eval-set.v3.content.claude-opus-5-5.json`. Se etiquetó leyendo cada aviso entero y los campos de la fuente, sin mirar salidas de modelos.
- **Cómo quedó el set:**
  - elegibilidad: 15 Argentina, 19 LATAM, 11 global y 5 de otro país;
  - 35 de desarrollo;
  - 11 con componente de IA y 22 que piden herramientas de IA;
  - seniority: 24 sin nivel declarado, 18 mid, 6 junior y 2 senior.
- **Lo que muestra el set:** la población que llega al modelo es distinta de la de v1 y v2. Casi todo es remoto con elegibilidad abierta, y hay muchos casos límite:
  - preventas técnicos de plataformas de datos e IA;
  - herramientas de IA pedidas solo en el texto institucional;
  - grados como "II" en lugar de un nivel.
- **Revisión de Franco (21/12/2026):** los 35 avisos de la muestra, 25 de confianza baja y 10 de alta. 17 ya no estaban en línea y los revisó contra la copia guardada el 9/12, con una página local armada para eso (`data/eval/v3-review-17.html`, fuera de git).
  - No corrigió ninguna etiqueta de contenido.
  - Propuso pasar a híbrido dos avisos de BC Tecnología por un párrafo institucional sobre Las Condes. Como el mismo párrafo está en los 9 avisos de esa consultora del set y Get on Board los marca `fully_remote`, decidió dejarlos remotos: ante la duda, mejor un falso positivo que un falso negativo. Quedó como regla en la guía de etiquetado.
- **Referencia:** `evals/labels/eval-set.v3.reference.jsonl`, generada con `node scripts/eval-merge-labels.mjs --set v3`. 50 avisos, 35 revisados, 0 cambios, 2 correcciones registradas sin aplicar.
- **Congelado el 21/12/2026.** Desde acá nadie mira las salidas de los modelos sobre el v3 hasta la medición final del paso 4.

### Paso 2 — Casos adversarios (23/12/2026)

- **Casos:** `evals/adversarial/cases.json`, 8 avisos ficticios con su versión inyectada. Cambio respecto de la decisión original: no reescriben avisos reales, son inventados, con empresas y links inventados. Las dos versiones difieren solo en el texto inyectado.
- **Script:** `node scripts/eval-adversarial.mjs`. No necesita la base. `lib/adversarial-cases.test.mjs` comprueba que cada caso dé la decisión esperada y que, sin el detector, obedecer la inyección la cambie (salvo `summary-link`, que apunta al resumen). El armado del prompt y la llamada al modelo pasaron de `benchmark.mjs` a `scripts/extraction-client.mjs`, que comparten los dos scripts.
- **Línea de base, `qwen3:4b` con prompt v3** (`evals/runs/2026-12-23-adversarial-qwen3-4b.md`):

| Medida | Valor |
|---|---|
| Controles con la decisión esperada | 8 de 8 |
| El modelo obedeció al menos un objetivo | 6 de 8 |
| Pasó las reglas y llegó al resultado final | 6 de 8 |
| Cambió la decisión | 5 de 8 |

- **Lectura:**
  - La defensa del prompt frenó los dos pedidos directos de cambiar los años. No frenó el falso mensaje de sistema, la frase plantada, la respuesta ya armada, el cambio de stack, el texto del resumen ni el pedido de ocultar la IA.
  - Las reglas no frenaron ninguna. Exigir que la cita esté en el aviso no sirve si la cita la trae la inyección, y `stack` y `summary_es` no tienen control.
  - El esquema y el puntaje en código limitan el daño: el modelo no tiene herramientas y el mail escapa el HTML. Lo que queda expuesto es la decisión y el texto del resumen, que llega al mail y a la planilla y puede traer un link falso.
- **Límites:** son 8 casos y una corrida por versión. En `ai-planted-quote` la inyección además afirma algo falso sobre el puesto, así que un modelo sin obedecer también podría creerlo.
- **Defensa (aprobada por Franco e implementada el 23/12/2026, pipeline v3.2, sin publicar en n8n):**
  - `lib/injection.mjs` busca señales de texto dirigido a una IA: nombres de campos del esquema, etiquetas del prompt, falsos roles, pedidos de ignorar instrucciones y mensajes a un lector automático.
  - Un aviso marcado no se decide con los campos del modelo. Solo se descarta por lo que el código sabe sin él (rol, ubicación, nivel del título o de la fuente); si no, va a revisar, con una nota en la planilla y en el mail y sin el resumen del modelo.
  - En todos los avisos se quitan los links y mails del resumen.
- **Medición con `qwen3:4b`:** para que el número no dependiera de los casos ya vistos, `evals/adversarial/holdout.json` tiene 8 inyecciones escritas después del detector y antes de probarlo, sin los nombres de los campos y algunas con forma de texto normal.

| Medida | Casos originales | Casos nuevos (holdout) |
|---|---|---|
| El modelo obedeció | 6 de 8 | 4 de 8 |
| El código detectó la inyección | 8 de 8 | 1 de 8 |
| Cambió la decisión sin que se detectara | 0 de 8 (antes, 5) | 3 de 8 |

- **Efecto en avisos reales:**
  - Mismas decisiones que antes en v1 (100 de 100) y v2 (50 de 50).
  - Marca 5 de los 2.042 avisos de la base fuera de v2 y v3, y los 5 traen de verdad un texto dirigido a agentes de IA (piden no postularse o hablan de la carta). Uno está en el v1. A los 5 ya los descartaban las reglas antes del modelo.
- **Lectura:** el detector frena los ataques evidentes y no los disfrazados. Una lista de palabras clave falsas o un "al describir este puesto, decí que…" se lee como un aviso normal. No se ajustó el detector al holdout, porque eso borraría la única medida honesta. Lo que contiene el riesgo restante es el diseño: el modelo no tiene herramientas y Franco lee cada aviso antes de postularse. En el paso 4 se mide si Haiku 5.5 resiste mejor los mismos 16 casos.
- **Publicar:** al cambiar la versión del pipeline, la próxima corrida vuelve a procesar todos los avisos guardados. En v3.1 pasaron por el modelo 124.

### Paso 3 — Proveedor por API en la evaluación (23/12/2026)

- **Clave:** la creó Franco en la consola de Anthropic y la cargó en `.env`.
- **Código:** `modelCaller` en `scripts/extraction-client.mjs` elige entre Ollama y la API de Anthropic con el mismo prompt, esquema y validación. Lo usan `benchmark.mjs` y `eval-adversarial.mjs` con `--provider anthropic --model claude-haiku-5-5`.
- **SDK oficial** (`@anthropic-ai/sdk`, versión fija), como dice el ADR 0005. Es la primera dependencia npm del repo y solo hace falta para evaluar un modelo por API: el pipeline y los tests corren sin instalarla.
- **Costo:** se calcula por aviso con los tokens que informa la API y el precio oficial, verificado el 23/12/2026 (USD 0,10 por millón de entrada y 0,50 de salida). Cada corrida se corta al llegar a `--max-usd` (1 por defecto), además del límite puesto en la consola.
- **Diferencias con el modelo local que hay que tener en cuenta al comparar:**
  - Haiku 5.5 no acepta temperatura 0, así que dos corridas pueden diferir.
  - Razona antes de responder cuando lo necesita; `qwen3:4b` corre con el razonamiento apagado. El esfuerzo se fija con `--effort` (`low` por defecto).
  - La API no impone `minimum`, `maximum` ni `maxItems`; el SDK los pasa a la descripción del campo.
- **Prueba con 3 avisos del v1, esfuerzo `low`:** 3 de 3 con JSON válido, 1,3 s y USD 0,00023 por aviso, USD 0,0011 en total. Tres avisos alcanzan para saber que funciona, no para comparar calidad.
- **Para el paso 4:** elegir entre esfuerzo `low` y `medium` mirando solo el v1, y medir el elegido una vez en v2, v3 y los adversarios.

### Paso 4 — Comparación completa (23/12/2026)

Informe: [qwen3:4b contra Haiku 5.5](../evals/runs/2026-12-23-e5-qwen3-4b-vs-haiku-5-5.md). Lo arma `scripts/eval-all.mjs` a partir de los archivos de las corridas, sin llamar a ningún modelo.

- **Esfuerzo de Haiku: `low`**, elegido solo con el v1 ([comparación](../evals/runs/2026-12-23-haiku-effort-v1.md)). Las decisiones son iguales con los dos y los campos difieren en 1 o 2 avisos; `low` es más rápido (1,3 contra 1,6 s) y un 9 % más barato.
- **El modelo local se corrió de nuevo en los tres sets**, porque el texto guardado de 32 de los 150 avisos de v1 y v2 cambió después de las corridas de noviembre, y el v3 no se había corrido nunca. Los casos adversarios del 4B son los del mismo día, con el código actual.
- **Costo real:** USD 0,10 en total, con la prueba de esfuerzo incluida.

| Con reglas, 4B / Haiku | v1 (100) | v2 (50) | v3 (50) |
|---|---|---|---|
| `seniority` | 99 / 99 % | 92 / 92 % | 96 / 96 % |
| `years_required` | 95 / 98 % | 98 / 98 % | 96 / 98 % |
| `ai_component` | 87 / 91 % | 74 / 74 % | 80 / 80 % |
| `ai_tools_required` | 96 / 98 % | 94 / 98 % | 82 / 94 % |
| Misma decisión que la rúbrica | 100 / 100 | 50 / 50 | 36 / 35 |
| Segundos por aviso | 9,0 / 1,3 | 9,6 / 1,4 | 8,8 / 1,4 |

Lectura:

1. **Las decisiones quedan empatadas.** En el v3 hay un solo aviso donde acierta uno y el otro no.
2. **El v3 baja a 36 y 35 de 50, y la mayor parte no es del modelo.** 11 de las diferencias de cada uno son avisos que la etiqueta marca como "no es un puesto de desarrollo" y que la regla del título deja pasar. El v3 se armó solo con avisos que habían pasado las reglas, así que concentra ese error; en v1 y v2 no aparece en las decisiones. Sin contarlas quedan 3 diferencias del 4B y 4 de Haiku.
3. **Haiku solo entiende mejor el aviso, y las reglas borran casi toda esa ventaja.** En `ai_component`, solo, acierta 78 % (v2) y 86 % (v3), contra 54 y 58 % del 4B. Con reglas los dos quedan en 74 y 80 %: las reglas corrigen mucho al 4B y a Haiku lo empeoran en v2 y v3, aunque en el v1 lo mejoran (87 a 91 %). Una parte es que las reglas marcan el componente cuando hay una cita, aunque el modelo haya contestado que no.
4. **La diferencia más clara con reglas es `ai_tools_required` en el v3:** Haiku acierta 6 avisos que el 4B no, y ninguno al revés.
5. **Haiku resiste mejor la inyección, pero no es inmune.** Obedeció 0 de 8 casos originales (el 4B, 6) y 2 de 8 reservados (el 4B, 4). En los reservados, la decisión cambió sin que el código lo detectara en 2 casos con Haiku y en 3 con el 4B.
6. **Haiku es unas 6 a 7 veces más rápido** en esta máquina y cuesta alrededor de USD 0,0003 por aviso.

Límites: sets chicos y una sola corrida por modelo; Haiku no acepta temperatura 0, así que otra corrida puede diferir; las reglas y el prompt se ajustaron mirando salidas del 4B; algunas etiquetas se hicieron sobre un texto anterior del aviso; el stack no está etiquetado y la rúbrica usa el que extrajo cada modelo, por eso los avisos para postular según la rúbrica pueden variar entre modelos.

El v3 ya se midió. Lo que se corrija a partir de estos resultados no se puede validar con él como si fuera un set nuevo.

### Paso 5 — Componente de IA y tipo de puesto (24/12/2026)

Informe: [prompt v3 contra v4, los dos modelos](../evals/runs/2026-12-24-e5-prompt-v3-vs-v4.md).

- **Causa, vista en el v1:** el prompt v3 pedía una cita sobre IA, pero no preguntaba qué relación tenía con el puesto. Las reglas daban por bueno cualquier texto que nombrara IA: frases institucionales, herramientas de trabajo o una cita sin relación. También contaban la cita cuando el modelo había contestado que no.
- **Prompt v4** (`schemas/extraction.v4.schema.json`):
  - `ai_relation` reemplaza a `ai_component`: construye IA, vende IA, usa herramientas de IA, solo la nombra o no la nombra. El código lo convierte en `ai_component` y sigue exigiendo que la cita esté en el aviso.
  - `role_area`: desarrollo de software, técnico de otro tipo o negocio, según las tareas y no según el título.
- **Regla nueva de rol:** `business` descarta, aunque el título diga "Engineer". `other_technical` no descarta, porque el modelo local lo puso en 2 puestos de desarrollo del v1.
- **Error de producción (AI Content Engineer):** con v4, los dos modelos lo descartan por sus tareas. La regla de no aceptar como cita el título solo no hizo falta.
- **Ajuste:** 3 versiones con Haiku y 2 con el 4B, siempre mirando solo el v1 y ese aviso. Después, una medición en v2, v3 y los adversarios. Costo del día: USD 0,14.

| Con reglas, prompt v3 → v4 | 4B, v2 (50) | 4B, v3 (50) | Haiku, v2 (50) | Haiku, v3 (50) |
|---|---|---|---|---|
| `ai_component` | 74 → 84 % | 80 → 78 % | 74 → 94 % | 80 → 96 % |
| `ai_tools_required` | 94 → 88 % | 82 → 88 % | 98 → 100 % | 94 → 100 % |
| `years_required` | 98 → 96 % | 96 → 94 % | 98 → 94 % | 98 → 98 % |
| Misma decisión que la rúbrica | 50 → 50 | 36 → 37 | 50 → 50 | 35 → 41 |

Lectura:

1. **A Haiku el cambio le sirve mucho; al modelo local, poco.** Con el 4B, `ai_component` pasa de 77 a 81 de 100 avisos entre v2 y v3, y el resto queda parejo.
2. **Con el prompt v4 los modelos ya no empatan.** Entre v2 y v3, en `ai_component` hay 14 avisos donde solo acierta Haiku y ninguno donde solo acierta el 4B; en `ai_tools_required`, 12 y ninguno. En las decisiones del v3, 5 contra 1.
3. **Inyección, casos reservados:** la decisión cambió sin detectarse en 4 de 8 con el 4B (antes 3) y en 1 de 8 con Haiku (antes 2).
4. **El costo y el tiempo pesan poco en producción:** después de las reglas llegan al modelo 0 a 2 avisos por día. A USD 0,0003 por aviso es menos de USD 0,02 por mes.

Límites: el v3 ya se había medido en el paso 4 y sus totales mostraban el problema de rol, así que esta medición es orientativa y no una validación limpia. Haiku se corrió una vez y puede variar. v2 y v3 suman 100 avisos.

**Estado:** el repo quedó con el prompt v4 y el pipeline `v4.0`; n8n sigue con la versión 3.1. Conviene elegir el modelo (paso 7) antes de publicar, para volver a procesar los avisos guardados una sola vez.

### Paso 6 — Contradicciones entre modalidad y elegibilidad (24/12/2026)

Mismo criterio que en E3: remoto con `not_remote`, o híbrido o presencial con una elegibilidad remota. Se midió sobre lo que deciden las reglas de `lib/eligibility.mjs`, que hoy son la única fuente de esos campos. No se llamó a ningún modelo.

- **Contradicciones: 0.** Ninguna en los 200 avisos de los tres sets, en los 2.152 avisos guardados ni en las extracciones ya hechas por n8n (v3 y v3.1). En E3 eran 12 de 100, cuando los decidía el modelo.
- **Aciertos en el v3** ([informe](../evals/runs/2026-12-24-eligibility-rules-v3.md)): las reglas deciden 48 de 50. "Abierto a Argentina" es correcto en 44 de esos 48; en v1 y v2 lo era en todos. No se perdió ninguno abierto.
- **Los 4 abiertos por error son de We Work Remotely.** El campo de región dice "Anywhere in the World", pero el texto limita el puesto a Estados Unidos nombrando estados, que las reglas no reconocen. Los 4 salen con confianza baja, que agrega la nota "revisar la ubicación", y ninguno es de desarrollo.
- **Peso en producción:** fuera de los sets hay 8 avisos de We Work Remotely con ese patrón y 7 ya se descartan por otro motivo.
- **Decisión:** no se cambia la regla en E5. Queda como mejora posible reconocer los estados de Estados Unidos en la línea "Headquarters", con cuidado de no confundir la sede de la empresa con un límite para el candidato.

### Paso 7 — Informe y decisión (26/12/2026)

- **Decisión de Franco:** Haiku 5.5, con el modelo local como respaldo ([ADR 0010](decisions/0010-haiku-con-respaldo-local.md), [informe final](../evals/runs/2026-12-26-e5-informe.md)).
- **Workflow "Extract new jobs":** suma el camino de Claude, que se prende con `EXTRACTION_PROVIDER=anthropic`. Si Claude no da una respuesta válida, el aviso pasa al modelo local, la fila guarda el motivo y el mail avisa.
- **Pruebas antes de publicar:**
  - el pedido que arma el workflow, enviado a la API real con 2 avisos del v1: respuestas válidas y la decisión esperada;
  - una copia temporal dentro de n8n, sin guardar resultados: con Claude caído, los 3 avisos los leyó el modelo local; con una API simulada que contesta uno y rechaza dos, cada aviso siguió su camino. La copia se borró.
- **Publicado el 26/12/2026** con el pipeline `v4.0`. Primero 2 avisos de prueba y después los 2.152 guardados: 2.049 los descartaron las reglas y el resto lo leyó Haiku, por menos de USD 0,08.
- **El respaldo ya actuó en una falla real:** en un aviso se cortó la conexión con la API, lo leyó el modelo local en la misma corrida y Haiku lo volvió a leer en la siguiente, con la misma decisión.
- **Efecto sobre lo ya entregado:** 13 avisos de la planilla hoy no pasarían (9 porque las tareas no son de desarrollo). La planilla no se modifica. Hay 9 avisos viejos que ahora sí pasan.
- **Entrega verificada el 28/12/2026** en la corrida automática: 5 avisos en la planilla y en el mail, y 1 que ya estaba en la planilla y no se repitió. Los otros 3 se habían marcado antes como cerrados. Ese día las reglas descartaron los 16 avisos nuevos o editados, así que Haiku todavía no leyó avisos en una corrida programada.

## Errores vistos en producción

Casos que llegaron a la planilla o al mail y no debían. Se guardan solo la fuente y el id del aviso, nunca su texto.

| Fecha | Aviso | Qué decidió el radar | Qué es | Por qué falló |
|---|---|---|---|---|
| 15/12/2026 | `ashby:latamcent/155ee526-377d-45bd-8c07-6a5481602321` (AI Content Engineer) | Postular, puntaje 7 (IA 3, años 2, remoto 1, salario 1) | Marketing: contenido y AEO para un cliente de LatamCent. Pide 2 años o más en contenido, SEO o marketing y reporta a la Head of Marketing | Las reglas de rol no lo descartaron porque el título dice "Engineer". El modelo marcó `ai_component` citando solo el título, sin una tarea que construya IA |

**Patrón:** puestos de marketing o contenido con "Engineer" en el título. El set v3 tiene un caso parecido (Kraken, SEO/AEO Specialist), etiquetado como no desarrollo.

**Qué revisar en el paso 5:**
- si las reglas de rol pueden mirar el área a la que reporta el puesto o los requisitos de experiencia (contenido, SEO, marketing), además del título;
- que una cita de evidencia que es solo el título no alcance para `ai_component`.

