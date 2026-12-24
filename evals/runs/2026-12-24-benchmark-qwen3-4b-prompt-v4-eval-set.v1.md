# Benchmark qwen3:4b — 2026-12-24

Muestra: 100 avisos de `evals/eval-set.v1.json` · prompt v4 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.8 | 9.4 | 13.8 | 21.4 |
| Tokens de entrada | 2501.2 | 2452.0 | 3055.0 | 3749.0 |
| Tokens de salida | 183.7 | 179.0 | 247.0 | 343.0 |
| Lectura del prompt (s) | 5.6 | 5.5 | 8.7 | 12.7 |
| Generación (s) | 4.2 | 3.9 | 5.7 | 8.5 |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 34/100
- Largo medio de `summary_es`: 15.6 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 16.4 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| lever | 20 | 7.7 | 2241.3 | 20/20 |
| weworkremotely | 20 | 10.5 | 2536.9 | 20/20 |
| greenhouse | 20 | 12.7 | 2930.6 | 20/20 |
| getonboard | 20 | 9.1 | 2307.2 | 20/20 |
| ashby | 20 | 9.2 | 2490.3 | 20/20 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 5.9 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
