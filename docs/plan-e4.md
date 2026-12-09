# Etapa 4 — Entrega y programación diaria

Plan → desarrollo → pruebas → cierre con evidencia.

## Objetivo

Que la lista llegue sola a donde Franco la usa: filas nuevas en la planilla de seguimiento, un mail los días con avisos nuevos, y una corrida automática en días hábiles.

**Criterio de cierre (de la especificación):** una semana corriendo sin intervención.

## Decisiones de Franco (30/11/2026)

| Tema | Decisión |
|---|---|
| Acceso a la planilla | ~~Cuenta de servicio~~: la organización de Google Cloud de Franco bloquea las claves de cuentas de servicio (`iam.disableServiceAccountKeyCreation`, activa por defecto). No se desactiva la política. Se usa **OAuth con la app externa en producción**: la pantalla interna exige que la cuenta sea de la organización (`org_internal`), y el modo de prueba hace vencer el permiso a los 7 días. Producción pide nombre, correo de asistencia, página principal y política de privacidad; no se sube logo para no disparar la verificación. Al iniciar sesión aparece el aviso de "app no verificada". |
| Mail | SMTP de Gmail con una contraseña de aplicación de la casilla profesional de Franco. No vence. |
| Contenido del mail | ~~Solo los días con avisos nuevos~~. Desde el 7/12, en cada corrida: los para postular por puntaje (link, resumen, brechas) y los para revisar en una línea; los días sin novedades, "Radar: no hay avisos nuevos (fecha)". Siempre cierra con el resumen de la corrida. |
| Horario | 12:00, lunes a viernes, hora de Argentina. |
| Pasantías | No se descartan. |

## Diseño

- **Tabla `deliveries` (migración 004):** qué aviso se entregó, por qué canal y cuándo. Un aviso se entrega una sola vez por canal, aunque se vuelva a puntuar.
- **Workflow "Deliver new jobs":**
  1. Toma de `job_scores` los avisos `apply` o `review` del pipeline vigente que todavía no se entregaron a la planilla.
  2. Lee los links que ya están en la hoja Oportunidades y saltea los repetidos, porque la skill diaria escribe en la misma hoja.
  3. Agrega una fila por aviso con las columnas de la planilla:

     | Columna | Valor |
     |---|---|
     | Fecha | día de la entrega |
     | Empresa, Puesto, Link | los del aviso |
     | Fuente | `ai-job-radar: <fuente>` |
     | Modalidad y Elegibilidad | las de las reglas |
     | Años pedidos | los del aviso |
     | Puntaje | el de la rúbrica |
     | Estado | "para postular" si es `apply`, "nueva" si es `review` |
     | Notas | resumen, brechas de stack y avisos como "elegibilidad a confirmar" |

  4. Manda el mail en cada corrida, con el resumen del día (avisos leídos, descartados por reglas, procesados por el modelo, fuentes con error). Sin avisos nuevos, el mail es corto y la planilla no se toca.
  5. Registra las entregas.
- **Workflow "Daily run":** con disparo programado de lunes a viernes a las 12:00, corre en orden la ingesta, la extracción (hasta 500 avisos) y la entrega, y espera a que termine cada paso antes de empezar el siguiente. Para eso, la ingesta y la extracción suman un disparador "llamado por otro workflow".
- **Skill diaria:** deja de leer las fuentes con API que ya cubre el radar (We Work Remotely, Get on Board y las empresas de `config/companies.json`) y sigue con correo, LinkedIn, ATS indexados por búsqueda y empresas de Tandil. Las dos escriben en la misma hoja y se deduplica por link.

## Lo que hizo Franco con sus cuentas

Secretos y permisos son suyos.

1. **Google Cloud:** proyecto, API de Google Sheets, cliente OAuth (aplicación web) y pantalla de consentimiento externa en producción, con la información de marca completa.
2. **Gmail:** contraseña de aplicación para SMTP.
3. **n8n:** completó "Google Sheets OAuth (radar)" (inicio de sesión con Google) y "Gmail SMTP (radar)" (prueba de conexión en verde).

## Límites conocidos

