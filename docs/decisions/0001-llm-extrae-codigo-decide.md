# ADR 0001: El LLM extrae campos y el código decide

- **Estado:** Aceptada
- **Fecha:** 2026-11-24

## Contexto

Hay que decidir si un aviso vale la pena. Un modelo podría dar directamente un puntaje, pero sería difícil de explicar, de probar y de comparar entre modelos. Además, los modelos locales chicos son menos confiables para juicios compuestos.

## Decisión

El modelo solo completa los campos de `schemas/extraction.schema.json`: modalidad, país admitido, seniority, años pedidos, stack, componente de IA, salario y un resumen. El puntaje y los descartes los calculan reglas en código, a partir de esos campos y de `config/criteria.local.json`.

## Consecuencias

- Cada puntaje se puede explicar campo por campo.
- Las reglas se prueban sin modelo, con casos fijos.
- Las evaluaciones miden la extracción por campo, y comparar modelos no depende de las reglas.
- Cambiar los criterios no exige volver a correr el modelo.
- El modelo no puede "convencerse" de que un aviso es bueno: si extrae mal un campo, el error queda visible en ese campo.
