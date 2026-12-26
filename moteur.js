// Fait vivre la page une fois ouverte : données, calculs, dessins et cases cochées.
const LIEUX = {faits: 'entretiens', etapes_faites: 'projets', taches_faites: 'taches'};
const garde = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('tableau-' + k) || '{}'); localStorage.setItem('tableau-' + k, JSON.stringify(v)); return v; } catch (e) { if (v !== undefined) throw e; return {}; } };

export const demarrer = (racine, {jeux, cases}) => {
  const calculs = {}, memoire = new Map(), dessins = {}, besoins = {}, sales = new Set(), largeurs = new WeakMap(), suites = [];
  let suivi = null;
  const coches = (id) => Object.entries({...((cases || {})[LIEUX[id]] || {}), ...garde(LIEUX[id])}).filter(([, v]) => v).map(([k, v]) => ({id: k, ...v}));
  const data = (id) => {
    if (suivi) suivi.add(id);
    if (LIEUX[id]) return {status: 'ok', data: coches(id)};
    if (calculs[id]) {
      const entrees = calculs[id].inputs.map(data);
      if (memoire.has(id)) return memoire.get(id);
      let r = {status: 'missing', data: []};
      if (entrees.every((e) => e.status === 'ok')) { try { r = {status: 'ok', data: calculs[id].fn(...entrees.map((e) => e.data))}; } catch (e) { r = {status: 'error', data: []}; } }
      memoire.set(id, r); return r;
    }
    return jeux[id] ? {status: 'ok', data: jeux[id]} : {status: 'missing', data: []};
  };
  const dessiner = (el) => {
    const n = el.dataset.draw, f = dessins[n]; if (!f) return;
    if (el.closest('[hidden]')) { sales.add(el); return; }
    sales.delete(el); largeurs.set(el, el.clientWidth);
    const a = document.activeElement, cle = a && el.contains(a) ? a.dataset.cle : null, avant = suivi; suivi = besoins[n] || (besoins[n] = new Set());
    try { f(el); } catch (e) { console.error(n, e); el.textContent = '—'; } finally { suivi = avant; }
    if (cle) { const r = [...el.querySelectorAll('[data-cle]')].find((x) => x.dataset.cle === cle); if (r) r.focus({preventScroll: true}); }
  };
  const tous = (n) => racine.querySelectorAll('[data-draw="' + CSS.escape(n) + '"]').forEach(dessiner);
  const change = (id) => { memoire.clear(); for (const n in besoins) if (besoins[n].has(id)) tous(n); suites.forEach((f) => f()); };
  window.dash = {data, calc: (id, c) => { calculs[id] = c; memoire.delete(id); }, draw: (n, f) => { if (f) dessins[n] = f; tous(n); }, onData: (f) => { suites.push(f); f(); }, setLink: (id) => { if (location.hash === '#' + id) return; if (location.hash) history.pushState(null, '', '#' + id); else { history.replaceState(null, '', '#apercu'); if (id !== 'apercu') history.pushState(null, '', '#' + id); } }};
  window.claude = {use: async (n) => (n !== 'db' ? null : {doc: (chemin) => {
    const [, , lieu, id] = chemin.split('/'), jeu = Object.keys(LIEUX).find((k) => LIEUX[k] === lieu);
    const ecrire = async (v) => { const l = garde(lieu); l[id] = v; garde(lieu, l); change(jeu); };
    return {set: ecrire, delete: () => ecrire(null)};
  }})};
  const voile = new MutationObserver(() => { for (const el of [...sales]) if (!el.closest('[hidden]')) dessiner(el); });
  voile.observe(racine, {attributes: true, attributeFilter: ['hidden'], subtree: true});
  let t; const taille = () => { clearTimeout(t); t = setTimeout(() => racine.querySelectorAll('[data-draw]').forEach((el) => { if (!el.closest('[hidden]') && Math.abs((largeurs.get(el) || 0) - el.clientWidth) > 1) dessiner(el); }), 120); };
  addEventListener('resize', taille);
  return {arreter: () => { voile.disconnect(); removeEventListener('resize', taille); clearTimeout(t); }};
};
