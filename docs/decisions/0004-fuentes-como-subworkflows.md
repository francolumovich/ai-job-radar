# ADR 0004: Cada fuente es un subworkflow que devuelve un paquete común

- **Estado:** Aceptada
- **Fecha:** 2026-11-25

## Contexto

Con varias fuentes, cada una con su formato y su forma de fallar, hacía falta que una falla no cortara a las demás, que cada fuente registrara su conteo y que el guardado no se repitiera en cada workflow. Además, si una fuente devuelve 0 avisos, los nodos de n8n que siguen no se ejecutan, y esa corrida quedaba sin registrar (hallazgo de E1).

## Decisión

- Cada fuente es un subworkflow que **siempre** devuelve paquetes `{ source, run_started_at, jobs, error }`. Uno por fuente, o uno por empresa en el caso de los ATS. Si falla un pedido, el paquete lleva `jobs: []` y el error.
- `Store jobs` guarda cada paquete con **una sola sentencia SQL**:
  - lee los avisos de un JSON con `jsonb_to_recordset`;
  - elimina los duplicados dentro del paquete;
  - hace el *upsert* en `jobs`;
  - inserta la corrida en `ingest_runs` con `success` o `error`.
  Funciona igual con 0 avisos.
- `Ingest all sources` corre cada fuente en su propia rama. Si un subworkflow falla entero, arma un paquete de error para esa fuente y sigue.
- La lista de empresas vive en `config/companies.json` y n8n la lee del disco (`N8N_RESTRICT_FILE_ACCESS_TO=/config;/prompts;/schemas`).

## Consecuencias

- Sumar una fuente es armar un subworkflow que devuelva el paquete y agregar una rama al orquestador. Sumar una empresa es una línea en `companies.json`.
- `ingest_runs` muestra cada fuente y cada empresa por separado, también las que fallaron o vinieron vacías.
- Guardar todo en una sentencia hace que una fuente quede guardada entera o no quede guardada.
- Es más difícil probar los subworkflows por separado: la salida de los grandes se corta en la CLI, y los que usan la base solo corren desde la interfaz o publicados. Se prueban con el orquestador publicado y su webhook local.
