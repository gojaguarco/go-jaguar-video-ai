import { describe, expect, it } from 'vitest'
import { Store, createProject, execBatch, palabrasEnLinea, agruparSubtitulos, type AssetInfo, type PalabraT } from '../src'

const vid: AssetInfo = { id: 'a1', name: 'v', proxy: 'p.mp4', original: 'o.mov', duration: 20, fps: 30, width: 1080, height: 1920 }
const voz: AssetInfo = { id: 'm1', name: 'voz', kind: 'audio', proxy: 'v.m4a', original: 'v.mp3', duration: 20, fps: 0, width: 0, height: 0 }
const w = (txt: string, t0: number, t1: number): PalabraT => ({ w: txt, t0, t1 })

describe('subtítulos automáticos', () => {
  it('siguen los cortes, el orden y la velocidad de la pista principal', () => {
    const s = new Store(createProject('t'))
    execBatch(s, [{ op: 'import_asset', asset: vid }, { op: 'add_clip', asset: 'a1', src_in: 5, src_out: 8 }, { op: 'add_clip', asset: 'a1', src_in: 0, src_out: 2 }])
    const ws = [w('hola', 0.5, 0.9), w('cortada', 3, 3.4), w('gancho', 5.5, 6.0)]
    const r = palabrasEnLinea(s.project, { a1: ws })
    expect(r.map(x => x.w)).toEqual(['gancho', 'hola'])          // 'cortada' (3 s) no está en ningún tramo
    expect(r[0].t0).toBeCloseTo(0.5)                             // gancho: 5.5 s del archivo → 0.5 s de la línea
    expect(r[1].t0).toBeCloseTo(3.5)                             // hola: 3 s del primer clip + 0.5 s
  })
  it('la voz en off (superpuesto de audio) se ubica desde su inicio; un clip en silencio no aporta palabras', () => {
    const s = new Store(createProject('t'))
    execBatch(s, [{ op: 'import_asset', asset: vid }, { op: 'import_asset', asset: voz }, { op: 'add_clip', asset: 'a1', src_in: 0, src_out: 10 }, { op: 'volume', clip: 'c1', value: 0 }, { op: 'add_overlay', asset: 'm1', start: 2, src_in: 1, src_out: 9 }])
    const r = palabrasEnLinea(s.project, { a1: [w('ruido', 1, 1.2)], m1: [w('uno', 1.5, 1.8)] })
    expect(r.map(x => x.w)).toEqual(['uno'])
    expect(r[0].t0).toBeCloseTo(2.5)
  })
  it('agrupa en líneas cortas, corta en pausas y frases, y quita comillas y puntos', () => {
    const ws = [w('“Esto', 0, 0.2), w('es', 0.2, 0.3), w('una', 0.3, 0.4), w('prueba.', 0.4, 0.8), w('Y', 1.5, 1.6), w('sigue', 1.6, 1.9)]
    const l = agruparSubtitulos(ws)
    expect(l.map(x => x.text)).toEqual(['Esto es una prueba', 'Y sigue'])
    expect(l[0].end).toBeCloseTo(0.95)                            // pausa larga (0,7 s): termina poco después de la última palabra
    expect(l[1].palabras[0]).toEqual(['Y', 1.5, 1.6])
  })
})
