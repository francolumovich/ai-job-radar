# Benchmark qwen3:4b — 2026-12-23

Muestra: 50 avisos de `evals/eval-set.v3.json` · prompt v3 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 8.8 | 9.0 | 11.5 | 13.3 |
| Tokens de entrada | 1933.2 | 1983.0 | 2427.0 | 2726.0 |
| Tokens de salida | 185.7 | 189.0 | 234.0 | 253.0 |
| Lectura del prompt (s) | 4.7 | 5.0 | 7.1 | 8.8 |
| Generación (s) | 4.1 | 4.2 | 5.2 | 5.5 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 14/50
- Largo medio de `summary_es`: 14.7 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 7.3 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| greenhouse | 7 | 11.2 | 2281.7 | 7/7 |
| weworkremotely | 9 | 9.4 | 2020.3 | 9/9 |
| getonboard | 19 | 7.5 | 1681.9 | 19/19 |
| ashby | 11 | 9.5 | 2124.9 | 11/11 |
| lever | 4 | 7.6 | 1793.5 | 4/4 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 5.2 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
