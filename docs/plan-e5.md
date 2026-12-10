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
- **README, videos y repo público:** son E6.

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
- **Falta:** la revisión de Franco de los 25 avisos de confianza baja y 10 de alta. Está en el Google Sheet "ai-job-radar — revisión de etiquetas v3 (validación final)". La pestaña Revisión tiene una columna amarilla de corrección por campo, y la pestaña Cómo revisar explica los criterios. Con la revisión cargada se escribe `evals/labels/eval-set.v3.review-franco.json`, se genera la referencia con `node scripts/eval-merge-labels.mjs --set v3` y se congela el set.

