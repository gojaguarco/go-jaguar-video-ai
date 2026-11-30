import { api, ASPECTOS, type Aspecto, type Marca } from './api'
import { ico } from './icons'
import { confirmar, esc } from './ui'

/**
 * MARCA DE ESTILOS: el usuario crea una marca (ej. NIKE) y le enseña cómo editar con videos de referencia o con texto,
 * eligiendo para qué aspecto sirve cada uno (subtítulos, animaciones, transiciones, efectos de sonido, edición).
 * Claude aprende de cada referencia (pedido `marca`) y escribe un .md corto por aspecto; los subtítulos además guardan valores exactos
 * que el botón "Generar subtítulos" aplica por código.
 */
const NOMBRE: Record<Aspecto, string> = Object.fromEntries(ASPECTOS.map(a => [a.id, a.nombre])) as Record<Aspecto, string>

function modal(html: string, clase = '') {
  const m = document.createElement('div'); m.className = 'modal'
  m.innerHTML = `<div class="modal-box ${clase}">${html}</div>`
  document.body.append(m)
  return m
}

/** ¿Para qué sirve esta referencia? Uno o varios aspectos (o todos). */
export function elegirAspectos(titulo: string, detalle = ''): Promise<Aspecto[] | null> {
  return new Promise(res => {
    const m = modal(`<h2>${esc(titulo)}</h2>${detalle ? `<p class="dim small" style="margin:0">${detalle}</p>` : ''}
      <p class="tipos-lbl">¿Qué te gusta de esta referencia?</p>
      <div class="asp-checks">${ASPECTOS.map(a => `<label><input type="checkbox" value="${a.id}" /> ${a.nombre}</label>`).join('')}
        <label class="todo"><input type="checkbox" value="todo" /> <b>Todo</b></label></div>
      <div class="row"><button type="button" data-x>Cancelar</button><button class="primary" type="button" data-ok disabled>Añadir</button></div>`)
    const cbs = [...m.querySelectorAll<HTMLInputElement>('input[type=checkbox]')], todo = cbs.find(c => c.value === 'todo')!, ok = m.querySelector<HTMLButtonElement>('[data-ok]')!
    const sel = () => cbs.filter(c => c.checked && c.value !== 'todo').map(c => c.value as Aspecto)
    m.onchange = e => {
      if (e.target === todo) cbs.forEach(c => { c.checked = todo.checked })
      else todo.checked = sel().length === ASPECTOS.length
      ok.disabled = !sel().length
    }
    const fin = (v: Aspecto[] | null) => { m.remove(); res(v) }
    m.querySelector<HTMLElement>('[data-x]')!.onclick = () => fin(null)
    ok.onclick = () => fin(sel())
  })
}

/** Antes de generar (subtítulos, y luego transiciones, animaciones, efectos): con qué marca, o sin marca. Cada función elige la suya;
 *  viene preseleccionada la última que usaste en este video. Devuelve undefined si se cancela. */
export async function elegirMarca(titulo: string, aspecto: Aspecto, actual: string | null, nota: string): Promise<{ marca: string | null } | undefined> {
  const marcas = await api.marcas().catch(() => [] as Marca[])
  return new Promise(res => {
    const m = modal(`<h2>${esc(titulo)}</h2>
      <label>Marca de estilos<select data-m><option value="">Sin marca (estilo por defecto)</option>${marcas.map(x => `<option value="${x.id}" ${x.id === actual ? 'selected' : ''}>${esc(x.nombre)}${x.aspectos[aspecto].definido || (aspecto === 'subtitulos' && x.subtitulos) ? '' : ` · aún sin estilo de ${NOMBRE[aspecto].toLowerCase()}`}</option>`).join('')}</select></label>
      <p class="dim small" style="margin:0">${nota}</p>
      <div class="row"><button type="button" data-x>Cancelar</button><button class="primary" type="button" data-ok>Generar</button></div>`)
    const fin = (v: { marca: string | null } | undefined) => { m.remove(); res(v) }
    m.querySelector<HTMLElement>('[data-x]')!.onclick = () => fin(undefined)
    m.querySelector<HTMLElement>('[data-ok]')!.onclick = () => fin({ marca: m.querySelector<HTMLSelectElement>('[data-m]')!.value || null })
  })
}

