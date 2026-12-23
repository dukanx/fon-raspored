// lib/canvasFont.ts
//
// Font za PNG izvoz (raspored, rokovi). Canvas ne nasleđuje CSS, pa se font
// navodi u svakom ctx.font. Ime se čita iz --font-jost (next/font ga postavlja
// na <html>, v. app/layout.tsx), da ne bi bilo prepisano na dva mesta.
//
// Font mora biti učitan pre crtanja: canvas ga ne čeka, nego tiho crta
// rezervnim. Na strani je Jost već učitan (variable font, jedan fajl za sve
// debljine), pa se load() tada završi odmah.

const REZERVA = 'system-ui, sans-serif'

export async function canvasFont(): Promise<string> {
  const jost = getComputedStyle(document.documentElement).getPropertyValue('--font-jost').trim()
  if (!jost) return REZERVA
  try {
    // Tekst bira podskupove: č, ć, š, ž, đ su u zasebnom (latin-ext) fajlu.
    await document.fonts.load(`16px ${jost}`, 'Aa0čćšžđČĆŠŽĐ')
  } catch {
    // Crta se rezervnim fontom, slika i dalje nastaje.
  }
  return `${jost}, ${REZERVA}`
}
