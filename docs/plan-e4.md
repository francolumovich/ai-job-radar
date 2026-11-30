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
| Contenido del mail | Solo los días con avisos nuevos: los para postular por puntaje (link, resumen, brechas) y los para revisar en una línea. |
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

  4. Manda el mail si hubo avisos nuevos.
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

**Falta:** una semana sin intervención, del 1/12 al 7/12 (criterio de cierre). Por cada corrida se revisa la ejecución en n8n, las filas nuevas y el mail.
