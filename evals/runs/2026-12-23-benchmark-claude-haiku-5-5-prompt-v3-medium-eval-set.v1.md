# Benchmark claude-haiku-5-5 — 2026-12-23

Muestra: 100 avisos de `evals/eval-set.v1.json` · prompt v3 · esfuerzo medium, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.6 | 1.3 | 2.8 | 4.6 |
| Tokens de entrada | 4416.3 | 4399.0 | 5282.0 | 6421.0 |
| Tokens de salida | 260.6 | 193.0 | 551.0 | 1127.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 41/100
- Largo medio de `summary_es`: 17.3 palabras
- Tiempo total de la muestra: 2.6 min

## Costo

- Por aviso: media USD 0.000335, máximo USD 0.000888
- Total de la corrida, con la llamada de calentamiento: USD 0.0339
- Tokens de entrada leídos de la caché: 263600 de 441625
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| lever | 20 | 1.2 | 3914.4 | 20/20 |
| weworkremotely | 20 | 1.7 | 4478.1 | 20/20 |
| greenhouse | 20 | 1.9 | 5131.4 | 20/20 |
| getonboard | 20 | 1.8 | 4121.4 | 20/20 |
| ashby | 20 | 1.2 | 4436.1 | 20/20 |

## Proyección

- Acumulado actual (2142 avisos) a la media medida: 0.9 h, una sola vez, y USD 0.72 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
