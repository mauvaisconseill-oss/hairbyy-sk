
/* ─── CONFIG (remplir quand Supabase est prêt) ─── */
const DEMO = true;
const CFG = {
  supaUrl: "",
  supaKey: "",
  paypal: "https://www.paypal.me/HairbyySamakueyi/10",
};

/* ─── NAV ─── */
window.addEventListener('scroll', () => document.getElementById('nav').classList.toggle('up', scrollY > 60));

/* ─── TABS SERVICES ─── */
function showTab(id, btn) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('on'));
  document.getElementById('panel-' + id).classList.add('on');
  btn.classList.add('on');
}

/* ─── CUSTOM SELECT PRESTATION ─── */
function toggleCsel(e) {
  e.stopPropagation();
  document.getElementById('csel').classList.toggle('open');
}
function chooseSrv(el) {
  const val = el.textContent.trim();
  document.getElementById('csel-val').textContent = val;
  document.getElementById('b-service').value = val;
  document.querySelectorAll('.csel-opt').forEach(o => o.classList.remove('chosen'));
  el.classList.add('chosen');
  document.getElementById('csel').classList.remove('open');
}
document.addEventListener('click', () => document.getElementById('csel').classList.remove('open'));

/* ─── CLIC SUR UN SERVICE → pré-sélectionne + scroll ─── */
function pickService(nom, prix) {
  document.querySelectorAll('.srv-row').forEach(r => r.classList.remove('selected'));
  event.currentTarget.classList.add('selected');
  // Trouver l'option dans le custom select
  const opts = document.querySelectorAll('.csel-opt');
  for (let o of opts) {
    if (o.textContent.trim().startsWith(nom)) { chooseSrv(o); break; }
  }
  document.getElementById('reserver').scrollIntoView({ behavior: 'smooth' });
}

/* ─── SLOTS (créneaux dispo) ─── */
const TIMES = ['10:00', '14:00', '18:00', '20:00'];
function slotKey(d, t) { return 'hbsk_slot_' + d + '_' + t; }
function isBlocked(d, t) { return localStorage.getItem(slotKey(d, t)) === '1'; }
function isTaken(d, t) {
  const resa = JSON.parse(localStorage.getItem('hbsk_reservations') || '[]');
  return resa.some(r => r.date === d && r.heure === t && r.statut !== 'refusé');
}

function updateSlots() {
  const d = document.getElementById('b-date').value;
  const container = document.getElementById('b-slots');
  document.getElementById('b-heure').value = '';
  if (!d) { container.innerHTML = '<span class="no-slots">Sélectionnez d\'abord une date</span>'; return; }
  let html = '';
  const dObj = new Date(d + 'T00:00:00');
  const isSunday = dObj.getDay() === 0;
  TIMES.forEach(t => {
    const taken = isTaken(d, t);
    const blocked = isBlocked(d, t);
    let cls = 'b-slot avail';
    let extra = '';
    if (taken) { cls = 'b-slot taken'; extra = ' (Pris)'; }
    else if (blocked) { cls = 'b-slot blocked'; extra = ' (Indisponible)'; }
    const sunNote = (isSunday && !taken && !blocked) ? '<br><small style="font-size:.6rem;color:var(--gold)">+25€</small>' : '';
    html += `<button class="${cls}" onclick="selectSlot('${t}',this)" ${taken||blocked?'disabled':''}>${t}${extra}${sunNote}</button>`;
  });
  container.innerHTML = html;
}

function selectSlot(t, btn) {
  document.querySelectorAll('.b-slot').forEach(s => s.classList.remove('chosen'));
  btn.classList.add('chosen');
  document.getElementById('b-heure').value = t;
}

/* ─── DATE MIN = aujourd'hui ─── */
(function() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth()+1).padStart(2,'0');
  const d = String(today.getDate()).padStart(2,'0');
  document.getElementById('b-date').min = `${y}-${m}-${d}`;
})();

/* ─── DÉPLACEMENT ─── */
const CHAMPIGNY = { lat: 48.8175, lon: 2.5154 };
const IDF_DEPTS = ['75','77','78','91','92','93','94','95'];

function setDep(val, btn) {
  document.getElementById('b-dep').value = val;
  document.querySelectorAll('.dep-yn').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  const detail = document.getElementById('dep-detail');
  if (val === 'oui') {
    detail.classList.add('show');
  } else {
    detail.classList.remove('show');
    document.getElementById('b-dep-dist').value = '';
    document.getElementById('dep-city').value = '';
    resetDepResult();
  }
}

