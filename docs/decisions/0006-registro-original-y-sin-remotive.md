# ADR 0006: Guardar el registro original de cada aviso y quitar Remotive

- **Estado:** Aceptada
- **Fecha:** 2026-11-25

## Contexto

Hasta E2, la tabla `jobs` guardaba una versión normalizada de cada aviso. Los campos estructurados de las fuentes (la región de We Work Remotely, la modalidad y los países de Get on Board, el `workplaceType` de Lever y Ashby) quedaban mezclados en un texto armado por el código (`location_raw`), y se perdían campos como la seniority estructurada de Get on Board. Además, el upsert solo actualizaba `last_seen_at`: si una empresa editaba el aviso, la base conservaba la primera versión.

La comparación de prompts del 25/11 mostró que el modelo falla sobre todo en la elegibilidad, y que varias fuentes ya traen ese dato estructurado. Para calcularlo en código hace falta el registro original.

Remotive devuelve siempre los mismos 15 avisos (1 % del total), ignora el filtro de categoría, recomienda no más de 4 llamadas por día y prohíbe republicar sus avisos. Es la fuente con más restricciones y la que menos aporta.

## Decisión

- **Migración 002:**
  - `raw_payload jsonb`: el registro de la fuente tal como llega. Es el JSON de la API, o las etiquetas del ítem RSS en We Work Remotely.
  - `content_hash`: hash del contenido normalizado, calculado por la función SQL `job_content_hash`. No se calcula sobre `raw_payload`, porque trae campos que cambian solos, como el `updated_at` de Greenhouse.
  - `content_changed_at`: cuándo cambió el contenido por última vez.
  - `ingest_runs.changed`: cuántos avisos editados encontró la corrida.
- El upsert reemplaza el contenido en cada corrida y marca `content_changed_at` solo si cambió el hash.
- Los avisos que ya no aparecen en la fuente conservan el último `raw_payload` que se recibió.
- **Remotive sale del sistema:**
  - se quitó su rama del orquestador;
  - sus workflows (`Source Remotive` y `E1 ingest Remotive`) se sacaron del repo y quedaron sin publicar en n8n;
  - se borraron sus 15 avisos de la base;
  - los registros de sus corridas en `ingest_runs` se conservan, porque solo tienen conteos.

## Consecuencias

- Las reglas de elegibilidad y de seniority pueden leer los campos estructurados de `raw_payload`, sin depender del texto de `location_raw`.
- Se puede volver a normalizar sin llamar de nuevo a las fuentes.
- Si cambia la normalización (por ejemplo, la conversión de HTML a texto), la corrida siguiente marca como editados todos los avisos afectados. Es esperable y queda registrado en `ingest_runs.changed`.
- Cada corrida reescribe todas las filas vistas. Con ~1.300 avisos por día no es un problema; se revisa si el volumen crece mucho.
- El registro original de los 1.304 avisos actuales ocupa unos 6,6 MB.
