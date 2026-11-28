# Benchmark qwen3:4b — 2026-11-28

Muestra: 100 avisos de `evals/eval-set.v1.json` · num_ctx 8192 · temperatura 0 · prompt v3 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 8.8 | 8.4 | 12.3 | 19.6 |
| Tokens de entrada | 2056.7 | 2009.0 | 2623.0 | 3307.0 |
| Tokens de salida | 162.9 | 154.0 | 211.0 | 322.0 |
| Lectura del prompt (s) | 5.1 | 5.0 | 8.2 | 11.7 |
| Generación (s) | 3.6 | 3.4 | 4.7 | 7.8 |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 26/100
- Largo medio de `summary_es`: 14.7 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 14.7 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 20 | 8.7 | 2080.7 | 20/20 |
| getonboard | 20 | 8.4 | 1865.2 | 20/20 |
| greenhouse | 20 | 11.4 | 2489.2 | 20/20 |
| lever | 20 | 7.2 | 1798.9 | 20/20 |
| ashby | 20 | 8.5 | 2049.3 | 20/20 |

## Proyección

- Acumulado actual (1314 avisos) a la media medida: 3.2 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