/** Panel de marcas: crear, enseñar con videos o texto y ver lo aprendido. La marca NO es del video entero: se elige en cada función al generar. */
export async function abrirMarcas(opts: { inicial?: string | null } = {}) {
  let actual: string | null = opts.inicial ?? null
  const m = modal('<div class="mk"><p class="dim">Cargando…</p></div>', 'marcas-box')
  const caja = m.querySelector<HTMLElement>('.mk')!
  let timer = 0, abierto = true, verMd: Aspecto | null = null
  const cerrar = () => { abierto = false; clearTimeout(timer); m.remove(); document.removeEventListener('keydown', esc_) }
  const esc_ = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.modal .asp-checks')) cerrar() }
  document.addEventListener('keydown', esc_)
  m.onclick = e => { if (e.target === m) cerrar() }

  async function pintar() {
    if (!abierto) return
    clearTimeout(timer)
    const lista = await api.marcas()
    if (!actual && lista.length) actual = lista[0].id
    const mk = actual ? await api.marca(actual).catch(() => null) : null
    if (!mk) actual = null
    caja.innerHTML = `
      <div class="mk-head"><h2>Marcas de estilos</h2><button class="x" data-cerrar title="Cerrar (Esc)">✕</button></div>
      <p class="dim small mk-intro">Una marca guarda cómo te gusta editar para ella. Enséñale con <b>videos de referencia</b> o con <b>texto</b>; yo aprendo de cada uno. Al generar subtítulos, transiciones, animaciones o efectos eliges qué marca usar en cada uno: en un mismo video puedes mezclar marcas.</p>
      <div class="mk-body">
        <aside class="mk-lista">
          ${lista.map(x => `<button class="mk-item ${x.id === actual ? 'on' : ''}" data-sel="${x.id}">${esc(x.nombre)}</button>`).join('') || '<p class="dim small">Aún no tienes marcas.</p>'}
          <form class="mk-nueva" data-nueva><input type="text" placeholder="Nueva marca (ej. NIKE)" maxlength="60" required /><button class="primary" type="submit">Crear</button></form>
        </aside>
        <section class="mk-det">${mk ? detalle(mk) : '<p class="dim">Crea tu primera marca a la izquierda.</p>'}</section>
      </div>`
    if (mk?.fuentes.some(f => f.estado === 'aprendiendo')) timer = window.setTimeout(() => void pintar(), 3000)
  }

  function detalle(mk: Marca) {
    const s = mk.subtitulos
    const chipsSub = s ? Object.entries(s).map(([k, v]) => `<span class="chip dim">${esc(k)}: ${/^#|rgb/.test(String(v)) ? `<i class="sw" style="background:${esc(String(v))}"></i>` : ''}${esc(String(v))}</span>`).join('') : ''
    return `
      <div class="mk-titulo"><h3>${esc(mk.nombre)}</h3>
        <span class="grow"></span><button class="trash" data-borrar title="Borrar marca">${ico('trash')}</button></div>
      <div class="mk-ensenar">
        <button class="primary" data-video>+ Video de referencia</button>
        <form data-texto class="mk-texto"><textarea rows="2" placeholder="O descríbelo: ej. subtítulos en mayúsculas, letra Anton, palabra activa en verde neón; cortes rápidos al ritmo…"></textarea><button type="submit">Añadir texto</button></form>
      </div>
      <div class="mk-aspectos">${ASPECTOS.map(a => {
        const x = mk.aspectos[a.id]
        return `<button class="mk-asp ${x.definido ? 'def' : ''} ${verMd === a.id ? 'on' : ''}" data-md="${a.id}" ${x.definido ? '' : 'disabled'}>
          <b>${a.nombre}</b><span class="dim small">${x.definido ? `${ico('check')} aprendido` : 'sin definir'}${x.fuentes ? ` · ${x.fuentes} ref.` : ''}</span></button>`
      }).join('')}</div>
      ${s ? `<div class="mk-sub"><span class="dim small">Subtítulos (se aplican solos):</span> ${chipsSub}</div>` : ''}
      ${verMd && mk.md?.[verMd] ? `<pre class="mk-md">${esc(mk.md[verMd]!)}</pre>` : ''}
      <h4>Referencias</h4>
      <div class="mk-fuentes">${mk.fuentes.length ? mk.fuentes.slice().reverse().map(f => `
        <div class="mk-f"><span class="ic">${f.tipo === 'video' ? '▶' : '✎'}</span>
          <span class="nm" title="${esc(f.tipo === 'video' ? f.nombre ?? '' : f.texto ?? '')}">${esc(f.tipo === 'video' ? f.nombre ?? 'video' : (f.texto ?? '').slice(0, 90))}</span>
          <span class="dim small">${f.aspectos.map(a => NOMBRE[a]).join(', ')}</span>
          <span class="chip ${f.estado === 'aprendida' ? 'ok' : f.estado === 'error' ? 'warn' : 'dim'}">${f.estado === 'aprendiendo' ? '<span class="spin">◌</span> aprendiendo' : f.estado === 'aprendida' ? 'aprendida' : 'no se pudo'}</span>
          <button class="trash" data-delf="${f.id}" title="Quitar referencia (lo ya aprendido se queda)">${ico('trash')}</button></div>`).join('') : '<p class="dim small">Aún no le enseñas nada a esta marca.</p>'}</div>`
  }

  caja.onclick = async e => {
    const t = e.target as HTMLElement, b = t.closest<HTMLElement>('button'); if (!b) return
    if (b.dataset.cerrar !== undefined) return cerrar()
    if (b.dataset.sel) { actual = b.dataset.sel; verMd = null; return void pintar() }
    if (b.dataset.md) { verMd = verMd === b.dataset.md ? null : b.dataset.md as Aspecto; return void pintar() }
    if (!actual) return
    if (b.dataset.borrar !== undefined) {
      const nombre = caja.querySelector('.mk-titulo h3')?.textContent ?? ''
      if (!(await confirmar('Borrar marca', `Se borra <b>${esc(nombre)}</b> y todo lo que aprendió. <b>Tus videos de referencia no se borran.</b>`))) return
      await api.borrarMarca(actual)
      actual = null; return void pintar()
    }
    if (b.dataset.delf) { await api.borrarFuente(actual, b.dataset.delf); return void pintar() }
    if (b.dataset.video !== undefined) {
      b.textContent = 'Elige en la ventana que se abrió…'; (b as HTMLButtonElement).disabled = true
      try {
        const { videos } = await api.elegirVideoMarca(actual)
        for (const v of videos) {
          const asp = await elegirAspectos(`Referencia: ${v.nombre}`, 'Elige uno o varios: solo aprendo de lo que marques.')
          if (asp) await api.agregarFuente(actual, { tipo: 'video', ruta: v.ruta, aspectos: asp })
        }
      } catch (err) { alert((err as Error).message) }
      return void pintar()
    }
  }
  caja.onsubmit = async e => {
    e.preventDefault()
    const f = e.target as HTMLFormElement
    if (f.dataset.nueva !== undefined) {
      const inp = f.querySelector('input')!
      try { const mk = await api.crearMarca(inp.value); actual = mk.id; verMd = null; await pintar() } catch (err) { alert((err as Error).message) }
      return
    }
    if (f.dataset.texto !== undefined && actual) {
      const ta = f.querySelector('textarea')!, texto = ta.value.trim(); if (!texto) return
      const asp = await elegirAspectos('¿Para qué es esta descripción?'); if (!asp) return
      try { await api.agregarFuente(actual, { tipo: 'texto', texto, aspectos: asp }); await pintar() } catch (err) { alert((err as Error).message) }
    }
  }
  await pintar()
}
