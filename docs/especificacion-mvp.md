# ai-job-radar — especificación del MVP

Versión 1 · 24/11/2026 · Estado: **aprobada por Franco el 24/11/2026**. Las decisiones de arquitectura se registran en `docs/decisions/`.

## 1. Objetivo

Encontrar todos los días avisos que encajen con el perfil de Franco: leerlos de fuentes con API o RSS, extraer sus datos con un LLM local, puntuarlos con reglas propias y entregarlos en la planilla de seguimiento y en un resumen por mail. Además, **medir con evaluaciones** qué tan bien lo hace cada modelo.

Como proyecto de portfolio debe mostrar: orquestación con n8n, un modelo hosteado localmente con Ollama, salida estructurada, evaluaciones reproducibles, Docker y decisiones de arquitectura documentadas.

**Fuera del MVP:** postularse automáticamente, hacer scraping de LinkedIn u otros sitios sin API, tener interfaz propia o múltiples usuarios.

## 2. Decisiones tomadas (24/11/2026)

| Tema | Decisión |
|---|---|
| Fuentes | We Work Remotely (RSS), Get on Board (API) y una lista curada de 20–30 empresas leídas por las APIs públicas de Greenhouse, Lever y Ashby |
| Entrega | Planilla de seguimiento existente y resumen diario por mail a la casilla profesional |
| Modelo | **Ollama local primero, con costo cero.** El proveedor se elige por configuración: Claude Haiku 5.5 en primer lugar, o Gemini Flash. Se comparan calidad, tiempo y precio en E5 (ADR 0005) |
| Dónde corre | En la máquina de Franco: n8n y PostgreSQL en Docker Compose, y Ollama nativo en Windows. Un VPS chico en la v2 |
| n8n o código | MVP todo en n8n. En la v2, el clasificador y las evaluaciones pasan a un servicio en Python |
| Evaluación | 100 avisos etiquetados a mano, con métricas por campo y por decisión |
| Relación con la skill diaria | El proyecto se queda con las fuentes con API; la skill sigue con el feed y los mensajes de LinkedIn, el correo y las empresas de Tandil. Las dos escriben en la misma planilla y se deduplica por link |
| Repo | `ai-job-radar`, público, commits con el mail noreply de GitHub |

## 3. Hardware y modelos

Máquina de desarrollo: Ryzen 7 5700X (8 núcleos), 32 GB de RAM y una GTX 1660 con 6 GB de VRAM.

- **Ollama nativo en Windows**, no en Docker: así usa la GPU sin configurar WSL ni el toolkit de NVIDIA. n8n lo alcanza en `http://host.docker.internal:11434`.
- **Dos tamaños para comparar:** un modelo de ~4B parámetros cuantizado a 4 bits, que entra entero en la VRAM, y uno de ~8B, que entra justo o reparte la carga con la RAM. Los nombres exactos se eligen en la etapa 0 según lo que ofrezca la librería de Ollama en ese momento, con dos condiciones: buen español y buen manejo de salida en JSON.
- **Contexto:** una descripción de aviso puede ocupar 2.000–4.000 tokens. Se recorta lo que no aporta (beneficios, textos legales), con una regla documentada.
- Para que el repo sea reproducible en otras máquinas, el `compose` trae un perfil opcional con Ollama en contenedor.

**Hipótesis a comprobar, no a dar por cierta:** si un modelo chico rinde bien en las evaluaciones, uno más capaz debería rendir igual o mejor. En general es así, pero cada modelo responde distinto al mismo prompt, así que la comparación se mide con el mismo set y no se supone.

## 4. Arquitectura

```mermaid
flowchart LR
  S[Programación<br/>días hábiles] --> F2[WWR RSS]
  S --> F3[Get on Board API]
  S --> F4[Greenhouse / Lever / Ashby<br/>lista de empresas]
  F2 & F3 & F4 --> N[Normalizar]
  N --> D{¿Ya visto?<br/>PostgreSQL}
  D -- nuevo --> L[Extraer datos<br/>Ollama + JSON schema]
  L --> R[Puntuar con reglas<br/>código, no LLM]
  R --> P[(PostgreSQL)]
  R --> G[Planilla de seguimiento]
  P --> M[Resumen diario por mail]
```

**Principio central: el LLM extrae y el código decide.** El modelo solo completa campos (modalidad, país admitido, años pedidos, stack, si el producto usa IA). El puntaje sale de reglas en código, a partir de esos campos. Así cada decisión se puede explicar, las reglas se prueban sin modelo, y las evaluaciones miden la extracción campo por campo.

