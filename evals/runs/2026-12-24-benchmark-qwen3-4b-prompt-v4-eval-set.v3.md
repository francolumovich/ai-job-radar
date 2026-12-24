# Benchmark qwen3:4b — 2026-12-24

Muestra: 50 avisos de `evals/eval-set.v3.json` · prompt v4 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.4 | 9.5 | 12.1 | 13.5 |
| Tokens de entrada | 2375.2 | 2425.0 | 2869.0 | 3168.0 |
| Tokens de salida | 200.7 | 199.0 | 246.0 | 302.0 |
| Lectura del prompt (s) | 4.9 | 5.3 | 7.4 | 9.2 |
| Generación (s) | 4.5 | 4.4 | 5.7 | 6.7 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 16/50
- Largo medio de `summary_es`: 14.8 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 7.8 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| greenhouse | 7 | 12.1 | 2723.7 | 7/7 |
| weworkremotely | 9 | 9.6 | 2462.3 | 9/9 |
| getonboard | 19 | 8.1 | 2123.9 | 19/19 |
| ashby | 11 | 10.2 | 2566.9 | 11/11 |
| lever | 4 | 8.2 | 2235.5 | 4/4 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 5.6 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
