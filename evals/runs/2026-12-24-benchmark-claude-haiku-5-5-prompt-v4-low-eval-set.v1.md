# Benchmark claude-haiku-5-5 — 2026-12-24

Muestra: 100 avisos de `evals/eval-set.v1.json` · prompt v4 · esfuerzo low, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir.

## Descripción completa

| Métrica | Media | p50 | p90 | Máx |
|---|---|---|---|---|
| Tiempo por aviso (s) | 1.7 | 1.7 | 2.0 | 2.4 |
| Tokens de entrada | 5667.3 | 5650.0 | 6533.0 | 7672.0 |
| Tokens de salida | 212.8 | 207.0 | 279.0 | 389.0 |
| Lectura del prompt (s) | - | - | - | - |
| Generación (s) | - | - | - | - |

- JSON válido según el esquema: 100/100
- `seniority: unknown`: 42/100
- Largo medio de `summary_es`: 16.1 palabras
- Tiempo total de la muestra: 2.8 min

## Costo

- Por aviso: media USD 0.000323, máximo USD 0.000603
- Total de la corrida, con la llamada de calentamiento: USD 0.0329
- Tokens de entrada leídos de la caché: 388700 de 566725
- Precio usado, verificado el 2026-12-23: USD 0.1 por millón de tokens de entrada, 0.5 de salida, 0.125 al escribir la caché y 0.01 al leerla

## Por fuente

| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |
|---|---|---|---|---|
| lever | 20 | 1.5 | 5165.4 | 20/20 |
| weworkremotely | 20 | 1.8 | 5729.1 | 20/20 |
| greenhouse | 20 | 1.9 | 6382.4 | 20/20 |
| getonboard | 20 | 1.8 | 5372.4 | 20/20 |
| ashby | 20 | 1.5 | 5687.1 | 20/20 |

## Proyección

- Acumulado actual (2162 avisos) a la media medida: 1.0 h, una sola vez, y USD 0.70 si todos pasaran por el modelo.
- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.
