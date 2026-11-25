# Etapa 1 — Primera fuente (Remotive)

Plan → desarrollo → pruebas → cierre con evidencia.

## Objetivo

Leer los avisos de Remotive, normalizarlos y guardarlos en la tabla `jobs` de la base `jobradar`.

**Criterio de cierre (de la especificación):** correr la ingesta dos veces seguidas no duplica avisos.

## Lo relevado de la fuente (24/11/2026)

- Endpoint: `GET https://remotive.com/api/remote-jobs?category=software-development`. Las categorías salen de `/api/remote-jobs/categories`.
- La API pública devolvió **15 avisos**, y el filtro de categoría no cambió el resultado: con una categoría inexistente volvieron los mismos 15. Es una fuente chica. Sirve para armar la ingesta; el volumen va a venir de las fuentes de E2.
- Campos útiles: `id`, `url`, `title`, `company_name`, `category`, `tags`, `job_type`, `publication_date` (sin zona horaria), `candidate_required_location` (por ejemplo "Worldwide", "USA" o "LATAM, Europe, USA, Canada, APAC"), `salary` y `description` (HTML).
- **Condiciones de uso** (aviso legal dentro de la respuesta):
  - como máximo 4 pedidos por día; los avisos llegan con 24 h de demora;
  - enlazar al aviso original y mencionar a Remotive como fuente;
  - no republicar los avisos en otros sitios.

**Consecuencias para el diseño:**
- La ingesta corre una vez por día.
- La fuente y el link se guardan siempre y llegan a la planilla.
- **Los avisos de Remotive no se commitean:** las copias para pruebas van en `data/`, que Git ignora, y el set de evaluación público de E5 tiene que respetar esto.

## Diseño

### Tablas (migración `db/migrations/001_jobs.sql`)

- **`jobs`**
  - Clave: `(source, source_job_id)`.
  - Datos del aviso: empresa, título, URL, URL normalizada, fecha de publicación, ubicación tal como viene, tipo de empleo, salario, etiquetas y la descripción como texto sin HTML.
  - Fechas propias: `first_seen_at` y `last_seen_at`.
  - Índice no único sobre la URL normalizada, para deduplicar entre fuentes en E2.
- **`ingest_runs`:** una fila por corrida y fuente, con avisos traídos, nuevos, ya vistos, estado y error. Adelanta lo que E2 pide (conteo por fuente).
- **`schema_migrations`:** qué migraciones se aplicaron. `scripts/db-migrate.ps1` aplica las que falten, en orden.

### Workflow `E1 ingest Remotive`

1. Disparador manual. El programado llega en E4.
2. *HTTP Request* a Remotive.
3. *Code*: normaliza cada aviso. Pasa el HTML a texto, normaliza la URL (minúsculas, sin parámetros ni `#`, sin `/` final) y convierte la fecha a UTC.
4. *Postgres*: `INSERT … ON CONFLICT (source, source_job_id) DO UPDATE SET last_seen_at = now()`, devolviendo si la fila fue nueva.
5. *Code*: cuenta los nuevos y los ya vistos.
6. *Postgres*: registra la corrida en `ingest_runs`.

La descripción se guarda completa, como texto. El recorte para el modelo se decide en E3.

## Pruebas

1. Aplicar la migración dos veces: la segunda no hace nada.
2. Primera corrida: `nuevos = traídos`.
3. Segunda corrida: `nuevos = 0`, `ya vistos = traídos` y la cantidad de filas de `jobs` no cambia.
4. Revisar a mano 3 avisos: URL, empresa, fecha y que la descripción no tenga HTML.

## Evidencia

| Prueba | Resultado | Fecha |
|---|---|---|
| Migración idempotente | `db-migrate.ps1` aplicó `001_jobs`; la segunda corrida informó "No pending migrations" | 24/11/2026 |
| Normalización sin n8n | El código del nodo *Normalize*, corrido con Node sobre la copia de `data/`: 15 avisos, ninguno con HTML, 15 URLs normalizadas distintas | 24/11/2026 |
| Primera corrida (Franco, desde la interfaz) | `ingest_runs` id 1: traídos 15, nuevos 15, ya vistos 0, `success` | 25/11/2026 |
| Segunda y tercera corrida, con la salida de Remotive fijada | ids 2 y 3: traídos 15, nuevos 0, ya vistos 15. `jobs` sigue con 15 filas, 15 claves y 15 URLs distintas; `last_seen_at` se actualizó | 25/11/2026 |
| Revisión manual de 3 avisos | 2091166, 2091177 y 2091165: URL al aviso de Remotive, empresa y fecha correctas, descripción en texto plano (2.800 a 7.200 caracteres), salario y ubicación tal como vienen | 25/11/2026 |
| Export sin datos fijados | `export-workflows.ps1` dejó `pinData` vacío; el archivo no contiene texto de los avisos | 25/11/2026 |

**Etapa 1 cerrada el 25/11/2026.**

## Hallazgos

1. **Remotive aporta poco:** la API pública devuelve siempre los mismos 15 avisos, ignora el filtro de categoría e incluye puestos que no son de desarrollo (por ejemplo "Content Reviewer"). La mayoría pide estar en EE. UU. o en cualquier país. Las fuentes de E2 son las que van a dar volumen.
2. **`n8n execute` por CLI no corre nodos con credenciales** en n8n 2.12 ("license provider has not been set"). Los workflows con base de datos se prueban desde la interfaz (ADR 0003).
3. **Llamadas a Remotive:** el 24/11 se hicieron 6 pedidos entre el relevamiento y las pruebas, más de los 4 que recomiendan. Para no repetirlo, las pruebas repetidas usan la salida fijada en el nodo y el export la vacía siempre.
4. **Pendiente para E2:** si una fuente devuelve 0 avisos o falla, hoy no se registra la corrida. E2 pide registrar el error de cada fuente y que las demás sigan.
5. **Supuesto:** Remotive no informa la zona horaria de `publication_date`; se toma como UTC.
