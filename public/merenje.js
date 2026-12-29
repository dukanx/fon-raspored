// Merenje pokreta, samo na probi. ?merenje=1 meri novi, ?merenje=staro stari.
(function () {
  var q = new URLSearchParams(location.search).get('merenje')
  if (!q) return
  sessionStorage.setItem('proba_staro', q === 'staro' ? '1' : '0')
  var L = function (k, v) { localStorage.setItem('fon_' + k, typeof v === 'string' ? v : JSON.stringify(v)) }
  var licno = { group: 'C1', year: '3', program: 'Informacioni sistemi i tehnologije', lastName: 'Petrović', semester: 'Zimski 2026/27' }
  for (var k in licno) { L('saved_' + k, licno[k]); sessionStorage.setItem('fon_' + k, licno[k]) }
  ;['notif_intro_seen', 'tutorial_seen', 'uvod_viden', 'app_tour_seen', 'prev_subjects_intro_seen', 'kalendar_intro_seen', 'moji_termini_intro_seen'].forEach(function (k) { L(k, '1') })
  L('install_banner_skriven', new Date().toISOString())
  L('raspored_prikaz', '"list"'); L('rokovi_prikaz', '"calendar"')
  var predmeti = {}
  ;['Baze podataka 2', 'Internet tehnologije', 'Modelovanje poslovnih procesa', 'Napredna analiza podataka', 'Osnove kvaliteta', 'Teorija odlučivanja', 'Projektovanje softvera', 'Teorija sistema', 'Operaciona istraživanja 1', 'Projektovanje informacionih sistema', 'Računarske mreže i telekomunikacije'].forEach(function (p) { predmeti[p] = true })
  if (!new URLSearchParams(location.search).get('svi')) L('subjects_C1', predmeti); else localStorage.removeItem('fon_subjects_C1')

  var N = 1, sad = function () { return performance.now() }
  var nraf = window.requestAnimationFrame.bind(window), NMC = window.MessageChannel
  var pozivaRaf = 0, pocetak = 0, zadnjiT = -1, tudje = 0, kadrovi = null, zadaci = 0
  function cekaj(ms) { var k = sad() + ms; while (sad() < k); }
  var kraj = new NMC()
  kraj.port1.onmessage = function () {
    var rad = Math.max(0, sad() - pocetak - tudje)
    if (kadrovi && kadrovi.length) kadrovi[kadrovi.length - 1].rad = rad
    if (N > 1) cekaj((N - 1) * rad)
  }
  function omotaj(cb, t) {
    if (t !== zadnjiT) {
      zadnjiT = t; pocetak = sad(); tudje = 0
      if (kadrovi) kadrovi.push({ t: t, rad: 0 })
      kraj.port2.postMessage(0)
    }
    cb(t)
  }
  window.requestAnimationFrame = function (cb) { pozivaRaf++; return nraf(function (t) { omotaj(cb, t) }) }
  // React crta stranu u ovim zadacima; usporavaju se isto kao kadrovi.
  window.MessageChannel = function () {
    var c = new NMC(), h = null
    Object.defineProperty(c.port1, 'onmessage', {
      set: function (f) {
        h = f
        c.port1.addEventListener('message', function (e) {
          var s = sad(); h.call(c.port1, e); var r = sad() - s; zadaci += r
          if (N > 1) cekaj((N - 1) * r)
          tudje += sad() - s
        })
        c.port1.start()
      }, get: function () { return h },
    })
    return c
  }
  var spc = Element.prototype.setPointerCapture
  Element.prototype.setPointerCapture = function (id) { try { spc.call(this, id) } catch (e) {} }

  var pauza = function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  function usporeno(f) { var s = sad(); f(); var r = sad() - s; zadaci += r; if (N > 1) cekaj((N - 1) * r); tudje += sad() - s }
  function dugme(gde, ime) {
    return [].slice.call(document.querySelectorAll((gde === 'dole' ? 'nav' : 'header') + ' button')).find(function (b) {
      return b.offsetWidth && (b.textContent.trim() === ime || b.getAttribute('aria-label') === ime)
    })
  }
  function meri(ms, radnja) {
    return new Promise(function (gotovo) {
      kadrovi = []; zadaci = 0
      var od = sad(), i = 0
      function petlja() {
        if (sad() - od > ms) { var k = kadrovi; kadrovi = null; gotovo({ k: k, zadaci: zadaci }); return }
        radnja(i++); window.requestAnimationFrame(petlja)
      }
      window.requestAnimationFrame(petlja)
    })
  }
  var dodir = function (gde, ime) { return function () { return meri(700, function (i) { if (i === 2) usporeno(function () { dugme(gde, ime).click() }) }) } }
  function prevuci(gde, a, b) {
    return function () {
      var A = dugme(gde, a), ra = A.getBoundingClientRect(), rb = dugme(gde, b).getBoundingClientRect()
      var x0 = ra.left + ra.width / 2, dx = rb.left + rb.width / 2 - x0, y = ra.top + ra.height / 2, od = 0, faza = 0
      var ev = function (t, x) { A.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: 1, clientX: x, clientY: y })) }
      return meri(1000, function () {
        // Prst se kreće 300 ms bez obzira na to koliko kadrova stane.
        usporeno(function () {
          if (faza === 0) { faza = 1; od = sad(); ev('pointerdown', x0) }
          else if (faza === 1) { var u = Math.min(1, (sad() - od) / 300); ev('pointermove', x0 + dx * u); if (u === 1) { faza = 2; ev('pointerup', x0 + dx) } }
        })
      })
    }
  }
  function sazmi(ime, probe) {
    var raz = [], rad = [], z = 0
    probe.forEach(function (p) { z += p.zadaci; p.k.forEach(function (f, i) { rad.push(f.rad); if (i) raz.push(f.t - p.k[i - 1].t) }) })
    var s = function (a) { return a.slice().sort(function (x, y) { return x - y }) }, R = s(raz), W = s(rad)
    var kv = function (a, p) { return +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) }
    var ud = function (a, g) { return +(100 * a.filter(function (x) { return x > g }).length / a.length).toFixed(1) }
    return N + 'x ' + ime + ' | kadrova ' + raz.length + ' | razmak med ' + kv(R, .5) + ' p95 ' + kv(R, .95) + ' max ' + kv(R, 1) + ' | >17.5ms ' + ud(raz, 17.5) + '% >33.5ms ' + ud(raz, 33.5) + '% | rad po kadru med ' + kv(W, .5) + ' p95 ' + kv(W, .95) + ' max ' + kv(W, 1) + ' | React i dogadjaji po radnji ' + (z / probe.length).toFixed(1) + ' ms'
  }
  async function niz(ime, koraci, puta) {
    var probe = []
    for (var i = 0; i < puta; i++) for (var j = 0; j < koraci.length; j++) { probe.push(await koraci[j]()); await pauza(250) }
    pisi(sazmi(ime, probe))
  }
  var pre
  function pisi(s) { pre.textContent += s + '\n' }
  async function kreni() {
    pre = document.createElement('pre'); pre.setAttribute('role', 'region'); pre.setAttribute('aria-label', 'merenje')
    pre.style.cssText = 'position:absolute;left:0;top:0;z-index:99;font:9px monospace;background:#fff;color:#000;display:none;white-space:pre-wrap'
    document.body.appendChild(pre)
    var staro = q === 'staro'
    pisi((staro ? 'STARO' : 'NOVO') + ' ' + innerWidth + 'x' + innerHeight + ' dpr ' + devicePixelRatio)
    await pauza(2500)
    // Prvi krug samo učita sve strane.
    for (var p of ['Rokovi', 'Izmena', 'Raspored']) { dugme('dole', p).click(); await pauza(1800) }
    // Mirovanje: 3 s bez ičega.
    var prom = 0, mo = new MutationObserver(function (m) { prom += m.length }); mo.observe(document.documentElement, { attributes: true, childList: true, subtree: true })
    var p0 = pozivaRaf; await pauza(3000); mo.disconnect()
    pisi('mirovanje 3 s: kadrova ' + (pozivaRaf - p0) + ', promena u DOM-u ' + prom + ', animacija u toku ' + document.getAnimations().filter(function (a) { return a.playState === 'running' }).length)
    var prazno = await meri(800, function () {}); pisi(sazmi('prazna petlja', [prazno]))
    for (var n of [1, 4, 6]) {
      N = n
      await niz('dodir Lista/Sedmica', [dodir('gore', 'Sedmica'), dodir('gore', 'Lista')], 4)
      if (!staro) await niz('prevlacenje Lista/Sedmica', [prevuci('gore', 'Lista', 'Sedmica'), prevuci('gore', 'Sedmica', 'Lista')], 3)
      await niz('dodir donji meni', [dodir('dole', 'Rokovi'), dodir('dole', 'Izmena'), dodir('dole', 'Raspored')], 3)
      if (!staro) await niz('prevlacenje donji meni', [prevuci('dole', 'Raspored', 'Rokovi'), prevuci('dole', 'Rokovi', 'Raspored')], 3)
      N = 1
    }
    pre.style.display = 'block'; pisi('KRAJ')
  }
  window.addEventListener('load', function () { kreni().catch(function (e) { pre.style.display = 'block'; pisi('GRESKA ' + e.stack) }) })
})()
