# Elegibilidad por reglas — 2026-11-27

Reglas de `lib/eligibility.mjs` sobre los campos estructurados de `raw_payload`, contra `evals/labels/eval-set.v2.reference.jsonl` (50 avisos).

## Solo reglas

| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |
|---|---|---|---|---|---|---|
| ashby | 10 | 10 | 100 % | 100 % | 0 | 0 |
| getonboard | 10 | 10 | 100 % | 100 % | 0 | 0 |
| greenhouse | 10 | 10 | 100 % | 100 % | 0 | 0 |
| lever | 10 | 10 | 80 % | 100 % | 0 | 0 |
| weworkremotely | 10 | 10 | 90 % | 100 % | 0 | 0 |
| **Total** | 50 | 50 | 94 % | 100 % | 0 | 0 |

Oficina en Argentina (híbridos o presenciales decididos): 16 de 16.

Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):
- `lever:ryzlabs/c0c4753d-098b-466e-ad15-c02133f58035`: latam → argentina (lever workplaceType remote + country); abierto a Argentina coincide
- `lever:ryzlabs/4a9dffab-061b-4ae6-891b-8a12f4cb5842`: latam → argentina (lever workplaceType remote + country); abierto a Argentina coincide
- `weworkremotely/https://weworkremotely.com/remote-jobs/fin-forward-deployed-engineer`: not_remote → other_country (wwr Anywhere narrowed by country or headquarters line); abierto a Argentina coincide

Sin decidir (quedan para el modelo):

## Lectura

Contra la referencia v2 revisada por Franco, que revisó los 50 avisos y corrigió 2, y con las reglas de Get on Board que leen `location_tenants` y `location_regions`:

- **Las reglas deciden los 50 avisos y aciertan "abierto a Argentina" en los 50**, sin abiertos por error ni abiertos no detectados.
- **Las correcciones de Franco** fueron 2 avisos de Get on Board (Factor IT, Chipax) que la página pública restringe a Perú y Colombia, y a Chile. La API no trae ese texto, solo los ids de país, y ahora las reglas los leen.
- **Cómo se armó el mapeo de ids:** sale de la línea "must reside in…" de las páginas públicas de avisos que no están en el v2. Con eso, el v2 sigue sin haberse usado para escribir las reglas.
- **Las 3 diferencias restantes** no cambian la respuesta sobre Argentina: Ryz Labs (2) y Fin, las mismas de antes.