function resetDepResult() {
  const r = document.getElementById('dep-result');
  r.className = 'dep-result'; r.textContent = '';
  document.querySelectorAll('.dep-opt').forEach(o => o.classList.remove('auto-on'));
  document.getElementById('b-dep-dist').value = '';
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = x => x * Math.PI / 180;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
  return Math.round(R * 2 * Math.asin(Math.sqrt(a)));
}

async function calcDist() {
  const city = document.getElementById('dep-city').value.trim();
  if (!city) return;

  const btn = document.querySelector('.dep-calc-btn');
  const res = document.getElementById('dep-result');
  btn.disabled = true;
  res.className = 'dep-result loading';
  res.textContent = '📍 Recherche en cours…';
  resetDepResult();
  res.className = 'dep-result loading';
  res.textContent = '📍 Recherche en cours…';

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city + ', France')}&format=json&limit=3&addressdetails=1&countrycodes=fr`;
    const resp = await fetch(url, { headers: { 'Accept-Language': 'fr' } });
    const data = await resp.json();

    if (!data.length) {
      res.className = 'dep-result err';
      res.textContent = '❌ Ville introuvable. Essayez avec un code postal ou un nom plus précis.';
      btn.disabled = false; return;
    }

    const place = data[0];
    const postcode = place.address?.postcode || '';
    const dept = postcode.slice(0, 2);
    const nom = place.display_name.split(',').slice(0,2).join(',').trim();
    const lat = parseFloat(place.lat), lon = parseFloat(place.lon);
    const km = haversine(CHAMPIGNY.lat, CHAMPIGNY.lon, lat, lon);

    // Vérification IDF
    if (!IDF_DEPTS.includes(dept)) {
      res.className = 'dep-result err';
      res.textContent = `❌ ${nom} semble être hors Île-de-France. Le déplacement n'est disponible qu'en IDF.`;
      btn.disabled = false; return;
    }

    // Cas < 5km
    if (km < 5) {
      res.className = 'dep-result ok';
      res.textContent = `📍 ${nom} · ${km} km de Champigny — Pas de supplément de déplacement pour cette distance 🎉`;
      document.getElementById('b-dep-dist').value = `${nom} (${km} km · pas de supplément)`;
      btn.disabled = false; return;
    }

    // Cas > 50km
    if (km > 50) {
      res.className = 'dep-result err';
      res.textContent = `❌ ${nom} · ${km} km de Champigny — Trop loin, le déplacement n'est disponible que jusqu'à 50 km.`;
      btn.disabled = false; return;
    }

    // Sélection automatique du tier
    let tier, price, tierId;
    if (km <= 10)       { tier = '5-10 km';  price = '+20€'; tierId = 'dep-tier-1'; }
    else if (km <= 30)  { tier = '10-30 km'; price = '+35€'; tierId = 'dep-tier-2'; }
    else                { tier = '30-50 km'; price = '+50€'; tierId = 'dep-tier-3'; }

    document.querySelectorAll('.dep-opt').forEach(o => o.classList.remove('auto-on'));
    document.getElementById(tierId).classList.add('auto-on');

    document.getElementById('b-dep-dist').value = `${nom} · ${km} km · ${tier} (${price})`;

    res.className = 'dep-result ok';
    res.innerHTML = `📍 <strong>${nom}</strong> · <strong>${km} km</strong> de Champigny-sur-Marne<br>→ Supplément déplacement : <strong>${price}</strong>`;

  } catch(e) {
    res.className = 'dep-result warn';
    res.textContent = '⚠️ Calcul automatique indisponible hors ligne — sélectionnez votre tranche manuellement ci-dessous, ou ce calcul fonctionnera automatiquement quand le site sera en ligne.';
    // Rendre les tuiles cliquables manuellement en fallback
    document.querySelectorAll('.dep-opt').forEach((o, i) => {
      o.onclick = () => {
        document.querySelectorAll('.dep-opt').forEach(x => x.classList.remove('auto-on'));
        o.classList.add('auto-on');
        const prices = ['+20€','+35€','+50€'], tiers = ['5-10 km','10-30 km','30-50 km'];
        document.getElementById('b-dep-dist').value = (city || 'Ville non calculée') + ' · ' + tiers[i] + ' (' + prices[i] + ')';
      };
    });
  }
  btn.disabled = false;
}

/* ─── UPLOAD ─── */
function showFileName(input) {
  document.getElementById('b-fname').textContent = input.files[0] ? '✓ ' + input.files[0].name : '';
}

/* ─── SOUMISSION RÉSERVATION ─── */
function showAlert(msg) {
  const el = document.getElementById('b-alert');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => el.style.display = 'none', 4000);
}

async function submitBooking() {
  const service = document.getElementById('b-service').value;
  const date = document.getElementById('b-date').value;
  const heure = document.getElementById('b-heure').value;
  const nom = document.getElementById('b-nom').value.trim();
  const tel = document.getElementById('b-tel').value.trim();
  const email = document.getElementById('b-email').value.trim();
  const capture = document.getElementById('b-capture').files[0];

  const dep = document.getElementById('b-dep').value;
  const depDist = document.getElementById('b-dep-dist').value;
  const address = document.getElementById('b-address') ? document.getElementById('b-address').value.trim() : '';

  if (!service) { showAlert('① Veuillez choisir une prestation.'); return; }
  if (!date) { showAlert('② Veuillez choisir une date.'); return; }
  if (!heure) { showAlert('② Veuillez choisir un créneau horaire.'); return; }
  if (dep === 'oui' && !address) { showAlert('③ Veuillez indiquer votre adresse complète pour le déplacement.'); return; }
  if (!nom || !tel || !email) { showAlert('④ Veuillez remplir nom, téléphone et email.'); return; }
  if (!capture) { showAlert('⑤ Veuillez ajouter la capture de votre paiement PayPal.'); return; }

  if (DEMO) {
    const resa = JSON.parse(localStorage.getItem('hbsk_reservations') || '[]');
    resa.push({
      id: Date.now(),
      service, date, heure, nom, tel, email,
      deplacement: dep === 'oui' ? (depDist || 'Oui') : 'Non',
      adresse: dep === 'oui' ? address : '',
      capture: capture.name,
      statut: 'en attente',
      createdAt: new Date().toISOString()
    });
    localStorage.setItem('hbsk_reservations', JSON.stringify(resa));
    document.getElementById('b-form').style.display = 'none';
    document.getElementById('b-success').style.display = 'block';
    return;
  }

  // PRODUCTION : brancher Supabase ici
  // const supabase = window.supabase.createClient(CFG.supaUrl, CFG.supaKey);
  // ... upload capture + insert reservation
}

/* ─── AVIS ─── */
let rating = 0;
document.querySelectorAll('#sp span').forEach(s => {
  s.addEventListener('click', () => {
    rating = +s.dataset.v;
    document.querySelectorAll('#sp span').forEach((x,i) => x.classList.toggle('lit', i < rating));
  });
});
function loadAvis() {
  (JSON.parse(localStorage.getItem('hbsk_avis') || '[]')).forEach(addCard);
}
function addCard(a) {
  const d = document.createElement('div');
  d.className = 'avis-card';
  d.innerHTML = `<div class="avis-stars">${'★'.repeat(a.r)}${'☆'.repeat(5-a.r)}</div><p class="avis-txt">"${a.t}"</p><p class="avis-author">${a.n}${a.p?' · '+a.p:''}</p>`;
  document.getElementById('avis-grid').appendChild(d);
}
function postAvis() {
  const n=document.getElementById('an').value.trim(), t=document.getElementById('at').value.trim(), p=document.getElementById('ap').value.trim();
  if (!n||!t||!rating) { alert('Merci de remplir tous les champs et choisir une note.'); return; }
  const a = {n,t,p,r:rating};
  const arr = JSON.parse(localStorage.getItem('hbsk_avis')||'[]');
  arr.push(a); localStorage.setItem('hbsk_avis', JSON.stringify(arr));
  addCard(a);
  document.getElementById('an').value=''; document.getElementById('at').value=''; document.getElementById('ap').value='';
  rating=0; document.querySelectorAll('#sp span').forEach(s=>s.classList.remove('lit'));
  alert('Merci pour votre avis ! 😊');
}
loadAvis();

/* ─── GO ADMIN ─── */
function goAdmin() { window.location.href = 'admin.html'; }


