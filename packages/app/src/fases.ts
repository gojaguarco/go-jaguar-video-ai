import { api } from './api'
import { ico } from './icons'

export type Fase = 1 | 2 | 3
const NOMBRES = ['Videos', 'Guion', 'Editar']
const RUTA = (slug: string, f: Fase) => f === 1 ? `#/p/${slug}` : f === 2 ? `#/p/${slug}/guion` : `#/p/${slug}/editando`

/**
 * Barra de fases de "Hablando a cámara": Videos → Guion → Editar (Claude edita y abre el editor).
 * Se puede RETROCEDER mientras el video no esté en el editor. "Siguiente" ejecuta la acción principal de la pantalla (`avanzar`).
 * Las tomas de apoyo y los subtítulos ya no están aquí: son funciones del editor.
 */
export async function renderFases(host: HTMLElement, slug: string, actual: Fase, avanzar?: () => void | Promise<void>, avanzarOk = true) {
  let hayGuion = false
  try { hayGuion = (await api.fase(slug)).hayGuion } catch { /* sin datos: solo retroceder */ }
  const alcanzable = (f: Fase) => f < actual || (f === 2 && hayGuion)
  host.innerHTML = `<div class="fases">
    <button class="fase-flecha" id="f-ant" ${actual === 1 ? 'disabled' : ''} title="Fase anterior">${ico('arrow-left')} Anterior</button>
    <ol>${([1, 2, 3] as Fase[]).map(f => `<li><button class="fase ${f === actual ? 'act' : alcanzable(f) ? 'ok' : ''}" data-f="${f}" ${f === actual || f === 3 || !alcanzable(f) ? 'disabled' : ''}><b>${f}</b> ${NOMBRES[f - 1]}</button></li>`).join('')}</ol>
    <button class="fase-flecha prim" id="f-sig" ${avanzar && avanzarOk ? '' : 'disabled'} title="${actual === 2 ? 'Claude edita tu video' : 'Siguiente fase'}">${actual === 2 ? 'Editar mi video' : 'Siguiente'} ${ico('arrow-right')}</button>
  </div>`
  host.querySelectorAll<HTMLElement>('[data-f]').forEach(b => { b.onclick = () => { location.hash = RUTA(slug, Number(b.dataset.f) as Fase) } })
  host.querySelector<HTMLElement>('#f-ant')!.onclick = () => { if (actual > 1) location.hash = RUTA(slug, (actual - 1) as Fase) }
  host.querySelector<HTMLElement>('#f-sig')!.onclick = () => { void avanzar?.() }
}
