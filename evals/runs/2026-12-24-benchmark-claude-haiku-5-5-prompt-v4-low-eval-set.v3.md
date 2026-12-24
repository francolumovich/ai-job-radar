# Benchmark claude-haiku-5-5 — 2026-12-24

Muestra: 50 avisos de `evals/eval-set.v3.json` · prompt v4 · esfuerzo low, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.8 | 1.8 | 2.2 | 2.3 |
| Tokens de entrada | 5477.2 | 5463.0 | 6282.0 | 6725.0 |
| Tokens de salida | 232.5 | 229.0 | 303.0 | 359.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 32/50
- Largo medio de `summary_es`: 16.6 palabras
- Tiempo total de la muestra: 1.5 min

## Costo

- Por aviso: media USD 0.000314, máximo USD 0.000473
- Total de la corrida, con la llamada de calentamiento: USD 0.0163
- Tokens de entrada leídos de la caché: 194350 de 273860
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| greenhouse | 7 | 2.1 | 6028.0 | 7/7 |
| weworkremotely | 9 | 1.7 | 5611.4 | 9/9 |
| getonboard | 19 | 1.7 | 5038.1 | 19/19 |
| ashby | 11 | 1.7 | 5856.4 | 11/11 |
| lever | 4 | 1.6 | 5254.3 | 4/4 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 1.1 h, una sola vez, y USD 0.68 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
