# Benchmark claude-haiku-5-5 — 2026-12-23

Muestra: 50 avisos de `evals/eval-set.v3.json` · prompt v3 · esfuerzo low, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.4 | 1.3 | 1.7 | 2.3 |
| Tokens de entrada | 4226.2 | 4212.0 | 5031.0 | 5474.0 |
| Tokens de salida | 213.7 | 211.0 | 282.0 | 323.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 33/50
- Largo medio de `summary_es`: 17.6 palabras
- Tiempo total de la muestra: 1.1 min

## Costo

- Por aviso: media USD 0.000292, máximo USD 0.000430
- Total de la corrida, con la llamada de calentamiento: USD 0.0147
- Tokens de entrada leídos de la caché: 131800 de 211310
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| greenhouse | 7 | 1.5 | 4777.0 | 7/7 |
| weworkremotely | 9 | 1.5 | 4360.4 | 9/9 |
| getonboard | 19 | 1.3 | 3787.1 | 19/19 |
| ashby | 11 | 1.3 | 4605.4 | 11/11 |
| lever | 4 | 1.2 | 4003.3 | 4/4 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 0.8 h, una sola vez, y USD 0.63 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
