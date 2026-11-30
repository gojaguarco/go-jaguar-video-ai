#!/usr/bin/env node
// Marcas de estilos (biblioteca/marcas/<id>/). Salida mínima para gastar pocos tokens.
//   npm run marca -- ver <marca>                    resumen: aspectos con .md, valores de subtítulos y referencias pendientes
//   npm run marca -- nota <marca> <aspecto> "…"     añade lo aprendido de un pedido del usuario a <aspecto>.md (sección "Aprendido del usuario")
//   npm run marca -- sub <marca> clave=valor …      valores exactos de subtítulos (los aplica el botón "Generar subtítulos", sin Claude)
// aspectos: subtitulos | animaciones | transiciones | sonido | edicion
// claves de sub: fuente (Google Font, ej. "Anton") · peso (400–900) · color · activo (color de la palabra que se dice) · contorno · tamano (1 = normal)
//                altura (0–1, 0.8 = abajo) · maxPalabras · mayusculas (true/false) · animacion (karaoke | simple)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BIB = process.env.GOJAGUAR_BIBLIOTECA ?? join(raiz, 'biblioteca')
const ASPECTOS = ['subtitulos', 'animaciones', 'transiciones', 'sonido', 'edicion']
const TITULO = { subtitulos: 'Subtítulos', animaciones: 'Animaciones', transiciones: 'Transiciones', sonido: 'Efectos de sonido', edicion: 'Edición' }
const [cmd, id, ...resto] = process.argv.slice(2)
const fallar = m => { console.error(m); process.exit(1) }
if (!cmd || !id) fallar('uso: marca.mjs ver|nota|sub <marca> …')
const dir = join(BIB, 'marcas', id), mf = join(dir, 'marca.json')
if (!existsSync(mf)) fallar(`No existe la marca "${id}"`)
const marca = JSON.parse(readFileSync(mf, 'utf8'))

if (cmd === 'ver') {
  const def = ASPECTOS.filter(a => existsSync(join(dir, `${a}.md`)))
  console.log(`${marca.nombre} · .md: ${def.join(', ') || 'ninguno'} · subtítulos: ${JSON.stringify(marca.subtitulos ?? {})}`)
  for (const f of marca.fuentes ?? []) console.log(`  ${f.id} ${f.tipo} [${f.aspectos.join(',')}] ${f.tipo === 'video' ? f.nombre : (f.texto ?? '').slice(0, 80)}`)
} else if (cmd === 'nota') {
  const [aspecto, texto] = resto
  if (!ASPECTOS.includes(aspecto) || !texto) fallar('uso: marca.mjs nota <marca> <aspecto> "lo aprendido"')
  const f = join(dir, `${aspecto}.md`)
  let md = existsSync(f) ? readFileSync(f, 'utf8') : `# ${marca.nombre} · ${TITULO[aspecto]}\n`
  if (!md.includes('## Aprendido del usuario')) md = md.trimEnd() + '\n\n## Aprendido del usuario\n'
  md = md.trimEnd() + `\n- ${texto.replace(/\s+/g, ' ').trim()} (${new Date().toISOString().slice(0, 10)})\n`
  writeFileSync(f, md)
  console.log(`${aspecto}.md +1`)
} else if (cmd === 'sub') {
  const num = new Set(['peso', 'tamano', 'altura', 'maxPalabras'])
  marca.subtitulos ??= {}
  for (const kv of resto) {
    const i = kv.indexOf('='); if (i < 1) fallar(`"${kv}": usa clave=valor`)
    const k = kv.slice(0, i), v = kv.slice(i + 1)
    if (v === '') delete marca.subtitulos[k]
    else marca.subtitulos[k] = num.has(k) ? Number(v) : k === 'mayusculas' ? v === 'true' : v
  }
  writeFileSync(mf, JSON.stringify(marca, null, 2))
  console.log('subtitulos: ' + JSON.stringify(marca.subtitulos))
} else fallar('comando: ver | nota | sub')
