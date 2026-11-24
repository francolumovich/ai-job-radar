# ADR 0002: Ollama nativo en Windows; n8n y PostgreSQL en Docker

- **Estado:** Aceptada
- **Fecha:** 2026-11-24

## Contexto

La máquina de desarrollo tiene una GTX 1660 de 6 GB. Para usar la GPU desde un contenedor en Windows hace falta WSL2 con soporte de GPU y el toolkit de NVIDIA, lo que suma configuración y puntos de falla. El MVP empieza con modelos locales.

## Decisión

Ollama corre instalado en Windows y escucha en el puerto 11434. n8n y PostgreSQL corren con Docker Compose, y n8n llega a Ollama por `OLLAMA_BASE_URL` (por defecto `http://host.docker.internal:11434`). El `docker-compose.yml` trae un perfil opcional `ollama` para máquinas sin Ollama nativo.

## Consecuencias

- Ollama usa la GPU sin configuración extra.
- Comprobado el 24/11/2026: el contenedor de n8n llega a Ollama por `host.docker.internal:11434` con la configuración por defecto de Ollama 0.40.18.
- Si en otra máquina no llega, la alternativa es que Ollama escuche en todas las interfaces (`OLLAMA_HOST=0.0.0.0`), con el firewall limitando el acceso a la red local.
- El entorno no es 100 % reproducible con un solo `docker compose up`. El README explica los dos caminos.
