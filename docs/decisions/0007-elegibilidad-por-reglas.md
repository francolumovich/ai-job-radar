# ADR 0007: La elegibilidad sale de reglas sobre los campos de la fuente; el modelo, solo si no alcanzan

- **Estado:** Aceptada
- **Fecha:** 2026-11-27

## Contexto

Contra la referencia revisada, `qwen3:4b` acierta la elegibilidad en ~40 % de los avisos y marca como abiertos a Argentina 34–37 de 84 que no lo están, con los dos prompts. Para el radar es el peor error, porque recomendaría postularse a avisos cerrados. Las fuentes ya traen el dato en campos estructurados ([ADR 0006](0006-registro-original-y-sin-remotive.md)).

## Decisión

- `lib/eligibility.mjs` calcula `modality`, `remote_eligibility`, `eligible_from_argentina` y los países de la oficina a partir de `raw_payload`, con reglas por fuente:
  - Ashby y Lever: `workplaceType` y países;
  - Get on Board: `remote_modality` y `countries`;
  - Greenhouse: el nombre de la ubicación;
  - We Work Remotely: `region`, `country` y la línea "Headquarters" que la fuente genera.
- Si las reglas no alcanzan (`decided: false`), se usa la respuesta del modelo. Una decisión con `confidence: 'low'` se muestra como "revisar el aviso".
- Las reglas tienen pruebas propias (`node --test "lib/*.test.mjs"`) con registros sintéticos, y se miden contra las etiquetas con `scripts/eval-rules.mjs`.

## Consecuencias

- Sobre el set v1, las reglas deciden 96 de 100 y no abren por error ningún aviso; combinadas con el modelo, los abiertos por error bajan a 0–1 de 84. Como se escribieron mirando ese set, la cifra sin sesgo sale de un set nuevo.
- El modelo deja de ser la fuente de la elegibilidad. En el esquema, el campo puede seguir para los avisos sin datos estructurados, o reducirse en el prompt v3.
- n8n no importa módulos en un nodo Code. Al integrarlo, la lógica se copia en el workflow de extracción, y una prueba compara esa copia con `lib/`.
- **Actualización del 27/11:** Get on Board limita los remotos con `location_tenants` y `location_regions`, que se leen como países y regiones. Los ids se identificaron con la línea "must reside in…" de las páginas públicas. Con eso, las reglas deciden 100 de 100 en el v1 y 50 de 50 en el v2 revisado, sin abiertos por error. Si aparece un id nuevo, el aviso queda sin decidir hasta agregarlo a `GETONBOARD_TENANTS` o `GETONBOARD_REGIONS`.
