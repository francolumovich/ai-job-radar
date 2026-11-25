# Benchmark qwen3:4b — 2026-11-25

Muestra: 100 avisos de `evals/benchmark-sample.json` · num_ctx 8192 · temperatura 0 · prompt v2 · think false.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 8.3 | 7.8 | 11.6 | 18.0 |
| Tokens de entrada | 2050.5 | 1983.0 | 2637.0 | 3349.0 |
| Tokens de salida | 157.9 | 153.0 | 200.0 | 274.0 |
| Lectura del prompt (s) | 4.9 | 4.7 | 7.7 | 11.6 |
| Generación (s) | 3.4 | 3.3 | 4.3 | 6.3 |

- JSON válido según el esquema: 100/100
- Contradicciones modalidad/elegibilidad (remote + not_remote, o hybrid/onsite + elegibilidad remota): 17/100
- `seniority: unknown`: 7/100
- Largo medio de `summary_es`: 15.8 palabras
- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): 0
- Entradas que llegaron al límite de 8192: 0
- Tiempo total de la muestra: 13.9 min

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| remotive | 15 | 7.4 | 1887.0 | 15/15 |
| weworkremotely | 17 | 9.0 | 2108.4 | 17/17 |
| getonboard | 17 | 8.0 | 1917.0 | 17/17 |
| greenhouse | 17 | 10.6 | 2484.5 | 17/17 |
| lever | 17 | 7.1 | 1875.6 | 17/17 |
| ashby | 17 | 7.7 | 2011.4 | 17/17 |

## Proyección

- Acumulado actual (1324 avisos) a la media medida: 3.1 h, una sola vez.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
