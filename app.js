import {creer, lire, ouvrir, dechiffrer, normaliser, empreinte, texte64, alea} from './coffre.js';
import {demarrer} from './moteur.js';
import MOTS from './mots.js';

const $ = (s) => document.querySelector(s), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
try { document.documentElement.classList.toggle('sombre', localStorage.getItem('mz-nuit2') === '1'); } catch (e) { /* clair par défaut */ }
const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem('tableau:' + k); if (v === null) localStorage.removeItem('tableau:' + k); else localStorage.setItem('tableau:' + k, v); } catch (e) { return null; } return v; };
const montrer = (vue, focus) => { document.querySelectorAll('[data-vue]').forEach((s) => { s.hidden = s.dataset.vue !== vue; }); if (focus) $(focus).focus(); };
const bulle = (t) => { const b = $('#bulle'); b.textContent = t; b.hidden = false; clearTimeout(bulle.t); bulle.t = setTimeout(() => { b.hidden = true; }, 3200); };
const copier = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };

// clé gardée sur l'appareil, seulement si on l'a demandé (elle ne peut pas en être extraite)
const base = () => new Promise((ok, non) => { const r = indexedDB.open('tableau', 1); r.onupgradeneeded = () => r.result.createObjectStore('cles'); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const armoire = async (mode, f) => { try { const d = await base(); return await new Promise((ok, non) => { const t = d.transaction('cles', mode), r = f(t.objectStore('cles')); t.oncomplete = () => ok(r && r.result); t.onerror = () => non(t.error); }); } catch (e) { return null; } };

let cle = null, privee = null, vie = null, derniere = '', garde = false;
const charger = async (f) => fetch(f, {cache: 'no-store'});
// dernière copie chiffrée gardée sur l'appareil : elle s'ouvre tout de suite, sans attendre le réseau
const enReserve = async (f) => { try { const r = await caches.match(new URL(f, location.origin + location.pathname).href); return r && r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch (e) { return null; } };

// ---------- créer le code
let mots = [], libre = false;
const tirer = () => { const n = new Uint16Array(alea(12).buffer); mots = [...n].map((x) => MOTS[x % 2048]); $('#mots').replaceChildren(...mots.map((m) => { const li = document.createElement('li'); li.textContent = m; return li; })); };
const versConfirmer = (l) => {
  libre = l; $('#phrase1').value = ''; $('#erreur1').textContent = ''; $('#suivi1').textContent = '';
  $('#titre-confirmer').textContent = l ? 'Écris ta phrase' : 'Retape tes six mots';
  $('#aide-confirmer').textContent = l ? 'Au moins 5 mots, et rien de connu : pas de proverbe, pas de paroles, pas de nom de famille.' : 'Pour être sûr que tu les as bien gardés.';
  montrer('confirmer', '#phrase1');
};
$('#autre').onclick = tirer;
$('#copier-mots').onclick = async () => bulle(await copier(mots.join(' ')) ? "Copié. Colle-les dans Mots de passe, pas dans une conversation." : 'Copie impossible, note-les à la main.');
$('#notes').onclick = () => versConfirmer(false);
// l'aide arrive pendant qu'on écrit, sans attendre le bouton
const suivre = () => {
  const s = $('#suivi1'), v = $('#phrase1').value, l = normaliser(v).split(' ').filter(Boolean), n = l.length; $('#erreur1').textContent = ''; s.className = 'ac-suivi'; if (!n) { s.textContent = ''; return; }
  if (libre) { const bon = new Set(l).size >= 5 && l.join(' ').length >= 24; s.textContent = bon ? 'Ta phrase est assez longue' : n + (n > 1 ? ' mots' : ' mot') + ' sur 5 au moins'; s.classList.toggle('oui', bon); return; }
  const m = mots.map(normaliser), finis = /\s$/.test(v) || n > 6 ? n : n - 1, faux = l.slice(0, finis).findIndex((x, i) => x !== m[i]);
  if (faux >= 0) { s.textContent = faux > 5 ? 'Il y a un mot en trop' : 'Le mot ' + (faux + 1) + ' ne correspond pas'; s.classList.add('non'); return; }
  const bon = l.join(' ') === m.join(' '); s.textContent = bon ? 'Les six mots sont bons' : n + (n > 1 ? ' mots' : ' mot') + ' sur 6'; s.classList.toggle('oui', bon);
};
$('#phrase1').addEventListener('input', suivre);
$('#phrase2').addEventListener('input', () => { const n = normaliser($('#phrase2').value).split(' ').filter(Boolean).length; $('#erreur2').textContent = ''; $('#suivi2').textContent = n ? n + (n > 1 ? ' mots écrits' : ' mot écrit') : ''; });
$('#mienne').onclick = () => versConfirmer(true);
$('#retour').onclick = () => montrer('choisir');
document.querySelectorAll('[data-voir]').forEach((b) => { b.onclick = () => { const i = $('#' + b.dataset.voir), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Cacher' : 'Voir'; b.setAttribute('aria-pressed', String(v)); }; });
const refuser = (champ, zone, texte) => { $(zone).textContent = texte; $(zone.replace('erreur', 'suivi')).textContent = ''; const c = $(champ).parentElement; c.classList.remove('non'); void c.offsetWidth; c.classList.add('non'); $(champ).focus(); };

$('#form-confirmer').onsubmit = async (e) => {
  e.preventDefault(); const p = $('#phrase1').value, n = normaliser(p), b = e.submitter || $('#form-confirmer .ac-fort');
  if (!libre && n !== normaliser(mots.join(' '))) return refuser('#phrase1', '#erreur1', "Ce ne sont pas les mêmes mots. Vérifie l'ordre.");
  if (libre && (new Set(n.split(' ')).size < 5 || n.length < 24)) return refuser('#phrase1', '#erreur1', 'Trop facile à deviner. Il faut au moins 5 mots différents.');
  b.classList.add('charge'); b.disabled = true;
  try { const t = await creer(p); memo('cle', t); mots = []; $('#mots').replaceChildren(); $('#phrase1').value = ''; voirCle(t); }
  catch (x) { refuser('#phrase1', '#erreur1', "Ça n'a pas marché sur ce navigateur. Essaie avec Safari ou Chrome à jour."); }
  b.classList.remove('charge'); b.disabled = false;
};

// ---------- envoyer la clé
const voirCle = (t) => { $('#cle').textContent = t; montrer('envoyer', '#copier-cle'); };
$('#copier-cle').onclick = async () => { const ok = await copier($('#cle').textContent), s = $('#copier-cle span'); s.textContent = ok ? 'Copiée' : 'Sélectionne le texte au-dessus'; setTimeout(() => { s.textContent = 'Copier la clé'; }, 2200); };
{ const b = $('#refaire'); let t; const refaire = () => { memo('cle', null); b.classList.remove('tenu'); tirer(); montrer('choisir'); };
  const debut = () => { b.classList.add('tenu'); t = setTimeout(refaire, 1200); }, fin = () => { clearTimeout(t); b.classList.remove('tenu'); };
  b.onpointerdown = debut; b.onpointerup = b.onpointerleave = b.onpointercancel = fin; b.oncontextmenu = (e) => e.preventDefault();
  b.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); debut(); } }; b.onkeyup = fin; }

// ---------- ouvrir
const poser = (paquet) => {
  if (vie) vie.arreter(); const ancre = location.hash;
  const racine = $('#dash-root'), doc = new DOMParser().parseFromString(paquet.page, 'text/html'), code = [...doc.querySelectorAll('script')].map((s) => { s.remove(); return s.textContent; }).join('\n');
  document.querySelectorAll('style[data-tableau]').forEach((s) => s.remove());
  doc.querySelectorAll('style').forEach((s) => { const n = document.createElement('style'); n.dataset.tableau = ''; n.textContent = s.textContent; document.head.append(n); s.remove(); });
  doc.querySelectorAll('meta').forEach((m) => m.remove());
  racine.replaceChildren(...[...doc.body.childNodes].map((n) => document.adoptNode(n)));
  vie = demarrer(racine, paquet);
  const outil = racine.querySelector('#nuit');
  if (outil) { const v = document.createElement('button'); v.type = 'button'; v.className = 'mz-theme'; v.setAttribute('aria-label', 'Verrouiller'); v.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 10.500V8a4.500 4.500 0 0 1 9 0v2.500M6 10.500h12V20H6zM12 14.500v2"/></svg><span class="mz-nomb" aria-hidden="true">Verrou</span>'; v.onclick = verrouiller; outil.before(v); }
  const mz = racine.querySelector('.mz'), teinte = () => { const s = mz ? getComputedStyle(mz) : null, lis = (n, d) => (s && s.getPropertyValue(n).trim()) || d; document.documentElement.style.setProperty('--fond', lis('--color-bg', '#dce3e9')); document.documentElement.style.setProperty('--tete', lis('--tete', '#17181a')); document.documentElement.classList.toggle('sombre', !!mz && mz.classList.contains('nuit')); document.querySelector('meta[name=theme-color]').content = lis('--tete', '#17181a'); };
  if (mz) new MutationObserver(teinte).observe(mz, {attributes: true, attributeFilter: ['class']});
  if (ancre) history.replaceState(null, '', ancre);
  return new Promise((ok, non) => { const u = URL.createObjectURL(new Blob(['(()=>{' + code + '\n})()'], {type: 'text/javascript'})), s = document.createElement('script'); s.src = u; s.onload = () => { URL.revokeObjectURL(u); s.remove(); teinte(); ok(); }; s.onerror = non; racine.hidden = false; document.body.append(s); });
};
const dernieres = async () => { const r = await charger('donnees.bin'); if (!r.ok) throw new Error('donnees'); return new Uint8Array(await r.arrayBuffer()); };
const paquetDe = async (b) => JSON.parse(new TextDecoder().decode(await dechiffrer(privee, cle.publique, b)));
let avance = null;
const entrer = async (anime, reserve) => {
  // toute première ouverture sur cet appareil : elle finit en victoire, le temps que les données arrivent
  const fin = anime && !memo('connu') ? (montrer('prete'), new Promise((ok) => setTimeout(ok, calme ? 900 : 1700))) : null;
  const b = reserve || (avance && await avance) || await dernieres(), paquet = await paquetDe(b); derniere = texte64(await empreinte(b)); await fin; memo('connu', '1'); memo('cle', null);
  const racine = document.documentElement, acc = $('#accueil'), poseTout = async () => { acc.hidden = true; await poser(paquet); };
  if (!anime || calme || !document.startViewTransition) { await poseTout(); }
  else { racine.classList.add('ac-vt'); const t = document.startViewTransition(poseTout); await t.ready.then(() => { const R = Math.hypot(innerWidth, innerHeight); racine.animate({clipPath: ['circle(0px at 50% 72%)', `circle(${R}px at 50% 72%)`]}, {duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)'}); }).catch(() => {}); t.finished.finally(() => racine.classList.remove('ac-vt')); await t.updateCallbackDone; }
  if (!navigator.onLine && paquet.maj) bulle('Sans réseau, données du ' + new Date(paquet.maj).toLocaleDateString('fr-BE', {day: 'numeric', month: 'long'}));
};
$('#form-ouvrir').onsubmit = async (e) => {
  e.preventDefault(); const p = $('#phrase2').value, b = e.submitter || $('#form-ouvrir .ac-fort'); if (!p.trim()) return refuser('#phrase2', '#erreur2', 'Écris ta phrase.');
  $('#erreur2').textContent = ''; b.classList.add('charge'); b.disabled = true;
  try { privee = await ouvrir(cle, p); } catch (x) { privee = null; }
  if (!privee) { b.classList.remove('charge'); b.disabled = false; return refuser('#phrase2', '#erreur2', "Ce n'est pas la bonne phrase. Vérifie l'ordre des mots."); }
  try {
    garde = $('#rester').checked; $('#phrase2').value = '';
    if (garde) await armoire('readwrite', (s) => s.put({privee, cle: cle.texte}, 'cle')); else await armoire('readwrite', (s) => s.delete('cle'));
    await entrer(true);
  } catch (x) { console.error(x); montrer('ouvrir'); refuser('#phrase2', '#erreur2', 'La phrase est bonne, mais les données ne se chargent pas. Réessaie dans un moment.'); }
  b.classList.remove('charge'); b.disabled = false;
};
async function verrouiller() { await armoire('readwrite', (s) => s.delete('cle')); history.replaceState(null, '', location.pathname); location.reload(); }

// vérifie en arrière-plan s'il y a du nouveau, sans bloquer l'écran
const rafraichir = async () => {
  try { const b = await dernieres(), h = texte64(await empreinte(b)); if (h === derniere) return; const p = await paquetDe(b), y = scrollY; derniere = h; await poser(p); scrollTo(0, y); bulle('Données mises à jour'); } catch (e) { /* la version affichée reste bonne */ }
};
const verifier = async () => {
  try { const r = await charger('cle.json'); if (r.ok && (await lire((await r.json()).cle)).texte !== cle.texte) return verrouiller(); } catch (e) { /* sans réseau, rien à vérifier */ }
  return rafraichir();
};

// nouvelles données au retour dans l'appli, verrouillage après 15 minutes d'absence
let parti = 0, vu = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { parti = Date.now(); return; }
  if (!privee) { if (!$('[data-vue=envoyer]').hidden) debut(); return; }
  if (!garde && parti && Date.now() - parti > 9e5) return location.reload();
  if (Date.now() - vu < 6e4) return; vu = Date.now();
  rafraichir();
});

const panne = (t, x) => { $('#titre-panne').textContent = t; $('#texte-panne').textContent = x; montrer('panne'); };
$('#reessayer').onclick = () => location.reload();
async function debut() {
  if (!globalThis.crypto || !crypto.subtle || !globalThis.indexedDB) return panne('Navigateur trop ancien', 'Mets à jour ton téléphone ou ton navigateur, puis rouvre cette page.');
  const g = await armoire('readonly', (s) => s.get('cle'));
  if (g) {
    const b = await enReserve('donnees.bin');
    if (b) { try { cle = await lire(g.cle); privee = g.privee; garde = true; await entrer(false, b); verifier(); return; } catch (e) { privee = null; cle = null; } }
  }
  let r; try { r = await charger('cle.json'); } catch (e) { return panne('Pas de réseau', 'Reconnecte-toi une fois pour charger ton tableau. Après, il marchera aussi sans réseau.'); }
  if (r.status === 404 && !memo('connu')) { const t = memo('cle'); if (t) return voirCle(t); tirer(); return montrer('choisir'); }
  if (!r.ok) return panne('Petit souci', "Le site ne répond pas comme prévu. Réessaie dans quelques minutes.");
  cle = await lire((await r.json()).cle);
  if (g && g.cle === cle.texte) { privee = g.privee; garde = true; try { return await entrer(false); } catch (e) { console.error(e); privee = null; } }
  avance = dernieres().catch(() => null); // les données arrivent pendant qu'on tape
  montrer('ouvrir', matchMedia('(hover:hover)').matches ? '#phrase2' : null);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// bouton principal légèrement attiré par la souris
if (matchMedia('(hover:hover)').matches && !calme) document.querySelectorAll('.ac-fort').forEach((b) => { b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.x) / r.width - .5) * 8 + 'px ' + ((e.clientY - r.y) / r.height - .5) * 6 + 'px'; }); b.addEventListener('pointerleave', () => { b.style.translate = ''; }); });
debut().catch((e) => { console.error(e); panne('Petit souci', "L'appli n'a pas pu s'ouvrir. Réessaie dans un moment."); });
