import { ico } from './icons'
import { confirmar } from './ui'
import { renderFases } from './fases'
import { api, fmtDur, fmtSize, subir, type ArchivoInfo, type Miniatura, type Tipo, type TipoVideo, type ProyectoInfo, type ProyectoResumen, type Trabajo } from './api'

const root = () => document.getElementById('shell')!
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const VIDEO = /\.(mp4|mov|m4v|mkv|webm|avi)$/i
const MATERIAL = /\.(mp4|mov|m4v|mkv|webm|avi|mp3|wav|m4a|aac|flac|ogg|aiff?|jpe?g|png|webp|heic|gif|bmp|tiff?)$/i
const go = (hash: string) => { location.hash = hash }
const BRAND = '<a class="brand" href="#/"><img src="/logo.svg" alt="Go Jaguar" /><span>Video AI</span></a>'

// --- tarjetas con miniatura reproducible -------------------------------------------------------------
const thumb = (pv: Miniatura, tipo: Tipo = 'video') => tipo === 'audio'
  ? `<div class="aud">${pv.poster ? `<img src="/${pv.poster}" alt="">` : ''}${pv.audio ? `<audio src="/${pv.audio}" controls preload="none"></audio>` : '<span class="ph-t">Preparando audio…</span>'}</div>`
  : tipo === 'imagen'
    ? (pv.poster ? `<img src="/${pv.poster}" alt="">` : '<div class="ph"><span>Preparando miniatura…</span></div>')
    : pv.video
      ? `<video src="/${pv.video}" ${pv.poster ? `poster="/${pv.poster}"` : ''} controls preload="none" playsinline></video>`
      : `<div class="ph">${pv.poster ? `<img src="/${pv.poster}" alt="">` : ''}<span>${pv.poster ? 'Preparando video…' : 'Preparando miniatura…'}</span></div>`

const fmtRitmo = (f: ProyectoInfo['material'][number]) => f.tipo !== 'audio' ? '' : f.ritmo
  ? `<span class="chip" title="Ritmo detectado: sirve para cortar y poner zooms sobre el beat">${Math.round(f.ritmo.bpm)} BPM · ${fmtDur(f.ritmo.duracion)}</span>`
  : '<span class="chip dim">analizando ritmo…</span>'
const tipoIco = (t: Tipo) => t === 'audio' ? '♪' : t === 'imagen' ? '▣' : ''

/** Solo se avisa si el original no está; si está bien, no se muestra nada (enlace o copia da igual al usuario). */
const modoChip = (_modo: 'enlace' | 'copia', existe: boolean) => !existe
  ? `<span class="miss" title="Moviste o borraste el original">${ico('warning')} no encontrado</span>` : ''

const tilesMat = (m: ProyectoInfo['material'], vacio = 'Aún no agregas material.') => m.length ? m.map(f => `
  <div class="tile ${f.existe ? '' : 'missing'}"><div class="thumb">${thumb(f.preview, f.tipo)}</div>
    <div class="cap"><span class="nm" title="${esc(f.name)}">${tipoIco(f.tipo)} ${esc(f.name)}</span>
      <span class="dim small">${fmtSize(f.size)}</span>${f.rol === 'camara' ? '<span class="chip dim">cámara · sin sincronizar</span>' : ''}${f.rol === 'apoyo' ? (f.analizado ? `<span class="chip ok" title="Fotogramas listos para que Claude vea qué muestra">${ico('check')} analizada</span>` : '<span class="chip dim">sacando fotogramas…</span>') : ''}${fmtRitmo(f)}${modoChip(f.modo, f.existe)}
      ${!f.existe && f.modo === 'enlace' ? `<button class="mini" data-ubicar="${esc(f.id)}">Ubicar</button>` : ''}
      <button class="trash" data-del="${esc(f.id)}" data-nombre="${esc(f.name)}" data-modo="${f.modo}" title="${f.modo === 'enlace' ? 'Quitar del proyecto (tu archivo no se borra)' : 'Borrar la copia del proyecto'}">${ico('trash')}</button></div>
  </div>`).join('') : `<p class="dim">${vacio}</p>`

const signature = (info: ProyectoInfo) => JSON.stringify(info.material.map(f => [f.id, f.rol, f.analizado, f.preview.listo, f.existe, f.modo, !!f.ritmo]))

