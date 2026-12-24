# Benchmark qwen3:4b — 2026-12-24

Muestra: 50 avisos de `evals/eval-set.v2.json` · prompt v4 · num_ctx 8192 · temperatura 0 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 10.0 | 9.7 | 13.0 | 18.4 |
| Tokens de entrada | 2532.5 | 2489.0 | 3023.0 | 3813.0 |
| Tokens de salida | 185.9 | 187.0 | 242.0 | 258.0 |
| Lectura del prompt (s) | 5.7 | 5.3 | 8.1 | 12.6 |
| Generación (s) | 4.2 | 4.2 | 5.6 | 5.9 |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 20/50
- Largo medio de `summary_es`: 15.4 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 8.3 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 9.8 | 2423.6 | 10/10 |
| greenhouse | 10 | 13.4 | 3051.1 | 10/10 |
| getonboard | 10 | 9.5 | 2401.1 | 10/10 |
| lever | 10 | 8.4 | 2342.5 | 10/10 |
| ashby | 10 | 8.8 | 2444.1 | 10/10 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 6.0 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
