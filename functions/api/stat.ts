// Brojanje posetilaca bez ličnih podataka (v. lib/statistika.ts). Telefon javi
// samo vrstu događaja; ovde se sabira po danu (Beograd) u Cloudflare D1, u
// tabeli `stat` (scripts/statistika.sql). Ne čuva se ni IP, ni uređaj, ni bilo
// kakav ID. Odvojeno je od Redisa sa pretplatama, da gužva u statistici ne može
// da potroši njegov limit i zaustavi notifikacije.
//
// Polja: novi, vratio, vratio:<kohorta>, nedelja:<kohorta> (telefon se tako broji
// jednom u nedelji), izabrao, izabrao_prvi_dan, notifikacije, godina:<1-4>
// (godina studija, svaki telefon jednom u nedelji).
// Kohorta je ponedeljak nedelje prvog ulaska, ili "pre" za telefon koji je
// aplikaciju koristio pre brojanja. Pregled: node scripts/statistika.mjs.
//
// Paket ekrana (dogadjaj "ekrani", lib/ekrani.ts) dodaje i ekran:<x>,
// telefona:<x>, sekunde:<x> i radnja:<x>, svako za koliko je javljeno.
import { json, type Ctx } from '../../lib/funkcije'
import { danasBg } from '../../lib/date'
import { uvecanjaZa } from '../../lib/ekrani'

const DOGADJAJI = ['novi', 'vratio', 'izabrao', 'notifikacije', 'godina'] as const
const KOHORTA = /^(pre|\d{4}-\d{2}-\d{2})$/
const GODINA = /^[1-4]$/

// Jedan upit za ceo zahtev: json_each od {"novi":1,...} napravi po red za svako
// polje. Ako red za taj dan i polje ne postoji, upiše ga, a ako postoji, doda na
// broj. Sabira baza, pa se istovremeni zahtevi ne gaze. WHERE true mora da stoji:
// bez njega SQLite ON CONFLICT iza SELECT-a čita kao uslov za JOIN.
export const UPIS = `INSERT INTO stat (dan, polje, broj)
SELECT ?1, key, value FROM json_each(?2) WHERE true
ON CONFLICT (dan, polje) DO UPDATE SET broj = broj + excluded.broj`

export function poljaZa(telo: unknown): string[] | null {
  const { dogadjaj, kohorta, prvaUNedelji, prviDan, godina } = (telo ?? {}) as Record<string, unknown>
  if (!DOGADJAJI.includes(dogadjaj as (typeof DOGADJAJI)[number])) return null
  if (dogadjaj === 'godina') return typeof godina === 'string' && GODINA.test(godina) ? [`godina:${godina}`] : null
  const polja = [dogadjaj as string]
  if (dogadjaj === 'vratio') {
    if (typeof kohorta !== 'string' || !KOHORTA.test(kohorta)) return null
    polja.push(`vratio:${kohorta}`)
    if (prvaUNedelji === true) polja.push(`nedelja:${kohorta}`)
  }
  if (dogadjaj === 'izabrao' && prviDan === true) polja.push('izabrao_prvi_dan')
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
  if (!env.STATISTIKA) return json({ success: false }, 503)
  try {
    await env.STATISTIKA.prepare(UPIS).bind(danasBg(), JSON.stringify(polja)).run()
    return json({ success: true })
  } catch (e) {
    console.error('D1 greška', e)
    return json({ success: false }, 503)
  }
}
