# Benchmark qwen3:4b — 2026-12-23

Muestra: 50 avisos de `evals/eval-set.v2.json` · prompt v3 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 9.6 | 9.1 | 13.5 | 22.3 |
| Tokens de entrada | 2090.5 | 2047.0 | 2581.0 | 3371.0 |
| Tokens de salida | 171.1 | 165.0 | 230.0 | 288.0 |
| Lectura del prompt (s) | 5.7 | 5.1 | 8.4 | 17.2 |
| Generación (s) | 3.8 | 3.7 | 5.1 | 6.5 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 14/50
- Largo medio de `summary_es`: 14.9 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 8.0 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 8.9 | 1981.6 | 10/10 |
| greenhouse | 10 | 12.7 | 2609.1 | 10/10 |
| getonboard | 10 | 10.3 | 1959.1 | 10/10 |
| lever | 10 | 7.8 | 1900.5 | 10/10 |
| ashby | 10 | 8.1 | 2002.1 | 10/10 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 5.7 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
