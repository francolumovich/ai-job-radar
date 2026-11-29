# ADR 0009: Workflow de extracción generado desde lib/, con descarte previo al modelo

- **Estado:** Aceptada
- **Fecha:** 2026-11-29

## Contexto

Las reglas de elegibilidad, citas, puesto y puntaje viven en `lib/`, con sus pruebas. El workflow de n8n tiene que aplicar exactamente esas reglas, pero el nodo Code de n8n no puede importar módulos locales. Además, de cada 100 avisos solo unos pocos pueden servirle a Franco, y cada llamada al modelo cuesta ~9 s.

## Decisión

- **Tabla `extractions` (migración 003):** una fila por procesamiento de un aviso. Guarda la salida del modelo, la elegibilidad, los campos finales, la decisión, el puntaje con su desglose, y además modelo, versión, tokens y tiempo.
  - Un aviso se vuelve a procesar solo si cambia su `content_hash`, la versión del pipeline o el modelo.
  - Una fila en error se reemplaza en la corrida siguiente.
  - La vista `job_scores` da el último resultado de cada aviso.
- **Descarte previo al modelo** (`prescreen` en `lib/scoring.mjs`): primero se aplican ubicación, puesto que no es de desarrollo y seniority del título o del campo estructurado. Esos avisos se guardan con `model = 'rules'` y no llaman al modelo.
- **Workflow "Extract new jobs"** (`workflows/extract-new-jobs.json`): lo genera `scripts/build-extract-workflow.mjs`, que copia el código de `lib/` y el prompt v3 en los nodos Code. `lib/workflow-sync.test.mjs` falla si el JSON no coincide con lo que genera el script. El workflow no se edita en n8n: se cambia `lib/` o el prompt, se regenera y se importa.
- **Disparo:** webhook local `POST /webhook/extract-new` con `{limit, keys}`, o ejecución manual. La programación diaria queda para E4.
- **Llamadas a Ollama:**
  - n8n manda en paralelo los pedidos de todos los ítems y Ollama los encola; el timeout de 30 minutos cubre la cola de una corrida;
  - si una llamada falla, se reintenta una vez;
  - si el JSON no es válido, queda en error y se reprocesa en la corrida siguiente.

## Consecuencias

- **Sobre los 150 avisos etiquetados:**
  - el workflow tomó la misma decisión que la rúbrica aplicada a las etiquetas en los 150, con el mismo puntaje en todos los no descartados;
  - solo 12 pasaron por el modelo, y los 12 dieron JSON válido;
  - la corrida tardó 114 s.
- Exportar este workflow desde la interfaz de n8n pisaría el archivo generado, y la prueba de sincronización lo marcaría. Para este workflow, la fuente de verdad es el script.
- `duration_ms` es el tiempo que informa Ollama y crece con los pedidos en paralelo. El rendimiento real se mide con el tiempo total de la corrida.
