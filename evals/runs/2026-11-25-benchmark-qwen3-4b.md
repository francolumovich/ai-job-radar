# Benchmark qwen3:4b — 2026-11-25

Muestra: 100 avisos de `evals/benchmark-sample.json` · num_ctx 8192 · temperatura 0 · prompt v1 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.4 | 8.8 | 12.8 | 17.9 |
| Tokens de entrada | 1756.5 | 1689.0 | 2343.0 | 3055.0 |
| Tokens de salida | 219.5 | 211.0 | 296.0 | 388.0 |
| Lectura del prompt (s) | 4.7 | 4.6 | 7.6 | 11.0 |
| Generación (s) | 4.6 | 4.5 | 6.3 | 8.6 |

- JSON válido según el esquema: 100/100
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 15.7 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| remotive | 15 | 8.6 | 1593.0 | 15/15 |
| weworkremotely | 17 | 9.9 | 1814.4 | 17/17 |
| getonboard | 17 | 9.4 | 1623.0 | 17/17 |
| greenhouse | 17 | 12.0 | 2190.5 | 17/17 |
| lever | 17 | 8.0 | 1581.6 | 17/17 |
| ashby | 17 | 8.4 | 1717.4 | 17/17 |

## Recorte a 4000 caracteres (54 avisos más largos)

- Tiempo ahorrado por aviso: media 6.4 s, p50 5.9 s
- `modality` igual con y sin recorte: 48/54
- `remote_eligibility` igual con y sin recorte: 46/54
- `seniority` igual con y sin recorte: 51/54
- `years_required` igual con y sin recorte: 45/54
- `ai_component` igual con y sin recorte: 47/54

Que un campo cambie con el recorte no dice cuál de los dos es correcto: eso lo mide el set etiquetado de E5.

**Corrección (análisis del detalle):** el ahorro de tiempo de arriba está **inflado**. Cada aviso recortado se corrió justo después de su versión completa, con el mismo comienzo de prompt, y Ollama reutilizó lo ya procesado: la lectura del prompt recortado midió 0,1 s contra 5,9 s del completo. Con la velocidad de lectura medida (~400 tokens/s), el ahorro real de recortar a 4.000 caracteres es de unos **1,2 s por aviso largo** (464 tokens menos de entrada en promedio). El script ahora corre los recortados en una segunda pasada.

## Otras mediciones del detalle

- Velocidad: lectura del prompt ~416 tokens/s, generación ~48 tokens/s. **Cada token de salida cuesta unas 9 veces más tiempo que uno de entrada:** la mitad del tiempo por aviso es generación (~220 tokens).
- En toda la base hay 18 descripciones de más de 12.000 caracteres (la más larga tiene 15.740, ~4.600 tokens): superarían el contexto por defecto de 4.096 y entran en 8.192.
- Consistencia: 9 de 100 extracciones dicen `modality: remote` y a la vez `remote_eligibility: not_remote`, y 3 dicen híbrido o presencial con elegibilidad remota. `seniority: unknown` aparece en 39 de 100.

## Proyección

- Acumulado actual (1324 avisos) a la media medida: 3.5 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
