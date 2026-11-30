---
name: marca-estilos
description: Pedido `marca` (panel "Marca de estilos" del editor): el usuario le enseña a una marca (ej. NIKE) su estilo con un video de referencia o un texto, para uno o varios aspectos (subtítulos, animaciones, transiciones, efectos de sonido, edición). Aprendes y escribes un .md corto por aspecto. También explica cómo USAR y AFIANZAR una marca al editar.
---

# Marca de estilos

Una marca vive en `biblioteca/marcas/<id>/`:
- `marca.json`: nombre, `fuentes` (referencias) y `subtitulos` = valores EXACTOS que el botón "Generar subtítulos" aplica por código (sin ti).
- `<aspecto>.md` (`subtitulos`, `animaciones`, `transiciones`, `sonido`, `edicion`): lo que tú escribes. **Corto (≤ 25 líneas), solo reglas accionables** con números (s, %, px, colores hex), sin relleno. Es lo que leerás cada vez que edites con esa marca: cada línea de más cuesta tokens en TODOS los videos futuros.
- `fuentes/<fid>/hoja.jpg`: hoja de contacto por escenas del video de referencia (la app la genera sola).

Resumen en una llamada: `npm run marca -- ver <id>`.

## Pedido `marca` (aprender de una referencia)
Llega por `npm run vigilar` como `PEDIDO {"tipo":"marca","marca":"<id>","fuente":"<fid>","aspectos":[…]}`.
1. `npm run solicitud -- <id-pedido> en_curso`.
2. Lee la fuente en `marca.json` (`ruta` si es video, `texto` si es descripción) y el `.md` actual de cada aspecto pedido (si existe).
3. **Video** — mira lo mínimo:
   - Siempre: `fuentes/<fid>/hoja.jpg` (1 imagen; si aún no existe, espera unos segundos). `escenas.json` da los cortes: ritmo de edición y duración media de plano salen de ahí sin mirar más.
   - `subtitulos`: una hoja de 6–8 cuadros donde haya texto (`ffmpeg … -vf "fps=…,scale=360:-2,tile=4x2"` sobre 2–3 s con subtítulos) para ver fuente, peso, mayúsculas, colores, contorno, posición y cuántas palabras salen a la vez. Fija los valores con `npm run marca -- sub <id> fuente="Anton" peso=800 color=#ffffff activo=#c6ff00 contorno=#000000 tamano=1.1 altura=0.75 maxPalabras=3 mayusculas=true animacion=karaoke` (fuente = nombre exacto de Google Fonts; tamano 1 = normal; altura 0–1, 0,8 = abajo; animacion `karaoke` resalta la palabra que se dice, `simple` no).
   - `transiciones` / `animaciones`: una tira de 4–6 cuadros alrededor de 2–3 cortes de `escenas.json` (antes/durante/después) para ver el tipo (corte seco, zoom, deslizamiento, flash, giro), su duración y los gráficos que entran.
   - `sonido`: no lo oyes: mide con ffmpeg (`silencedetect`, `astats` o `ebur128` por tramos) si hay golpes de audio en los cortes, música de fondo y su nivel respecto a la voz. Escribe lo que es medible y dilo así.
   - `edicion`: ritmo (s por plano), zooms, cambios de plano, color/contraste (`node scripts/py.mjs scripts/analizar-color.py`), uso de B-roll.
   - **Texto**: conviértelo en reglas; si trae valores de subtítulos, fíjalos también con `marca -- sub`.
4. Escribe/actualiza cada `<aspecto>.md` (fusiona con lo que ya había; si algo contradice, gana lo nuevo y quita lo viejo). Formato:
   ```
   # <Marca> · <Aspecto>
   ## Reglas
   - …
   ## Evitar
   - …
   ## Aprendido del usuario
   - … (lo añade `marca -- nota`; consérvalo)
   ```
5. `npm run solicitud -- <id-pedido> hecho` (la app muestra "aprendida") y vuelve a arrancar `npm run vigilar`. Si no se pudo (video que no abre, etc.): `error "motivo"`.

## Usar una marca al editar
La marca se elige **por función** al generar (subtítulos, transiciones, animaciones, efectos): un video puede mezclar marcas. Lo generado guarda cuál usó en `props.marca`. `proyecto.json → marca` es solo la preselección (la última elegida en ese video).
Al generar o cambiar algo de un aspecto, lee **solo** el `.md` de ese aspecto de la marca elegida (no los demás). Si no tiene `.md`, usa los estilos generales (`.claude/skills/estilos/`).

## Afianzar el estilo (aprende de cada cambio)
Cuando el usuario te pide un cambio en algo generado con una marca (mira su `props.marca`) (“los subtítulos más grandes”, “transiciones más rápidas”), además de hacerlo:
- `npm run marca -- nota <id> <aspecto> "regla corta y concreta"` (en ESA marca, no en la preselección) (ej. `"subtítulos un 15 % más grandes que el valor base"`).
- Si es un valor de subtítulos, actualízalo también con `npm run marca -- sub <id> clave=valor` para que la próxima vez salga bien solo.
- Si una nota nueva contradice una regla del `.md`, corrige la regla (no acumules contradicciones). Cuando "Aprendido del usuario" pase de ~10 líneas, fúndelo en "Reglas".
