# Comparación prompt v1 contra v2 — qwen3:4b — 2026-11-25

Mismos 100 avisos (`evals/benchmark-sample.json`), `num_ctx` 8192, sin recorte, temperatura 0. Detalle en [v1](2026-11-25-benchmark-qwen3-4b.md) y [v2](2026-11-25-benchmark-qwen3-4b-prompt-v2.md).

| Métrica | v1 | v2 |
|---|---|---|
| Tiempo por aviso | 9,40 s | **8,32 s** (−11 %) |
| Tokens de entrada | 1.757 | 2.051 (+17 %, por las descripciones del esquema) |
| Tokens de salida | 219 | **158** (−28 %) |
| Lectura del prompt | 4,70 s | 4,89 s |
| Generación | 4,62 s | **3,37 s** |
| JSON válido | 100/100 | 100/100 |
| `summary_es` (palabras) | 46,7 | **15,8** |
| `seniority: unknown` | 39 | **7** |
| Contradicciones modalidad/elegibilidad | **12** | 17 |

Distribución de `remote_eligibility`:
- **v1:** global 48, not_remote 35, latam 9, argentina 5, other_country 3.
- **v2:** not_remote 33, latam 33, global 23, argentina 10, other_country 1.

Campos que cambian entre v1 y v2: `remote_eligibility` 40/100, `seniority` 43/100, `years_required` 17/100, `ai_component` 3/100, `modality` 2/100.

## Lectura

1. **v2 es más rápida porque genera menos,** no porque reutilice el mensaje de sistema: la lectura del prompt no bajó. Ollama no aprovechó el prefijo fijo entre avisos distintos. Queda para investigar, porque se esperaba ese ahorro.
2. **v2 tiene un sesgo hacia `latam`.** Revisión manual de 14 avisos en los que v1 y v2 difieren, comparando con la ubicación que el propio aviso declara:
   - v2 marcó `latam` o `argentina` en avisos que dicen "Anywhere in the World", "USA, Canada" o "USA Only";
   - casi nunca usa `other_country`: los remotos restringidos a otro país los marca `not_remote`;
   - v1 también se equivoca: "Worldwide" quedó `not_remote` y un híbrido en Perú quedó `other_country`.

   La hipótesis es que nombrar los términos latinoamericanos en las instrucciones empuja la elegibilidad hacia `latam`.
3. **La baja de `seniority: unknown` (39 → 7) puede ser mejora o invención:** sin etiquetas no se distingue. `mid` pasó de 17 a 41 y `junior` de 3 a 11.
4. **Las contradicciones empeoraron** (12 → 17). La nueva combinación es híbrido + `latam`/`argentina`.

## Conclusión

Con 100 avisos sin etiquetar se pueden comparar tiempos y consistencia interna, pero **no se puede decidir qué versión acierta más**. Hace falta adelantar una parte del set etiquetado de E5. Además, para las fuentes que ya traen la modalidad en datos estructurados, la elegibilidad se puede **calcular en código** y no pedírsela al modelo:
- We Work Remotely: `region`;
- Get on Board: `remote_modality` y `countries`;
- Lever: `workplaceType` y `country`;
- Ashby: `workplaceType` y la dirección.
