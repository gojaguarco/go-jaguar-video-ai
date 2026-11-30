---
name: edicion-inicial
description: Pedido `edicion` (botón "Editar mi video" de Hablando a cámara, o "Crear mi video" de Voz en off): la PRIMERA y única edición automática. Voz, movimiento y color (y en voz en off, las imágenes sobre la voz), mostrando el progreso al usuario, y entrega el video en el editor. Úsala cuando llegue un pedido de tipo edicion.
---

# Edición inicial (pedido `edicion`)

Llega por `npm run vigilar` como `PEDIDO {"tipo":"edicion","slug":…,"tipoVideo":"hablado"|"voz"}`. La app muestra al usuario "Editando tu video" con los pasos de ese tipo; tú los vas marcando y el usuario los lee.

**Lo que NO va aquí (son funciones aparte del editor, las pide el usuario cuando ya le gusta lo que ve):** subtítulos (botón **Subtítulos**, por código) y tomas de apoyo en videos hablados (botón **Tomas de apoyo** → pedido `apoyo`, skill `tomas-apoyo`). Tampoco referencias de video (su lugar lo toma la Marca de estilos). Esto ahorra tiempo y tokens.

- **`hablado`** (Hablando a cámara): la app YA armó la pista principal con el guion revisado (cortes con colchón de 30 ms, paso `guion` hecho). Pasos: `voz` → `movimiento` → `color` → `revision`.
- **`voz`** (Voz en off): la app YA preparó la voz y las tomas (paso `guion`) y pasó la voz a texto con la **alineación por audio** (paso `texto`): palabras con su segundo exacto en `analisis/<voz>.palabras.json` (texto plano en `transcripciones/<voz>.lineas.txt`). La voz está en la línea de tiempo (pista de audio, o principal si era video); formato vertical 1080×1920. Pasos: `voz` → `zonas` → `movimiento` → `color` → `revision`.

## Protocolo (siempre)
1. `npm run solicitud -- <id> en_curso`.
2. Antes de cada paso: `npm run progreso -- <slug> <paso> en_curso "frase corta de lo que haces, para el usuario"`; al acabar: `npm run progreso -- <slug> <paso> hecho "resultado en una frase"` (u `omitido` si no aplica, con el motivo).
   Pasos, en este orden, los del tipo (arriba). No marques pasos que no salen en la pantalla.
3. Al terminar: `npm run solicitud -- <id> hecho`. La app abre el editor y **desde ese momento el proyecto ya no vuelve a las pantallas de creación** (los cambios grandes son por el chat o a mano).
4. Si algo falla: `npm run solicitud -- <id> error "motivo"` (la app ofrece reintentar o volver al guion / a la voz).
5. Vuelve a arrancar `npm run vigilar`.

## Qué hacer en cada paso
Las marcas de estilos no se aplican aquí: se eligen después, en cada función del menú ☰ del editor (ver `.claude/skills/marca-estilos/SKILL.md`).
Abre `http://127.0.0.1:5273/#/editor/<slug>` (`editor.describe()` antes de editar; lotes con `editor.batch`; nada de exportar pruebas).
- **voz**: `set_audio_fx {on:true}` y comprueba con `node scripts/py.mjs scripts/medir-audio.py <archivo>`: sonoridad entre -19 y -14 LUFS, pico ≤ -2 dBFS, el inicio no más bajo que el resto (<1 dB) y nunca saturar (si suena duro, baja el volumen antes que comprimir más).
- **zonas** (solo voz en off): TODO el video es imagen sobre la voz, así que nunca debe quedar negro. Lee `analisis/notas-edicion.json` (lo que el usuario describió) y el texto de la voz. Si subió **tomas** (material con rol apoyo; hoja de contacto en `analisis/apoyo/<toma>/hoja.jpg`, mírala: 1 imagen), cúbrelas a lo largo de la voz en la pista principal (`add_clip`, `volume 0`) cortando en los cambios de idea, con los tiempos de `palabras.json`. Si no hay tomas o no alcanzan, crea lo que pidió con `.claude/skills/ilustraciones/SKILL.md` (2D primero, comandos de una llamada, caché). Reglas: tomas sin texto quemado (`crop`), fondo plano debajo de las cards (guía regla 6), cards 4:5 con 3D si son horizontales.
- **movimiento**: aplica la REGLA DE MOVIMIENTO de `.claude/skills/estilos/SKILL.md` (cambio cada 4–7 s, nunca >8 s igual, énfasis en lo dramático) con el estilo elegido.
- **color**: `scripts/analizar-color.py` por clip → `set_clip_color`, y revisa cuadros antes/después.
- **revision**: `editor.verificar()` y `editor.hoja()` (una imagen; no exportar); tomas con letras, cuadros negros, ningún tramo >8 s igual; corrige. Resume al usuario en el chat qué quedó y recuérdale que **Subtítulos** y **Tomas de apoyo** están en la barra del editor.
