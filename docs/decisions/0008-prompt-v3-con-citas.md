# ADR 0008: Prompt v3 con citas, y el código decide seniority, años e IA

- **Estado:** Aceptada
- **Fecha:** 2026-11-28

## Contexto

Con la elegibilidad resuelta por reglas ([ADR 0007](0007-elegibilidad-por-reglas.md)), los errores que más pesan en el puntaje son la seniority, porque "Senior o superior" descarta, y el componente de IA, que suma hasta 3 puntos. Contra la referencia v1, `qwen3:4b` acertaba la seniority en ~55 % (v2 inventa nivel medio) y la IA en ~74 %.

## Decisión

- **Esquema y prompt v3** (`schemas/extraction.v3.schema.json`, `prompts/extraction.v3.system.md`):
  - sin campos de ubicación;
  - cada juicio lleva una cita del aviso: `seniority_evidence`, `ai_evidence` y `ai_tools_evidence`;
  - se suma `ai_tools_required`.
- **`lib/extraction-rules.mjs`** decide los campos finales:
  - **seniority:** del título; si no, del nivel estructurado de Get on Board; si no, de la cita del modelo, que el código vuelve a leer, y solo si dice semi senior, intermedio o junior;
  - **IA y herramientas de IA:** cuentan solo si la cita aparece en el aviso, y una cita sobre usar herramientas no cuenta como construir con IA;
  - **años:** un 0 se lee como "no lo dice".
- Las pruebas de `lib/extraction-rules.test.mjs` cubren estas reglas con avisos sintéticos.

## Consecuencias

- **Contra la referencia v1:**
  - seniority 99 %, años 95 %, IA 87 % y herramientas de IA 95 %;
  - el tiempo por aviso no cambia (8,8 s).
- Las reglas se ajustaron mirando el v1. Falta medir seniority, años e IA en un set que no se haya usado para ajustarlas.
- **Lo que queda en manos del modelo:** el stack, el salario, el resumen y las citas. Si la cita es falsa o no alcanza, el campo queda en `unknown` o `false` en lugar de inventarse.
