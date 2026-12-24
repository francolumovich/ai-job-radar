# Benchmark qwen3:4b — 2026-12-23

Muestra: 100 avisos de `evals/eval-set.v1.json` · prompt v3 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.0 | 8.4 | 12.3 | 20.0 |
| Tokens de entrada | 2059.2 | 2010.0 | 2613.0 | 3307.0 |
| Tokens de salida | 162.5 | 156.0 | 212.0 | 321.0 |
| Lectura del prompt (s) | 5.3 | 5.1 | 8.3 | 12.0 |
| Generación (s) | 3.6 | 3.4 | 4.7 | 7.8 |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 26/100
- Largo medio de `summary_es`: 14.8 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 14.9 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| lever | 20 | 7.2 | 1799.3 | 20/20 |
| weworkremotely | 20 | 9.4 | 2094.9 | 20/20 |
| greenhouse | 20 | 11.4 | 2488.6 | 20/20 |
| getonboard | 20 | 8.3 | 1865.2 | 20/20 |
| ashby | 20 | 8.5 | 2048.3 | 20/20 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 5.3 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
