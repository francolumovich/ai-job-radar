# Benchmark claude-haiku-5-5 — 2026-12-23

Muestra: 50 avisos de `evals/eval-set.v2.json` · prompt v3 · esfuerzo low, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.4 | 1.3 | 1.8 | 2.2 |
| Tokens de entrada | 4477.0 | 4415.0 | 5238.0 | 6750.0 |
| Tokens de salida | 203.6 | 212.0 | 265.0 | 301.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 25/50
- Largo medio de `summary_es`: 16.5 palabras
- Tiempo total de la muestra: 1.1 min

## Costo

- Por aviso: media USD 0.000312, máximo USD 0.000577
- Total de la corrida, con la llamada de calentamiento: USD 0.0157
- Tokens de entrada leídos de la caché: 131800 de 223848
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 1.4 | 4274.8 | 10/10 |
| greenhouse | 10 | 1.5 | 5379.8 | 10/10 |
| getonboard | 10 | 1.5 | 4244.5 | 10/10 |
| lever | 10 | 1.2 | 4114.0 | 10/10 |
| ashby | 10 | 1.3 | 4371.7 | 10/10 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 0.8 h, una sola vez, y USD 0.67 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
