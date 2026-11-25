# ADR 0003: El repo es la fuente de verdad de los workflows

- **Estado:** Aceptada
- **Fecha:** 2026-11-24

## Contexto

n8n guarda los workflows en su propia base de datos. Los workflows se editan a veces en la interfaz (Franco) y a veces como JSON (un agente). Sin un procedimiento, el repo y n8n se desincronizan sin que nadie lo note, y los exports traen campos que cambian en cada guardado y datos del usuario (`shared`).

## Decisión

- `workflows/<nombre>.json` es la versión que vale.
- Después de editar en la interfaz: `./scripts/export-workflows.ps1`, revisar el diff y commitear.
- Después de un cambio en los JSON: `./scripts/import-workflows.ps1` y revisar en la interfaz. Un workflow con el mismo `id` se actualiza.
- Si cambió algún workflow que corre publicado (el orquestador o sus subworkflows): `./scripts/publish-workflows.ps1`, que los publica y reinicia n8n. En n8n 2.x un workflow publicado solo llama subworkflows publicados (ver ADR 0004).
- El export omite los workflows archivados.
- Edita uno a la vez: antes de editar en la interfaz se importa lo último, y antes de que el agente edite se exporta lo de la interfaz.
- El export quita los campos volátiles (`createdAt`, `updatedAt`, `versionId`, `activeVersionId`, `versionCounter`, `triggerCount`, `versionMetadata`) y los datos de usuario y proyecto (`shared`). También vacía `pinData`: los datos fijados son copias de avisos reales, y las condiciones de fuentes como Remotive no permiten republicarlos. El archivo se nombra según el nombre del workflow.

## Consecuencias

- Los diffs muestran solo cambios reales. Comprobado el 24/11/2026: exportar, importar y volver a exportar deja el archivo idéntico, y el workflow importado sigue devolviendo `valid: true`.
- Las credenciales nunca viajan en el export; los nodos solo guardan una referencia (ID y nombre).
- Renombrar un workflow en n8n cambia el nombre de su archivo. El commit lo muestra como renombre.
- Si dos workflows dan el mismo nombre de archivo, el export falla en vez de pisar uno.
- `n8n execute` desde la CLI no sirve para probar workflows con credenciales: en n8n 2.12 falla con "Cannot query license state because license provider has not been set". Esos workflows se prueban desde la interfaz.
- Los scripts corren la CLI de n8n con otro puerto para el broker de tareas (`N8N_RUNNERS_BROKER_PORT=5690`), porque el n8n en marcha ya usa el 5679.