**Las descripciones de avisos no son confiables.** Son texto de terceros y pueden traer instrucciones. El modelo no tiene herramientas, solo devuelve el esquema, y el prompt aclara que el contenido del aviso es dato. El set de evaluación incluye avisos adversarios.

## 5. Datos

**Aviso normalizado (`jobs`):** id (hash de la URL normalizada), fuente, empresa, título, URL, fecha de publicación, ubicación tal como viene, descripción recortada y fecha de captura.

**Extracción (`extractions`), salida del modelo validada contra un esquema JSON:**

| Campo | Valores |
|---|---|
| `modality` | remote / hybrid / onsite / unknown |
| `remote_eligibility` | argentina / latam / global / other_country / not_remote / unknown |
| `location_if_onsite` | texto o null |
| `seniority` | junior / mid / senior / lead / unknown |
| `years_required` | entero o null |
| `stack` | lista de tecnologías nombradas |
| `ai_component` | true / false, con la frase del aviso que lo respalda |
| `salary` | texto o null |
| `summary_es` | una o dos oraciones |

Cada fila guarda además el modelo, la versión del prompt, la latencia y si el JSON fue válido al primer intento.

**Puntaje (`scores`), calculado en código:** la misma rúbrica de la skill. Componente de IA 0–3, stack respaldado 0–3, años ≤3 → 2 y 4 → 1, remoto verificado desde Argentina o LATAM 1, salario compatible o desconocido 1. Descartes directos: híbrido o presencial fuera de Tandil, remoto restringido a otro país, Senior o superior, 5 años o más. Resultado: 6 o más es "para postular" y 5 es "revisar".

**Configuración privada (`config/criteria.local.json`, fuera del repo):** salario mínimo, stack respaldado y ciudad. El repo trae `criteria.example.json`. Las claves y credenciales van en `.env` o en las credenciales de n8n, nunca en los workflows exportados.

## 6. Evaluación

1. **Set:** 100 avisos reales de las fuentes, con al menos 10 descartables por modalidad, 10 de "remoto pero solo otro país" y 5 adversarios. Franco etiqueta cada campo a mano; el agente puede precargar sugerencias, pero la etiqueta final la decide él.
2. **División:** 70 para ajustar el prompt y 30 de prueba que no se tocan hasta el final, para no ajustar el prompt contra el examen.
3. **Métricas:**
   - aciertos por campo (`modality`, `remote_eligibility`, `seniority`);
   - error en `years_required`;
   - coincidencia de `stack`;
   - en la decisión "para postular": de los marcados, cuántos eran buenos (precisión), y de los buenos, cuántos se marcaron (cobertura);
   - JSON válido al primer intento, latencia por aviso y costo, que en modelos locales es cero.
4. **Comparación:** modelo de ~4B contra modelo de ~8B, con el mismo prompt y el mismo set. Opcional: Claude Haiku 5.5 como referencia de un modelo de API, con presupuesto aprobado antes de correrlo.
5. **Registro:** cada corrida guarda los resultados en el repo (`evals/runs/`) con fecha, modelo y versión del prompt. El README muestra la tabla final.

## 7. Etapas

Cada etapa sigue el método de Agendo: plan → desarrollo → pruebas → cierre con evidencia.