const TIPO_TXT: Record<TipoVideo, string> = { hablado: 'Hablando a cámara', voz: 'Voz en off', libre: 'Edición libre' }

const cardThumb = (pv: ProyectoResumen['preview']) => !pv
  ? '<div class="ph"><span>Sin video aún</span></div>'
  : pv.video
    ? `<video src="/${pv.video}" ${pv.poster ? `poster="/${pv.poster}"` : ''} controls preload="none" playsinline></video>`
    : `<div class="ph">${pv.poster ? `<img src="/${pv.poster}" alt="">` : ''}<span>Preparando vista previa…</span></div>`

const tarjetas = (ps: ProyectoResumen[]) => ps.map(p => `
  <div class="card">
    <button class="trash cardtrash" data-delproj="${p.slug}" data-nombre="${esc(p.name)}" title="Borrar proyecto">${ico('trash')}</button>
    <div class="thumb">${cardThumb(p.preview)}</div>
    <button class="cardlink" data-slug="${p.slug}" data-editor="${p.tieneEditor ? 1 : 0}" data-guion="${p.guionPendiente ? 1 : 0}">
      <div class="card-title">${esc(p.name)}</div>
      <div class="chips">
        <span class="chip dim">${TIPO_TXT[p.tipoVideo ?? 'hablado']}</span>
        ${p.procesado ? '<span class="chip ok">Editado</span>' : `<span class="chip">${p.material ? `${p.material} video${p.material > 1 ? 's' : ''}` : 'Sin material'}</span>`}
        ${p.duracion ? `<span class="chip">${fmtDur(p.duracion)}</span>` : ''}
      </div>
      <div class="dim small">Última edición - ${new Date(p.ultimaEdicion).toLocaleDateString()}</div>
    </button>
  </div>`).join('')

const prevSig = (ps: ProyectoResumen[]) => JSON.stringify(ps.map(p => [p.slug, p.preview?.video, p.preview?.poster, p.preview?.listo, p.duracion, p.procesado, p.material, p.ultimaEdicion]))

