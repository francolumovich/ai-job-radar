# ADR 0010: Claude Haiku 5.5 para leer los avisos, con el modelo local como respaldo

- **Estado:** Aceptada (decisión de Franco)
- **Fecha:** 2026-12-26
- **Actualiza:** [ADR 0005](0005-modelo-configurable.md)

## Contexto

El ADR 0005 dejó el modelo configurable y pidió elegirlo con una comparación medida. La etapa 5 comparó `qwen3:4b` con Claude Haiku 5.5 sobre tres sets etiquetados y casos de inyección ([informe](../../evals/runs/2026-12-26-e5-informe.md)). Con el prompt v4, entre v2 y v3 Haiku acierta el componente de IA en 95 de 100 avisos contra 81, coincide con la rúbrica en 91 contra 87 y resiste mejor la inyección. Al modelo llegan 0 a 2 avisos por día.

## Decisión

- **El radar de Franco usa Haiku 5.5** (`EXTRACTION_PROVIDER=anthropic` en `.env`), con esfuerzo `low`, elegido en el v1.
- **El modelo local queda como respaldo.** Si Claude no da una respuesta válida (sin conexión, sin crédito, rechazo o JSON inválido), el aviso lo lee `qwen3:4b` en la misma corrida. La fila guarda el motivo y el mail avisa. Ese aviso se vuelve a leer con Claude en la corrida siguiente.
- **Quien clona el repo sigue con el modelo local:** sin configurar nada, `EXTRACTION_PROVIDER` vale `ollama` y no hace falta clave ni pagar.
- **La clave vive en una credencial de n8n**, cifrada, y no en las variables del contenedor. La carga Franco. El límite de gasto se pone en la consola de Anthropic.
- **El workflow llama a la API por HTTP**, porque el nodo Code de n8n no puede importar el SDK. Una prueba compara el esquema que manda con el que arma el SDK oficial.

## Consecuencias

- El radar deja de tener costo cero: menos de USD 0,02 por mes con el volumen actual. Volver al modelo local es cambiar una variable.
- El texto de los avisos que pasan las reglas se envía a Anthropic. Son públicos, y el pedido no lleva datos de Franco: sus criterios se aplican después, en el código.
- Ollama tiene que seguir instalado para el respaldo. Si fallan los dos, el aviso queda en error y se reintenta en la corrida siguiente.
- Haiku no acepta temperatura 0: el mismo aviso puede dar una respuesta distinta en otra corrida.
