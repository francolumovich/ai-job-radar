# qwen3:4b contra qwen3:8b — prompt v3 — 2026-11-30

Mismos avisos, mismo prompt v3, `num_ctx` 8192, sin recorte, temperatura 0. GPU GTX 1660 de 6 GB: el 8B no entra entero y reparte entre CPU y GPU.

Detalle: benchmarks [8B v1](2026-11-30-benchmark-qwen3-8b-prompt-v3-eval-set.v1.md), [8B v2](2026-11-30-benchmark-qwen3-8b-prompt-v3-eval-set.v2.md); campos [v1 con reglas](2026-11-30-eval-4b-vs-8b-v1-rules.md), [v2 con reglas](2026-11-30-eval-4b-vs-8b-v2-rules.md), [v2 solo modelo](2026-11-30-eval-4b-vs-8b-v2-model-only.md); decisiones [4B v1](2026-11-30-scoring-4b-v1.md), [4B v2](2026-11-30-scoring-4b-v2.md), [8B v1](2026-11-30-scoring-8b-v1.md), [8B v2](2026-11-30-scoring-8b-v2.md).

## Tiempo

| Set | 4B | 8B |
|---|---|---|
| v1 (100) | 8,8 s por aviso | 26,8 s (×3,0) |
| v2 (50) | 9,6 s | 24,3 s (×2,5) |

JSON válido: 100 % en los dos.

## Calidad en el set de validación (v2, 50 avisos)

| Campo | 4B solo | 8B solo | 4B + reglas | 8B + reglas |
|---|---|---|---|---|
| `seniority` | 70 % | **84 %** | 94 % | 94 % |
| `years_required` | 90 % | 92 % | 96 % | 98 % |
| `ai_component` | 54 % | 54 % | 74 % | 74 % |
| `ai_tools_required` | **92 %** | 84 % | 94 % | 92 % |

Decisión final contra la rúbrica (descartar, postular, revisar, saltear):

| Set | 4B | 8B |
|---|---|---|
| v1 | 100 de 100 | 99 de 100 |
| v2 | 50 de 50 | 49 de 50 |

Las dos diferencias del 8B son avisos para postular según la rúbrica (Ritual, en v1 y en v2) que el 8B dejó afuera porque no marcó el componente de IA.

## Lectura

1. **Solo, el 8B entiende mejor la seniority** (84 contra 70 %), pero las reglas ya toman la seniority del título y de la fuente, así que esa ventaja desaparece en el pipeline.
2. **Con reglas, los dos quedan empatados** en todos los campos (diferencias de 1 aviso) y el 8B pierde 2 avisos para postular sobre 8.
3. **El 8B tarda entre 2,5 y 3 veces más** en esta GPU.
4. **Se queda el 4B.** El componente de IA (74 %) no mejora con más parámetros: el problema está en el criterio y el prompt, no en el tamaño del modelo.

**Sesgo a tener en cuenta:** las reglas y el prompt v3 se ajustaron mirando salidas del 4B sobre el v1, lo que puede favorecerlo. En el v2 no se ajustó nada, y ahí el resultado es el mismo. Son pocos positivos (8 avisos para postular entre los dos sets), así que las diferencias en decisiones son indicativas.