- **Corre en la PC de Franco:** a las 12:00 tienen que estar prendidos Docker Desktop y Ollama. Si la PC está apagada, ese día no corre; la corrida siguiente procesa todo lo pendiente. El servidor propio queda para v2.

## Avance (30/11/2026)

- **Migración 004:** tabla `deliveries`.
- **`scripts/build-delivery-workflows.mjs`** genera dos workflows; la prueba de sincronización los cubre (26 pruebas en `lib/`):
  - "Deliver new jobs" (`DeliverNewJobs01`), con webhook local `POST /webhook/deliver-new`;
  - "Daily run" (`DailyRadarRun001`), con disparo de lunes a viernes a las 12:00.
- **Configuración personal** en `config/criteria.local.json` → `delivery` (planilla, pestaña y mail), que Git ignora. Los workflows que entran al repo no tienen datos personales.
- **Disparador "llamado por el daily run"** en la ingesta y en la extracción.
- **Prueba local del armado,** con los datos reales:
  - 42 avisos pendientes: 41 filas nuevas y 1 repetida que se saltea;
  - mail con 26 para postular y 15 para revisar.
  - Se corrigió el desglose del puntaje: el detalle del stack pisaba los puntos. Las filas nuevas usan `stack_detail` y la entrega lee las dos formas.
- **Credenciales vacías** creadas con `scripts/create-delivery-credentials.ps1`: "Google Sheets OAuth (radar)" y "Gmail SMTP (radar)". La de cuenta de servicio, creada antes del cambio a OAuth, ya no se usa.
- **Publicados:** la ingesta, la extracción y la entrega; "Daily run" se publicó después de la primera entrega real.
- **Skill diaria:** deja de leer We Work Remotely, Get on Board y las empresas de `companies.json`.

- **Primera entrega real (30/11/2026, ejecución 67, 7 s):**
  - 41 filas nuevas en Oportunidades (26 "para postular" y 15 "nueva") y 1 repetida que se salteó;
  - sin links duplicados en la hoja;
  - mail "Radar: 26 para postular, 15 para revisar (2026-11-30)";
  - `deliveries`: 42 de planilla y 41 de mail.

- **"Daily run" publicado (30/11/2026):** los ocho workflows de producción están activos y la hora es la de Buenos Aires. La primera corrida programada es el martes 1/12 a las 12:00.

**Semana de prueba:** del 1/12 al 7/12 (criterio de cierre). Por cada corrida se revisa la ejecución en n8n, las filas nuevas y el mail. Resultado y cierre más abajo.

## Semana de prueba (1/12 al 7/12)

| Día | Corrida | Duración | Avisos nuevos / editados | Reglas / modelo | Entregados | Intervención |
|---|---|---|---|---|---|---|
| Mar 1/12 | ejecución 68, sin errores | 2 min 12 s (ingesta 24 s, extracción 90 s, entrega 16 s) | 200 / 24 | 216 descartados por reglas, 8 al modelo | 3 (2 para postular, 1 para revisar), mail recibido | ninguna |
| Mié 2/12 | ejecución 78, sin errores | 49 s | 51 / 7 | 56 por reglas, 1 al modelo (descartado por años) | 0: sin mail, como se decidió | ninguna |
| Jue 3/12 | ejecución 88, sin errores | 1 min 45 s | 44 / 6 | 43 por reglas, 5 al modelo | 3 para postular, mail recibido | ninguna |
| Vie 4/12 | ejecución 98, sin errores | 1 min 53 s | 55 / 7 | 58 por reglas, 3 al modelo (los 3 "saltear") | 0: sin mail, como se decidió | ninguna |
| Sáb 5 y Dom 6/12 | no corre: el horario es de lunes a viernes | — | — | — | — | — |
| Lun 7/12 | sin corrida por horario: la PC estaba apagada a las 12. Corrida manual por webhooks, en cadena: ejecuciones 108, 115 y 116, sin errores | 3 min 48 s (ingesta 13 s, extracción 208 s, entrega 7 s) | 87 / 373 | 439 por reglas, 21 al modelo | 3 (1 para postular, 2 para revisar), mail enviado | **sí**: corrida a mano |