// ------------------------------------------------------------------------------------------------
// HOME: proyectos
// ------------------------------------------------------------------------------------------------
export async function renderHome() {
  root().innerHTML = '<div class="page"><p class="dim">Cargando…</p></div>'
  const st = await api.estado()
  const t = st.herramientas
  const faltan: string[] = []
  if (!t.ffmpeg || !t.ffprobe) faltan.push('<b>ffmpeg</b> (Mac: <code>brew install ffmpeg</code> · Windows: <code>winget install Gyan.FFmpeg</code>)')
  if (!t.whisper) faltan.push('<b>whisper-cli</b> para convertir el audio en texto (whisper.cpp)')
  else if (!t.whisperModel) faltan.push('el <b>modelo de Whisper</b> (<code>~/.whisper-models/ggml-medium.bin</code>)')

  root().innerHTML = `
  <div class="page">
    <div class="home-head">
      <div>${BRAND}<p class="dim tus">Tus proyectos</p></div>
      <button class="primary big" id="nuevo">+ Nuevo proyecto</button>
    </div>
    ${faltan.length ? `<div class="warn">Falta instalar: ${faltan.join(' · ')}. Pídele a Claude: “instala lo que falta”.</div>` : ''}
    ${st.proyectos.length ? `<div class="grid" id="grid">${tarjetas(st.proyectos)}</div>`
    : `<div class="empty"><p>Aún no tienes proyectos.</p><p class="dim">Crea el primero: le pones nombre, eliges qué vas a editar y listo.</p></div>`}
    <div class="dim small foot">Biblioteca: <code>${esc(st.biblioteca)}</code></div>
  </div>
  <div class="modal" id="modal" hidden>
    <form class="modal-box" id="form">
      <h2>Nuevo proyecto</h2>
      <label>Nombre del proyecto<input id="pn" type="text" placeholder="Ej: Video de objeciones" required autofocus /></label>
      <p class="tipos-lbl">¿Qué vas a editar?</p>
      <div class="tipos">
        <label class="tipo"><input type="radio" name="tipo" value="hablado" checked /><b>Hablando a cámara</b><span class="dim">Te grabaste hablando. Paso tu voz a texto, revisas el guion y edito el video.</span></label>
        <label class="tipo"><input type="radio" name="tipo" value="voz" /><b>Voz en off</b><span class="dim">Subes tu voz y tus tomas, o describes qué poner encima, y armo el video.</span></label>
        <label class="tipo"><input type="radio" name="tipo" value="libre" /><b>Edición libre</b><span class="dim">Editor en blanco: subes lo que quieras y editas a tu gusto.</span></label>
      </div>
      <div class="row"><button type="button" id="cancel">Cancelar</button><button class="primary" type="submit">Crear</button></div>
    </form>
  </div>`

  const modal = document.getElementById('modal')!
  document.getElementById('nuevo')!.onclick = () => { modal.hidden = false; (document.getElementById('pn') as HTMLInputElement).focus() }
  document.getElementById('cancel')!.onclick = () => { modal.hidden = true }
  document.getElementById('form')!.addEventListener('submit', async e => {
    e.preventDefault()
    const name = (document.getElementById('pn') as HTMLInputElement).value
    const tipo = (document.querySelector<HTMLInputElement>('input[name="tipo"]:checked')?.value ?? 'hablado') as TipoVideo
    try { const p = await api.crearProyecto(name, tipo); go(tipo === 'libre' ? `#/editor/${p.slug}` : `#/p/${p.slug}`) } catch (err) { alert((err as Error).message) }
  })
  const bindCards = () => {
    root().querySelectorAll<HTMLElement>('.cardlink').forEach(c => { c.onclick = () => go(c.dataset.editor === '1' ? `#/editor/${c.dataset.slug}` : c.dataset.guion === '1' ? `#/p/${c.dataset.slug}/guion` : `#/p/${c.dataset.slug}`) })     // con edición: directo al editor; la página de proyecto es solo para la primera edición
    root().querySelectorAll<HTMLElement>('[data-delproj]').forEach(b => {
      b.onclick = async () => {
        const ok = await confirmar('Borrar proyecto', `Se borra el proyecto <b>${esc(b.dataset.nombre ?? '')}</b>: su edición, textos, transcripción y copias livianas. <b>Tus videos originales enlazados no se borran.</b> Si subiste copias dentro del proyecto, también se borran.`, 'Borrar proyecto')
        if (!ok) return
        await api.borrarProyecto(b.dataset.delproj!); await renderHome()
      }
    })
  }
  bindCards()
  // mientras haya vistas previas generándose, refresca las tarjetas (sin cortar un video que se está viendo)
  let last = st.proyectos
  const poll = async () => {
    if (!document.getElementById('grid') || (location.hash && location.hash !== '#/')) return
    try {
      const s2 = await api.estado()
      if (prevSig(s2.proyectos) !== prevSig(last)) { document.getElementById('grid')!.innerHTML = tarjetas(s2.proyectos); bindCards() }
      last = s2.proyectos
      if (s2.proyectos.some(p => p.preview && !p.preview.listo)) setTimeout(poll, 3000)
    } catch { setTimeout(poll, 5000) }
  }
  if (st.proyectos.some(p => p.preview && !p.preview.listo)) setTimeout(poll, 3000)
}

// ------------------------------------------------------------------------------------------------
// PROYECTO: material + referencias
// ------------------------------------------------------------------------------------------------
const icon = (s: string) => ({ pending: ico('circle'), running: `<span class="spin">${ico('loader')}</span>`, done: ico('check'), error: ico('x'), skipped: ico('minus') })[s] ?? ico('circle')

function jobHtml(j: Trabajo) {
  return `<ul class="steps">${j.steps.map(s => `
    <li class="${s.state}"><span class="ic">${icon(s.state)}</span>
      <span>${esc(s.label)}${s.detail ? ` <span class="dim">· ${esc(s.detail)}</span>` : ''}</span>
      ${s.state === 'running' && s.pct !== undefined ? `<span class="bar"><i style="width:${Math.round(s.pct * 100)}%"></i></span>` : ''}
    </li>`).join('')}</ul>
    ${j.status === 'running' ? `<button class="danger" data-cancelar="${esc(j.id)}">Cancelar</button>` : ''}
    ${j.status === 'error' ? `<div class="warn">${esc(j.error ?? 'Error')}</div>` : ''}
    ${j.status === 'cancelado' ? `<p class="dim">${esc(j.error ?? 'Cancelado')}</p>` : ''}`
}

