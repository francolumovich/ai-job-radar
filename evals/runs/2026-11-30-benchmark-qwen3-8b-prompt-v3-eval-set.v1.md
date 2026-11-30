# Benchmark qwen3:8b — 2026-11-30

Muestra: 100 avisos de `evals/eval-set.v1.json` · num_ctx 8192 · temperatura 0 · prompt v3 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 26.8 | 25.8 | 37.5 | 60.3 |
| Tokens de entrada | 2062.7 | 2015.0 | 2629.0 | 3313.0 |
| Tokens de salida | 169.8 | 162.0 | 223.0 | 318.0 |
| Lectura del prompt (s) | 13.0 | 12.5 | 20.2 | 32.2 |
| Generación (s) | 13.7 | 13.2 | 19.1 | 28.0 |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 55/100
- Largo medio de `summary_es`: 15.4 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 44.6 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 20 | 29.3 | 2086.7 | 20/20 |
| getonboard | 20 | 24.7 | 1871.2 | 20/20 |
| greenhouse | 20 | 31.6 | 2495.2 | 20/20 |
| lever | 20 | 21.8 | 1804.9 | 20/20 |
| ashby | 20 | 26.4 | 2055.3 | 20/20 |

## Proyección

- Acumulado actual (1314 avisos) a la media medida: 9.8 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
