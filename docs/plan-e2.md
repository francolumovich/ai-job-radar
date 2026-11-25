# Etapa 2 — Resto de las fuentes

Plan → desarrollo → pruebas → cierre con evidencia.

## Objetivo

Sumar We Work Remotely, Get on Board y las primeras 10 empresas leídas por las APIs públicas de Greenhouse, Lever y Ashby.

**Criterio de cierre (de la especificación):** cada fuente registra cuántos avisos trajo, y si una falla, las demás siguen.

## Fuentes relevadas (25/11/2026)

| Fuente | Endpoint | Formato | Datos de modalidad |
|---|---|---|---|
| We Work Remotely | `https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss` y `.../remote-full-stack-programming-jobs.rss` | RSS, 20 avisos por feed. El título trae "Empresa: Puesto" | `region` (por ejemplo "Anywhere in the World"), `country`, `state` |
| Get on Board | `https://www.getonbrd.com/api/v0/search/jobs?query=…&per_page=…&page=…&expand=["company"]` (con `expand` en formato URL) | JSON paginado. Sin clave | `remote_modality` (`fully_remote`, `remote_local`, `hybrid`, `no_remote`) y `countries` |
| Greenhouse | `https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true` | JSON. Sin clave | `location.name` (texto libre) |
| Lever | `https://api.lever.co/v0/postings/{empresa}?mode=json` | JSON. Sin clave | `workplaceType`, `categories.location` y `country` |
| Ashby | `https://api.ashbyhq.com/posting-api/job-board/{empresa}?includeCompensation=true` | JSON. Sin clave. No documenta un id por aviso | `workplaceType`, `isRemote`, `location` y `secondaryLocations` |

**Condiciones de uso.** No encontré términos que prohíban leer estos datos para uso personal. Greenhouse y Ashby documentan sus APIs como públicas, y Lever aclara que los avisos publicados "pueden ser leídos por terceros". Los términos de We Work Remotely no se pudieron leer (su sitio bloquea la lectura automática de esas páginas), pero su RSS es público. Criterio común para todas: una corrida por día, ningún aviso se republica ni se commitea, y siempre se guarda el link al original.

## Empresas (`config/companies.json`)

Relevadas el 25/11/2026 con un pedido a cada tablero. "Dev" y "remoto/LATAM" salen de un filtro aproximado por palabras clave; la clasificación real es la de E3.

| ATS | Empresa | Avisos | Dev | Remoto/LATAM |
|---|---|---|---|---|
| Greenhouse | `sezzle` | 226 | 114 | 85 |
| Greenhouse | `gitlab` | 247 | 89 | 71, casi todos EE. UU./Canadá |
| Greenhouse | `santex` | 11 | 7 | 5 |
| Greenhouse | `wizeline` | 32 | 22 | 3 |
| Lever | `RyzLabs` | 37 | 20 | 20, remoto Argentina |
| Lever | `despegar` | 102 | 15 | 1 |
| Lever | `xepelin` | 12 | 3 | 0 |
| Ashby | `canals` | 20 | 8 | 8 |
| Ashby | `latamcent` | 16 | 7 | 5 |
| Ashby | `kraken.com` | 92 | 30 | 29 |

Descartadas: `newsela` (sin avisos dev), y `nubank`, `remotecom`, `deel` y `dlocal`, que tienen el tablero vacío o no usan ese ATS. La lista se edita en el archivo, sin tocar los workflows.

## Diseño

### Un formato común: el "paquete" de cada fuente

Cada fuente devuelve uno o más paquetes `{ source, run_started_at, jobs: [...], error }`. Las empresas de ATS devuelven un paquete por empresa, con `source` = `greenhouse:sezzle`, etc. Si una fuente falla, igual devuelve su paquete, con `jobs: []` y el mensaje en `error`.

### Workflows

| Workflow | Qué hace |
|---|---|
| `Store jobs` (subworkflow) | Recibe paquetes y los guarda con **una sola sentencia SQL por paquete**: inserta los avisos sin duplicar (incluidos los duplicados dentro del mismo paquete, por ejemplo un aviso que aparece en dos feeds) y registra la corrida en `ingest_runs` con estado `success` o `error`. Funciona igual con 0 avisos |
| `Source Remotive` | La lógica de E1, devuelta como paquete |
| `Source We Work Remotely` | Los dos feeds RSS → normalizar → paquete |
| `Source Get on Board` | Hasta 3 páginas de 100 de la búsqueda de programación → normalizar → paquete |
| `Source ATS companies` | Lee `config/companies.json` → un pedido por empresa (si uno falla, sigue) → normalizar según el ATS → un paquete por empresa |
| `Ingest all sources` | Disparadores manual y webhook local. Corre cada fuente en su propia rama y pasa el resultado a `Store jobs`. Si un subworkflow falla entero, arma un paquete de error para esa fuente y sigue con las demás |