**7/12, los 373 editados:** 363 son de We Work Remotely (el resto de las fuentes, 10). Junta tres días sin ingesta y un cambio de contenido de esa fuente; las reglas absorbieron casi todo. De los 21 que fueron al modelo, 11 salieron "para postular" pero ya se habían entregado antes, así que no se repitieron: la entrega deduplica por aviso.

**Límite comprobado:** el radar corre en la PC de Franco; si está apagada a las 12, ese día no hay corrida automática; la siguiente procesa lo pendiente. Se documenta como límite de E4, no como falla; la versión autónoma es E7.

El 1/12 hubo muchos avisos nuevos porque la ingesta anterior era del 25/11 (6 días). Las 12 fuentes respondieron sin error. Desde el 2/12, el volumen diario real ronda 50 a 60 avisos nuevos o editados, y de 1 a 5 llegan al modelo.

**Sin mail no quiere decir que no corrió:** el mail sale solo los días con avisos para postular o revisar (decisión de E4). El 2/12 y el 4/12 corrió bien y no hubo nada que entregar. Hay 10 avisos del 25/11 sin extracción: son anteriores a la migración 002 (sin `raw_payload`) y ya no aparecen en las fuentes, así que quedan afuera a propósito.

## Cierre de E4 (7/12/2026)

**Criterio:** una semana corriendo sin intervención. **Resultado:** cumplido, con una salvedad documentada.

- Las 4 corridas programadas con la PC prendida (1/12 al 4/12) anduvieron solas, sin errores, y entregaron 6 avisos en total.
- El lunes 7/12 no hubo corrida programada porque la PC estaba apagada a las 12. Se corrió a mano. No es una falla del radar sino el límite conocido de correr en una PC personal; la versión autónoma es E7.
- La entrega no repitió avisos ni links en toda la semana.

Decidido con Franco el 7/12: se cierra E4 con ese límite escrito. Los dos cambios de abajo se hicieron después del cierre y no cuentan para la semana de prueba.

## Después del cierre (7/12/2026)

- **Mail en cada corrida, también sin avisos nuevos (pedido de Franco, 4/12). Hecho.** Antes, un día sin mail podía ser una corrida sin novedades o una que no ocurrió. Ahora cada corrida manda mail: los días sin novedades el asunto es "Radar: no hay avisos nuevos (fecha)" y la planilla no se toca. Todos los mails cierran con el resumen del día (avisos leídos de cuántas fuentes, nuevos y editados, descartados por reglas, procesados por el modelo, fuentes con error), que sale del nuevo nodo "Run stats". "New to deliver" ahora siempre devuelve datos, para que el flujo llegue al mail aunque no haya nada pendiente. Cambio en `scripts/build-delivery-workflows.mjs`.

- **El filtro por reglas se ve en el canvas de "Extract new jobs". Hecho.** Antes, Pending jobs mandaba todos los avisos a Prescreened y a Prepare, que aplicaban las mismas reglas con filtros opuestos: en el canvas parecían ramas en paralelo. Ahora es `Pending jobs → Screen (reglas una sola vez) → IF "Discarded by the rules?"`: la salida "true" va a Prescreened → Save prescreened y la "false" a Prepare → Ollama → Finish → Save extractions. Mismo resultado, sin cambio de `PIPELINE_VERSION`. Cambio en `scripts/build-extract-workflow.mjs`.

- **Pruebas:** `lib/workflow-code.test.mjs` corre el código de los nodos fuera de n8n. Comprueba que Screen marca cada aviso, que el IF separa los descartados de los que van al modelo, que un día vacío manda el mail corto con el resumen y no escribe en la planilla, y que el mail avisa si no hubo ingesta o falló una fuente. 30 pruebas en `lib/`, todas en verde.

- **Verificación en n8n (7/12, después de publicar):**
  - corrida completa a mano, ejecuciones 117, 124 y 125: sin novedades, llegó el mail "Radar: no hay avisos nuevos (2026-12-07)";
  - extracción 126: se reprocesaron dos avisos ya extraídos (uno descartado por reglas y uno que había pasado por el modelo) borrando su fila. Pasaron por las dos salidas del IF y quedaron con la misma decisión, puntaje y motivo que antes.
