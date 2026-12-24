# Benchmark claude-haiku-5-5 — 2026-12-24

Muestra: 50 avisos de `evals/eval-set.v2.json` · prompt v4 · esfuerzo low, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.8 | 1.7 | 2.1 | 4.9 |
| Tokens de entrada | 5728.0 | 5666.0 | 6489.0 | 8001.0 |
| Tokens de salida | 232.2 | 218.0 | 309.0 | 834.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 50/50
- `seniority: unknown`: 25/50
- Largo medio de `summary_es`: 16.0 palabras
- Tiempo total de la muestra: 1.5 min

## Costo

- Por aviso: media USD 0.000339, máximo USD 0.000627
- Total de la corrida, con la llamada de calentamiento: USD 0.0175
- Tokens de entrada leídos de la caché: 194350 de 286398
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| weworkremotely | 10 | 1.7 | 5525.8 | 10/10 |
| greenhouse | 10 | 1.8 | 6630.8 | 10/10 |
| getonboard | 10 | 2.2 | 5495.5 | 10/10 |
| lever | 10 | 1.5 | 5365.0 | 10/10 |
| ashby | 10 | 1.5 | 5622.7 | 10/10 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 1.1 h, una sola vez, y USD 0.73 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
