# Benchmark qwen3:8b — 2026-11-30

Muestra: 50 avisos de `evals/eval-set.v2.json` · num_ctx 8192 · temperatura 0 · prompt v3 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 24.3 | 23.5 | 33.3 | 46.7 |
| Tokens de entrada | 2094.3 | 2052.0 | 2587.0 | 3377.0 |
| Tokens de salida | 167.5 | 168.0 | 219.0 | 238.0 |
| Lectura del prompt (s) | 10.8 | 9.9 | 17.1 | 26.9 |
| Generación (s) | 13.4 | 13.8 | 17.8 | 19.7 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 30/50
- Largo medio de `summary_es`: 14.9 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 20.3 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 27.5 | 1976.2 | 10/10 |
| getonboard | 10 | 24.6 | 1965.1 | 10/10 |
| greenhouse | 10 | 29.9 | 2615.7 | 10/10 |
| lever | 10 | 19.6 | 1907.0 | 10/10 |
| ashby | 10 | 20.0 | 2007.7 | 10/10 |

## Proyección

- Acumulado actual (1314 avisos) a la media medida: 8.9 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
