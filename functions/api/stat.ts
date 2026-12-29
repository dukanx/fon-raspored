// Brojanje posetilaca bez ličnih podataka (v. lib/statistika.ts). Telefon javi
// samo vrstu događaja; ovde se sabira po danu (Beograd) u Redis hash-u
// `stat:<YYYY-MM-DD>`. Ne čuva se ni IP, ni uređaj, ni bilo kakav ID.
//
// Polja: novi, vratio, vratio:<kohorta>, nedelja:<kohorta> (telefon se tako broji
// jednom u nedelji), izabrao, izabrao_prvi_dan, notifikacije, godina:<1-4>
// (godina studija, svaki telefon jednom u nedelji), uredjaj:<vrsta>:<app|web>:<da|ne>
// (isto jednom u nedelji; da/ne: notifikacije) i ukljucio:<vrsta>:<app|web>
// (javljen kao "ne", pa ih iste nedelje uključio).
// Kohorta je ponedeljak nedelje prvog ulaska, ili "pre" za telefon koji je
// aplikaciju koristio pre brojanja. Pregled: node scripts/statistika.mjs.
//
// Paket ekrana (dogadjaj "ekrani", lib/ekrani.ts) dodaje i ekran:<x>,
// telefona:<x>, sekunde:<x> i radnja:<x>, svako za koliko je javljeno.
import { Redis } from '@upstash/redis'
import { json, type Ctx } from '../../lib/funkcije'
import { danasBg } from '../../lib/date'
import { uvecanjaZa } from '../../lib/ekrani'

const DOGADJAJI = ['novi', 'vratio', 'izabrao', 'notifikacije', 'godina'] as const
const UREDJAJ = /^(ios|android|racunar):(app|web)$/
const UREDJAJ_NOTIF = /^(ios|android|racunar):(app|web):(da|ne)$/
const KOHORTA = /^(pre|\d{4}-\d{2}-\d{2})$/
const GODINA = /^[1-4]$/
// Dani se čuvaju nešto više od godinu dana.
const TRAJANJE_S = 400 * 24 * 3600

export function poljaZa(telo: unknown): string[] | null {
  const { dogadjaj, kohorta, prvaUNedelji, prviDan, godina, uredjaj } = (telo ?? {}) as Record<string, unknown>
  if (!DOGADJAJI.includes(dogadjaj as (typeof DOGADJAJI)[number])) return null
  if (dogadjaj === 'godina') {
    const nedeljno: string[] = []
    if (typeof godina === 'string' && GODINA.test(godina)) nedeljno.push(`godina:${godina}`)
    if (typeof uredjaj === 'string' && UREDJAJ_NOTIF.test(uredjaj)) nedeljno.push(`uredjaj:${uredjaj}`)
    return nedeljno.length ? nedeljno : null
  }
  const polja = [dogadjaj as string]
  if (dogadjaj === 'vratio') {
    if (typeof kohorta !== 'string' || !KOHORTA.test(kohorta)) return null
    polja.push(`vratio:${kohorta}`)
    if (prvaUNedelji === true) polja.push(`nedelja:${kohorta}`)
  }
  if (dogadjaj === 'izabrao' && prviDan === true) polja.push('izabrao_prvi_dan')
  if (dogadjaj === 'notifikacije' && typeof uredjaj === 'string' && UREDJAJ.test(uredjaj)) polja.push(`ukljucio:${uredjaj}`)
  return polja
}

// Koliko koje polje raste: događaj po jedan, a paket ekrana za zbir.
export function uvecanja(telo: unknown): Record<string, number> | null {
  const polja = poljaZa(telo)
  if (polja) return Object.fromEntries(polja.map(p => [p, 1]))
  return uvecanjaZa(telo)
}

export async function onRequestPost({ request, env }: Ctx) {
  // Paket ekrana stiže preko sendBeacon kao text/plain, pa se telo čita kao tekst.
  const tekst = await request.text().catch(() => '')
  let telo: unknown = null
  try { telo = JSON.parse(tekst) } catch { /* ostaje null */ }
  const polja = uvecanja(telo)
  if (!polja) return json({ success: false }, 400)
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return json({ success: false }, 503)
  try {
    const r = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    const kljuc = `stat:${danasBg()}`
    const p = r.pipeline()
    for (const [polje, koliko] of Object.entries(polja)) p.hincrby(kljuc, polje, koliko)
    p.expire(kljuc, TRAJANJE_S)
    await p.exec()
    return json({ success: true })
  } catch (e) {
    console.error('Upstash greška', e)
    return json({ success: false }, 503)
  }
}
