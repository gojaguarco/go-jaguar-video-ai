import type { Project } from './types'
import { layout } from './timeline'

/** Palabra con sus tiempos (en segundos del archivo fuente o de la línea de tiempo, según el caso). */
export interface PalabraT { w: string; t0: number; t1: number }
/** Una línea de subtítulo ya en la línea de tiempo, con sus palabras para el karaoke. */
export interface LineaSub { start: number; end: number; text: string; palabras: [string, number, number][] }

/**
 * Pasa las palabras alineadas de cada archivo (tiempos del ARCHIVO) a la línea de tiempo actual:
 * sigue los cortes, el orden y la velocidad de la pista principal y la posición de los superpuestos con sonido (la voz en off).
 * Una palabra entra si su centro cae dentro del tramo que se usa; lo que se cortó no aparece.
 */
export function palabrasEnLinea(p: Project, porAsset: Record<string, PalabraT[]>): PalabraT[] {
  const out: PalabraT[] = []
  const meter = (ws: PalabraT[] | undefined, srcIn: number, srcOut: number, start: number, speed: number) => {
    for (const w of ws ?? []) {
      const mid = (w.t0 + w.t1) / 2
      if (mid < srcIn || mid > srcOut) continue
      out.push({ w: w.w, t0: start + (Math.max(w.t0, srcIn) - srcIn) / speed, t1: start + (Math.min(w.t1, srcOut) - srcIn) / speed })
    }
  }
  for (const pl of layout(p)) if (pl.clip.volume > 0) meter(porAsset[pl.clip.assetId], pl.clip.srcIn, pl.clip.srcOut, pl.start, pl.clip.speed)
  for (const o of p.overlays ?? []) if (o.volume > 0) meter(porAsset[o.assetId], o.srcIn, o.srcOut, o.start, o.speed)
  return out.sort((a, b) => a.t0 - b.t0)
}

const limpiar = (w: string) => w.replace(/["“”«»„'‘’`]/g, '').replace(/[.,;:…]+$/u, '').trim()     // sin comillas ni puntuación al final (regla de los subtítulos)

/**
 * Agrupa palabras en líneas cortas y legibles (estilo redes): pocas palabras por línea, corte en las pausas y al final de cada frase.
 * Cada línea dura desde su primera palabra hasta el inicio de la siguiente (si la pausa es corta) para que no parpadee.
 */
export function agruparSubtitulos(ws: PalabraT[], o: { maxPalabras?: number; maxLetras?: number; pausa?: number } = {}): LineaSub[] {
  const maxP = o.maxPalabras ?? 4, maxL = o.maxLetras ?? 22, pausa = o.pausa ?? 0.35
  const lineas: PalabraT[][] = []
  let cur: PalabraT[] = []
  ws.forEach((w, k) => {
    const txt = limpiar(w.w); if (!txt) return
    cur.push({ ...w, w: txt })
    const nx = ws[k + 1], gap = nx ? nx.t0 - w.t1 : Infinity
    const letras = cur.reduce((s, x) => s + x.w.length + 1, 0) + (nx ? limpiar(nx.w).length : 0)
    if (gap >= pausa || /[.?!…]$/u.test(w.w) || cur.length >= maxP || letras > maxL) { lineas.push(cur); cur = [] }
  })
  if (cur.length) lineas.push(cur)
  return lineas.map((l, i) => {
    const sig = lineas[i + 1]?.[0]
    const fin = l[l.length - 1].t1
    const end = sig && sig.t0 - fin < 0.6 ? sig.t0 : fin + 0.15
    const start = l[0].t0
    return { start: +start.toFixed(3), end: +Math.max(end, start + 0.4).toFixed(3), text: l.map(x => x.w).join(' '), palabras: l.map(x => [x.w, +x.t0.toFixed(3), +x.t1.toFixed(3)] as [string, number, number]) }
  })
}
