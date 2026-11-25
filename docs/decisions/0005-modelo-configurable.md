# ADR 0005: Modelo configurable — local por defecto, API opcional

- **Estado:** Aceptada
- **Fecha:** 2026-11-25

## Contexto

Franco quiere que el proyecto funcione con **costo cero** y que se pueda usar un modelo por API **cambiando solo la configuración**. Elegir el modelo tiene que depender de una comparación de calidad, velocidad y precio medida con el set de evaluación de E5, no solo del precio.

## Decisión

- El proveedor y el modelo de extracción se eligen por configuración (`.env`): `EXTRACTION_PROVIDER` = `ollama` (por defecto) | `anthropic` | `gemini`, más el modelo y la clave cuando corresponda.
- El resto del sistema no cambia: el mismo esquema (`schemas/extraction.schema.json`), el mismo prompt y la misma validación de la respuesta. Cada proveedor se adapta solo en la llamada: cómo pide la salida con esquema y cómo informa tokens y tiempos.
- Cada extracción guarda proveedor, modelo, versión del prompt, tokens y tiempo, para poder compararlos.

## Opciones por API relevadas (25/11/2026)

| Opción | Precio por millón de tokens (entrada / salida) | Gratis | Notas |
|---|---|---|---|
| **Claude Haiku 5.5** (`claude-haiku-5-5`) | USD 0,10 / 0,50 | No | El más barato de los pagos. Se usa con la API de Anthropic y su SDK |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | USD 0,30 / 2,50 | Sí | En el plan gratuito, Google puede usar el contenido para mejorar sus productos y lo pueden leer revisores humanos. Los límites gratuitos no figuran en la documentación (dependen del proyecto) |
| Gemini 3.8 Flash (`gemini-3.8-flash`) | USD 0,75 / 3,75 hasta el 31/12/2026; el doble desde 2027 | Sí | Mismas condiciones del plan gratuito |

Fuentes: tabla de modelos de la API de Anthropic, y las páginas de precios, límites, términos y regiones de Google AI Studio leídas el 25/11/2026. Argentina figura entre las regiones habilitadas para Gemini. Falta comprobar que los modelos Flash acepten salida con esquema JSON: la documentación lo muestra con otro modelo.

**Estimación** (no medida): procesar el acumulado de ~1.300 avisos, con ~2.500 tokens de entrada y ~300 de salida cada uno, costaría unos USD 0,50 con Haiku 5.5 y unos USD 2 con Flash-Lite pago. Los avisos nuevos de cada día cuestan centavos.

## Consecuencias

- El proyecto corre completo sin pagar nada, y la opción por API queda como mejora medible.
- E5 compara `qwen3:4b`, `qwen3:8b` y al menos un modelo por API (Haiku 5.5 en primer lugar) con el mismo set: aciertos por campo, tiempo y costo por aviso. Correr un modelo pago requiere aprobar antes el presupuesto.
- Al plan gratuito de Gemini nunca se le mandan datos personales. El prompt no los tiene, porque los criterios de Franco están en el código.
- Las claves de API las crea Franco y van en `.env`, que no se commitea.