export async function renderProject(slug: string) {
  root().innerHTML = '<div class="page"><p class="dim">Cargando…</p></div>'
  let info: ProyectoInfo
  try { info = await api.proyecto(slug) }
  catch (e) { root().innerHTML = `<div class="page"><button id="back">${ico('arrow-left')} Proyectos</button><div class="warn">${esc((e as Error).message)}</div></div>`; document.getElementById('back')!.onclick = () => go('#/'); return }
  const voz = info.tipoVideo === 'voz'
  const principal = (i: ProyectoInfo) => i.material.filter(f => f.rol === 'principal')
  const apoyos = (i: ProyectoInfo) => i.material.filter(f => f.rol === 'apoyo')

  // "Hablando a cámara": solo los videos con el guion → pasar a texto y revisar. "Voz en off": la voz + las tomas o una descripción → Claude arma el video.
  root().innerHTML = `
  <div class="page">
    ${BRAND}
    <div class="proj-top">
      <button id="back">${ico('arrow-left')} Proyectos</button>
      <h1>${esc(info.name)}</h1><span class="chip dim">${TIPO_TXT[info.tipoVideo ?? 'hablado']}</span>
    </div>
    ${voz ? '' : '<div id="fases"></div>'}
    ${voz ? `
    <section>
      <h2>1 · Tu voz <small class="dim">el audio (o video) con tu voz en off</small></h2>
      <div class="drop" id="dropMat"><p>Arrastra aquí el archivo de tu voz</p><p class="dim small">o</p><button class="primary" id="pickMat">Elegir archivo</button></div>
      <div class="tiles" id="matList">${tilesMat(principal(info), 'Aún no agregas tu voz.')}</div>
      <div id="upl"></div>
    </section>
    <section>
      <h2>2 · Lo que va sobre la voz</h2>
      <h3 class="sub">Tus tomas <small class="dim">(opcional) videos o imágenes que quieres que use · sin su audio</small></h3>
      <div class="drop small" id="dropApoyo"><span>Arrastra tus tomas (videos o imágenes) o </span><button class="primary" id="pickApoyo">añadir tomas</button></div>
      <div class="tiles" id="apoyoList">${tilesMat(apoyos(info), 'Sin tomas: usaré tu descripción.')}</div>
      <div id="uplApoyo"></div>
      <h3 class="sub">Qué quieres que ponga <small class="dim">${apoyos(info).length ? '(opcional) cómo usar tus tomas, estilo, qué resaltar' : 'describe qué imágenes, animaciones o textos van con tu voz'}</small></h3>
      <textarea id="notas" class="notas-grande" rows="4" placeholder="Ej: animaciones simples con iconos de cada idea, tono cercano, colores de mi marca…">${esc(info.notas ?? '')}</textarea>
    </section>
    <section>
      <button class="primary big wide" id="crear" disabled>Crear mi video</button>
      <p class="dim small">Paso tu voz a texto (con el segundo exacto de cada palabra), armo el video con tus tomas o con lo que describiste y te lo dejo en el editor. Los subtítulos los añades después en el editor, si los quieres.</p>
      <div id="job"></div>
    </section>` : `
    <section>
      <h2>Tus videos hablando a cámara <small class="dim">de aquí sale el guion</small></h2>
      <div class="drop" id="dropMat"><p>Arrastra aquí los videos donde hablas</p><p class="dim small">o</p><button class="primary" id="pickMat">Añadir videos</button></div>
      <div class="tiles" id="matList">${tilesMat(principal(info))}</div>
      <div id="upl"></div>
    </section>
    <section>
      <button class="primary big wide" id="recortar" disabled>Continuar: pasar a texto y revisar guion</button>
      <p class="dim small">Paso tu voz a texto, quito silencios y muletillas, y revisas el guion por secciones. Las tomas de apoyo y los subtítulos se añaden después, en el editor.</p>
      ${info.guionPendiente ? `<button class="big wide" id="irGuion">Continuar la revisión del guion</button>` : ''}
      <div id="job"></div>
    </section>`}
  </div>`

  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
  const $o = (id: string) => document.getElementById(id)
  $('back').onclick = () => go('#/')
  if (!voz) void renderFases($('fases'), slug, 1, () => go(`#/p/${slug}/guion`), !!info.guionPendiente)

  let cur = info
  const hayVideo = () => principal(cur).some(f => f.tipo === 'video')
  const hayVoz = () => principal(cur).some(f => f.tipo !== 'imagen')
  const notasTxt = () => ($o('notas') as HTMLTextAreaElement | null)?.value.trim() ?? ''
  let trabajando = false
  /** El botón principal se activa solo cuando hay lo necesario; mientras corre un trabajo, se bloquea. */
  const actualizarBoton = () => {
    if (voz) ($('crear') as HTMLButtonElement).disabled = trabajando || !hayVoz() || (!apoyos(cur).length && !notasTxt())
    else ($('recortar') as HTMLButtonElement).disabled = trabajando || !hayVideo()
  }
  actualizarBoton()
  { const nt = $o('notas') as HTMLTextAreaElement | null; let t = 0
    if (nt) nt.oninput = () => { actualizarBoton(); clearTimeout(t); t = window.setTimeout(() => { void api.guardarNotas(slug, nt.value) }, 600) } }

  // --- agregar archivos: ENLAZAR (no copiar). Copiar solo si no se puede encontrar el original --------------------
  type Enlazar = (a: ArchivoInfo[]) => Promise<{ enlazados: string[]; noEncontrados: string[] }>
  async function copiarVarios(files: File[], url: string, box: HTMLElement) {
    box.innerHTML = files.map((f, i) => `<div class="up"><span>${esc(f.name)}</span><span class="bar"><i id="u${box.id}${i}" style="width:0%"></i></span></div>`).join('')
    for (const [i, f] of files.entries()) {
      try { await subir(url, f, p => { (document.getElementById(`u${box.id}${i}`) as HTMLElement).style.width = `${Math.round(p * 100)}%` }) }
      catch (e) { box.insertAdjacentHTML('beforeend', `<div class="warn">${esc(f.name)}: ${esc((e as Error).message)}</div>`); return }
    }
  }
  async function agregarArrastrados(files: FileList, box: HTMLElement, enlazar: Enlazar, urlCopia: string, acepta: RegExp) {
    const vids = [...files].filter(f => acepta.test(f.name))
    if (!vids.length) { box.innerHTML = '<div class="warn">Esos archivos no son compatibles aquí.</div>'; return }
    box.innerHTML = '<p class="dim small">Buscando los archivos originales…</p>'
    const r = await enlazar(vids.map(f => ({ name: f.name, size: f.size, lastModified: f.lastModified })))
    const faltan = vids.filter(f => r.noEncontrados.includes(f.name))
    if (faltan.length) {
      const total = faltan.reduce((s, f) => s + f.size, 0)
      const ok = await confirmar('No encuentro el original', `No pude encontrar en tu disco ${faltan.length === 1 ? 'el original de' : 'los originales de'} <b>${faltan.map(f => esc(f.name)).join(', ')}</b>. Habría que <b>copiarlo al proyecto</b> (ocupa ${fmtSize(total)} más). Si prefieres no duplicar, cancela y usa el botón para elegir archivos.`, 'Copiar', false)
      if (ok) await copiarVarios(faltan, urlCopia, box)
    }
    await renderProject(slug)
  }
  async function elegir(fn: () => Promise<{ agregados: string[]; cancelado: boolean }>, btn: HTMLElement, box: HTMLElement) {
    const t = btn.textContent; btn.textContent = 'Elige en la ventana que se abrió…'; (btn as HTMLButtonElement).disabled = true
    try { await fn() } catch (e) { box.innerHTML = `<div class="warn">${esc((e as Error).message)}</div>`; btn.textContent = t; (btn as HTMLButtonElement).disabled = false; return }
    await renderProject(slug)
  }
  const wireDrop = (zone: HTMLElement, pick: HTMLElement, elegirFn: () => Promise<{ agregados: string[]; cancelado: boolean }>, enlazar: Enlazar, urlCopia: string, box: HTMLElement, acepta: RegExp) => {
    pick.onclick = () => { void elegir(elegirFn, pick, box) }
    zone.ondragover = e => { e.preventDefault(); zone.classList.add('over') }
    zone.ondragleave = () => zone.classList.remove('over')
    zone.ondrop = e => { e.preventDefault(); zone.classList.remove('over'); if (e.dataTransfer?.files.length) void agregarArrastrados(e.dataTransfer.files, box, enlazar, urlCopia, acepta) }
  }
  wireDrop($('dropMat'), $('pickMat'), () => api.elegirMaterial(slug), a => api.enlazarMaterial(slug, a), `/api/proyectos/${slug}/material`, $('upl'), voz ? /\.(mp4|mov|m4v|mkv|webm|avi|mp3|wav|m4a|aac|flac|ogg|aiff?)$/i : VIDEO)
  if (voz) wireDrop($('dropApoyo'), $('pickApoyo'), () => api.elegirMaterial(slug, 'apoyo'), a => api.enlazarMaterial(slug, a, 'apoyo'), `/api/proyectos/${slug}/material?rol=apoyo`, $('uplApoyo'), MATERIAL)

  // --- tarjetas: borrar, ubicar y refrescar miniaturas ---------------------------------------
  function bindTiles() {
    root().querySelectorAll<HTMLElement>('[data-del]').forEach(b => {
      b.onclick = async () => {
        const n = esc(b.dataset.nombre ?? '')
        const ok = b.dataset.modo === 'enlace'
          ? await confirmar('Quitar del proyecto', `Se quita <b>${n}</b> de este proyecto. <b>Tu archivo original no se borra.</b>`, 'Quitar')
          : await confirmar('Borrar la copia', `Se borra la copia de <b>${n}</b> que está dentro del proyecto. Esto no se puede deshacer.`)
        if (!ok) return
        await api.borrarMaterial(slug, b.dataset.del!); await renderProject(slug)
      }
    })
    root().querySelectorAll<HTMLElement>('[data-ubicar]').forEach(b => { b.onclick = async () => { b.textContent = '…'; await api.ubicarMaterial(slug, b.dataset.ubicar!); await renderProject(slug) } })
  }
  const pendientes = (i: ProyectoInfo) => i.material.some(f => !f.preview.listo || (f.rol === 'apoyo' && !f.analizado && f.tipo !== 'audio'))
  async function poll() {
    if (!document.getElementById('matList') || location.hash !== `#/p/${slug}`) return
    try {
      const i2 = await api.proyecto(slug)
      if (signature(i2) !== signature(cur)) {   // solo redibuja si cambió algo (no corta un video en reproducción)
        $('matList').innerHTML = tilesMat(principal(i2), voz ? 'Aún no agregas tu voz.' : undefined)
        const al = $o('apoyoList'); if (al) al.innerHTML = tilesMat(apoyos(i2), 'Sin tomas: usaré tu descripción.')
        bindTiles()
      }
      cur = i2; actualizarBoton()
      if (pendientes(i2)) window.setTimeout(poll, 2500)
    } catch { window.setTimeout(poll, 4000) }
  }
  bindTiles()
  if (pendientes(info)) window.setTimeout(poll, 2500)

  // --- botón principal: "Continuar" (pasar a texto y revisar guion) o "Crear mi video" (voz en off) ---------------
  const jobBox = $('job')
  async function seguir(jobId: string) {
    trabajando = true; actualizarBoton()
    for (;;) {
      const j = await api.trabajo(jobId)
      jobBox.innerHTML = jobHtml(j)
      if (j.status !== 'running') {
        if (j.status === 'done') go(voz ? `#/p/${slug}/editando` : `#/p/${slug}/guion`)
        else { trabajando = false; actualizarBoton() }
        return
      }
      await new Promise(r => setTimeout(r, 700))
    }
  }
  jobBox.onclick = async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cancelar]'); if (!b) return
    b.disabled = true; b.textContent = 'Cancelando…'
    try { await api.cancelarTrabajo(b.dataset.cancelar!) } catch { b.disabled = false; b.textContent = 'Cancelar' }
  }
  const ig = $o('irGuion'); if (ig) ig.onclick = () => go(`#/p/${slug}/guion`)
  const lanzar = async (fn: () => Promise<{ jobId?: string }>) => {
    try { if (voz) await api.guardarNotas(slug, ($o('notas') as HTMLTextAreaElement).value); const { jobId } = await fn(); if (jobId) void seguir(jobId) }
    catch (e) { jobBox.innerHTML = `<div class="warn">${esc((e as Error).message)}</div>` }
  }
  if (voz) $('crear').onclick = () => void lanzar(() => api.vozEnOff(slug))
  else $('recortar').onclick = () => void lanzar(() => api.procesar(slug))

  // si había un trabajo en marcha (saliste y volviste), retoma el progreso
  void api.trabajoActivo(slug).then(j => { if (j) void seguir(j.id) })
}
