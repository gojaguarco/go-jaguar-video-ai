---
name: tomas-apoyo
description: Pedido `apoyo` (botón "Tomas de apoyo" del editor). El usuario eligió videos o imágenes y tú los ubicas en la línea de tiempo donde encajan con lo que se dice. Úsala cuando llegue un pedido de tipo apoyo.
---

# Tomas de apoyo (pedido `apoyo`)

Llega por `npm run vigilar` como `PEDIDO {"tipo":"apoyo","slug":…,"tomas":["<nombre>",…]}`. El proyecto ya está en el **editor**: la app enlazó los archivos, los importó a Medios (assets con `name` = cada nombre de `tomas`) y guardó. El botón del editor dice "Claude ubica tus tomas…" hasta que marques el pedido.

## Protocolo
1. `npm run solicitud -- <id> en_curso`.
2. **Mira cada toma con UNA imagen**: `analisis/apoyo/<toma>/hoja.jpg` (hoja de contacto por escenas; si aún no existe, espera unos segundos: se genera al subirla). Escribe en `analisis/apoyo/<toma>.json` → `descripcion` (una frase: qué muestra y qué escenas sirven).
3. **Qué se dice y cuándo**: `editor.describe('corto')` y el texto de la voz (`analisis/guion-texto.txt` si es hablado; `transcripciones/<voz>.lineas.txt` si es voz en off). Para el segundo exacto usa SIEMPRE la alineación por audio (`analisis/<stem>.palabras.json`; si falta, `node scripts/py.mjs --alinear scripts/alinear-palabras.py …`, guía 14), nunca los tiempos crudos de Whisper, y pásalos a la línea de tiempo según los cortes.
4. **Ubícalas** en el editor abierto (`http://127.0.0.1:5273/#/editor/<slug>`), en UN `editor.batch`: cada toma sobre la frase que ilustra, 2–5 s, entrando en el inicio de una palabra y saliendo en una pausa; `add_overlay` con `volume 0`. Reglas de la guía 07: tomas horizontales en vertical como CARD 4:5 con máscara y entrada/salida 3D, fondo plano debajo, sin texto quemado (`crop`). No tapes el gancho (primeros 2–3 s) ni dos tomas seguidas iguales. Si una toma no encaja con nada, no la fuerces: dilo.
5. Revisa con `editor.verificar()` y `editor.hoja()` (una imagen, no exportes). `npm run solicitud -- <id> hecho` y vuelve a arrancar `npm run vigilar`.
6. Al usuario, en el chat y en corto: dónde quedó cada toma (segundo y frase) y cuáles no usaste y por qué.

Si algo falla: `npm run solicitud -- <id> error "motivo"` (el editor se lo muestra al usuario).