El workflow de E1 (`E1 ingest Remotive`) queda reemplazado. Se archiva en n8n, y el export deja de incluir los workflows archivados.

### Para poder probarlo sin la interfaz

Por línea de comandos, `n8n execute` no corre nodos con credenciales (ADR 0003). Por eso `Ingest all sources` tiene, además del disparador manual, un **webhook escuchando solo en `127.0.0.1`**. Se publica una vez y las pruebas se disparan con `curl`. En E4 se suma la ejecución programada.

### Decisión que impacta en E3

El primer volcado va a traer unos mil avisos, muchos que no son de desarrollo o no son remotos. **Se guardan todos**, porque guardar es barato y sirve para medir, pero el modelo local solo va a procesar los avisos **nuevos de cada día**, después de un filtro determinístico previo (título de desarrollo y modalidad que no sea presencial fuera de Tandil). Con ~12 s por aviso, procesar mil llevaría más de 3 horas.

## Pruebas

1. Cada fuente sola (las que no usan credenciales, por CLI): cantidad de avisos y una muestra normalizada sin HTML.
2. `Ingest all sources` por webhook: una fila en `ingest_runs` por fuente y por empresa, con los conteos.
3. **Falla aislada:** agregar temporalmente una empresa inexistente a `companies.json`. Esa queda con estado `error` y las demás con `success`.
4. Segunda corrida: 0 nuevos en las fuentes que no cambiaron.

## Evidencia

| Prueba | Resultado | Fecha |
|---|---|---|
| Fuentes por separado | Por CLI con `scripts/run-source.ps1`: We Work Remotely 223–227 avisos y Get on Board 291, sin HTML y todos con fecha. La salida de ATS es demasiado grande para la CLI (se corta), así que se probó en la corrida completa | 25/11/2026 |
| Corrida completa | Por webhook: una fila de `ingest_runs` por fuente y por empresa, las 13 con `success`. Lever 37/102/12 y Ashby 20/16/92, igual que el relevamiento. Cada empresa tiene solo links propios | 25/11/2026 |
| Falla aislada | Con una empresa inexistente agregada a mano: `greenhouse:no-existe-ai-job-radar` quedó con `error` (`404 Job not found`) y las otras 13 con `success`. `companies.json` restaurado | 25/11/2026 |
| Segunda corrida | En las corridas siguientes, todas las fuentes dieron 0 nuevos y todos ya vistos | 25/11/2026 |
| Calidad de datos | 1.324 avisos: sin HTML, sin avisos sin fecha ni empresa, ninguna URL repetida entre fuentes. Largo medio de la descripción: Greenhouse 7.456 caracteres, We Work Remotely 6.084, Ashby 5.614. Salario informado en 118 de Get on Board, 38 de Ashby, 11 de Remotive y 4 de Lever | 25/11/2026 |

**Etapa 2 cerrada el 25/11/2026.**

## Hallazgos

1. **En n8n 2.x, un workflow publicado solo puede llamar subworkflows publicados.** La primera corrida falló con "Workflow is not active and cannot be executed". Se agregó `scripts/publish-workflows.ps1`, que publica el orquestador y todos sus subworkflows y reinicia n8n.
2. **Bug propio, corregido:** n8n separa una respuesta que es una lista (Lever) en un ítem por aviso. Agrupé las respuestas por empresa leyendo `pairedItem` desde el nodo Code, y ahí no se expone como esperaba: Despegar y Xepelin quedaron con avisos de Ryz Labs y Ashby con 0. Se corrigió con `$('Companies').itemMatching(i)`, que es la forma oficial de seguir el emparejamiento. Las 3 filas mal atribuidas se borraron. Las corridas 11 a 16 de `ingest_runs` quedan como registro de ese error.
3. **Si falla el guardado, igual siguen las demás fuentes:** los nodos `Store …` continúan aunque fallen. Si falla la base no hay dónde registrar el error, pero no se corta el resto.
4. **Llamadas a Remotive el 25/11:** 4 en total, 1 de Franco y 3 de las corridas de prueba. Es el máximo recomendado, así que no se corre de nuevo ese día.
5. **Para E3:** las descripciones de Greenhouse son largas (~1.900 tokens de media). Hay que definir el recorte antes de mandarlas al modelo.
6. **Para E4:** la programación diaria va en `Ingest all sources`. Después de cada importación, hay que volver a publicar.
7. **Pendiente de Franco:** archivar `E1 ingest Remotive` en n8n; queda reemplazado por `Source Remotive` y `Store jobs`. El export ya omite los workflows archivados.
