# Benchmark qwen3:4b — 2026-11-28

Muestra: 50 avisos de `evals/eval-set.v2.json` · num_ctx 8192 · temperatura 0 · prompt v3 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.6 | 8.9 | 13.6 | 22.4 |
| Tokens de entrada | 2088.3 | 2046.0 | 2581.0 | 3371.0 |
| Tokens de salida | 172.4 | 168.0 | 232.0 | 288.0 |
| Lectura del prompt (s) | 5.7 | 5.1 | 8.4 | 17.2 |
| Generación (s) | 3.8 | 3.8 | 5.2 | 6.5 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 13/50
- Largo medio de `summary_es`: 15.2 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 8.0 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 8.9 | 1970.2 | 10/10 |
| getonboard | 10 | 10.4 | 1959.1 | 10/10 |
| greenhouse | 10 | 12.8 | 2609.7 | 10/10 |
| lever | 10 | 7.9 | 1901.0 | 10/10 |
| ashby | 10 | 8.1 | 2001.7 | 10/10 |

## Proyección

- Acumulado actual (1314 avisos) a la media medida: 3.5 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