| Etapa | Alcance | Se considera terminada cuando… |
|---|---|---|
| **E0 · Entorno** | Repo, `docker compose` con n8n y PostgreSQL, Ollama nativo con los dos modelos, `.env.example`, configuración de ejemplo y este documento en `docs/` | Un workflow de prueba manda un texto al modelo y recibe un JSON válido según el esquema |
| **E1 · Primera fuente** | Remotive → normalización → tabla `jobs` | Correrlo dos veces seguidas no duplica avisos |
| **E2 · Resto de fuentes** | WWR, Get on Board y las primeras 10 empresas de la lista | Cada fuente registra cuántos avisos trajo, y si una falla, las demás siguen |
| **E3 · Extracción y puntaje** | Prompt v1, validación del esquema, reintento si el JSON no es válido, reglas de puntaje con pruebas propias | 20 avisos procesados, con JSON válido y puntajes que coinciden con la rúbrica |
| **E4 · Entrega** | Agregar filas a la planilla sin duplicar, mail diario y programación en días hábiles. Ajustar la skill diaria para que no repita estas fuentes | Una semana corriendo sin intervención |
| **E5 · Evaluación** | Etiquetar los 100 avisos, workflow de evaluación y comparación de modelos | Informe con métricas por modelo y elección del modelo por defecto, justificada |
| **E6 · Presentación** | README en inglés (problema, diagrama, decisiones, resultados, límites, nota de desarrollo asistido por IA, y una sección "Why not career-ops / ai-job-search": esas son agentes de propósito general sobre un LLM por API; este es un pipeline determinista con modelo local medido contra un set etiquetado y criterios auditables), GIF de demo, repo público y publicación en LinkedIn. Opcional en E5: correr career-ops sobre parte del set etiquetado como comparación, después de revisar licencia, fuentes (sin scraping de LinkedIn) y costo de API | Alguien externo puede levantarlo con el README |
| **E7 · Versión autocontenida** (después del release) | Que cualquiera lo pruebe rápido y sin entregar sus cuentas: salida en un documento local, aviso local en vez de mail, perfil y preferencias propios a partir de un CV, y Google y SMTP como extras opcionales. Ver la sección 10 | Una persona que no es Franco lo levanta con un comando, carga su CV y recibe su lista sin crear cuentas ni credenciales |

**v2, fuera del MVP:** clasificador y evaluaciones en un servicio en Python, despliegue en un VPS y más empresas en la lista.

## 8. Roles

- **Franco:** arquitecto y responsable de producto. Aprueba el alcance de cada etapa, revisa la evidencia, etiqueta el set de evaluación y toma las decisiones.
- **Agente de desarrollo (Claude/Codex):** arma los planes por etapa, implementa, corre las pruebas y presenta la evidencia.
- Esta especificación y sus cambios se versionan en `docs/`, con decisiones registradas como ADR (como en Agendo).

## 9. Riesgos

| Riesgo | Cómo se maneja |
|---|---|
| El modelo local es lento o no entra en memoria | Medirlo en E0; recortar las descripciones; bajar a un modelo más chico o usar la API como referencia |
| Una fuente cambia su formato o deja de responder | Cada fuente aislada en su propio flujo, con su conteo y su error registrados |
| Texto malicioso en un aviso | Sin herramientas, solo esquema, avisos adversarios en el set |
| Exponer datos personales en el repo | Configuración privada fuera del repo; revisar el historial antes de publicarlo |
| Términos de uso de las fuentes | Solo APIs y RSS públicos, con una frecuencia baja (una vez por día) |

## 10. Pendiente de definir

1. Los dos modelos exactos (en E0).
2. La lista inicial de empresas. Sale de `seguimiento-empresas.md` y de una búsqueda de empresas que contratan remoto en LATAM con Greenhouse, Lever o Ashby.
3. El envío del mail: nodo de Gmail con OAuth de la cuenta profesional, o SMTP con contraseña de aplicación.

## 10. Después del release: versión autocontenida (E7)

Pedido de Franco (30/11/2026). Hoy el radar está armado para él: su stack, su ciudad, su planilla y su mail. Para que otra persona lo pruebe hace falta que funcione sin cuentas externas y que el perfil sea configurable. Mucha gente no quiere conectar sus cuentas ni compartir sus datos para probar un proyecto. El orden es: primero cerrar E4, grabar los videos y publicar el repo (E6, sin claves ni datos personales); después, esta etapa.

- **Salida local:** la lista del día como documento en una carpeta del proyecto (Markdown o HTML para leer, CSV para abrir en una planilla), sin Google Sheets.
- **Aviso sin mail:** notificación de escritorio o un servicio de avisos que no pida credenciales de correo; el mail por SMTP queda como opción.
- **Perfil propio:**
  - carga de un CV, del que el modelo local propone el stack y la persona confirma qué es principal y qué es secundario;
  - un paso de preferencias: ciudad, regiones aceptadas, seniority, años, umbrales;
  - nada de esto queda fijo en el código.
- **Inicio rápido:** un comando que levante todo y un modo de demostración con avisos de ejemplo, para probarlo sin esperar la corrida diaria.
- **Conectores opcionales:** Google Sheets y SMTP como extras que se activan con configuración, no como requisito.
- **Agnóstico del dueño:**
  - revisar lo que hoy asume el perfil de Franco, como la ciudad, el remoto desde Argentina, la rúbrica y el idioma del resumen;
  - mover a configuración lo que todavía está en el código;
  - la regla de seniority y de puesto puede necesitar idiomas o mercados distintos.
