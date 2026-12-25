// Chiffrement : ECDH P-256 + HKDF + AES-GCM. La clé privée est elle-même chiffrée
// avec une phrase (PBKDF2, 600 000 tours). Marche dans le navigateur et dans Node.
const te = new TextEncoder();
const {subtle} = crypto;
const TOURS = 600000, PREFIXE = 'TABLEAU1-', INFO = te.encode('tableau donnees v1');

export const alea = (n) => crypto.getRandomValues(new Uint8Array(n));
export const coller = (...l) => { const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
export const texte64 = (b) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const octets64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const empreinte = async (b) => new Uint8Array(await subtle.digest('SHA-256', b));

// accents, majuscules et tirets ne comptent pas
export const normaliser = (p) => p.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s\-_]+/g, ' ').trim();

const verrou = async (phrase, sel, tours) => {
  const base = await subtle.importKey('raw', te.encode(normaliser(phrase)), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
};

export const creer = async (phrase) => {
  const paire = await subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const publique = new Uint8Array(await subtle.exportKey('raw', paire.publicKey)), privee = await subtle.exportKey('pkcs8', paire.privateKey);
  const sel = alea(16), iv = alea(12), tours = new Uint8Array(4); new DataView(tours.buffer).setUint32(0, TOURS);
  const ferme = new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv, additionalData: publique}, await verrou(phrase, sel, TOURS), privee));
  const corps = coller(Uint8Array.of(1), tours, sel, iv, publique, ferme);
  return PREFIXE + texte64(coller(corps, (await empreinte(corps)).slice(0, 4)));
};

export const lire = async (texte) => {
  const t = String(texte).replace(/\s+/g, ''); if (!t.startsWith(PREFIXE)) throw new Error('format');
  const b = octets64(t.slice(PREFIXE.length)), corps = b.slice(0, -4), somme = (await empreinte(corps)).slice(0, 4);
  if (corps[0] !== 1 || corps.length < 200 || !somme.every((x, i) => x === b[b.length - 4 + i])) throw new Error('clé incomplète');
  return {texte: t, tours: new DataView(corps.buffer, corps.byteOffset + 1, 4).getUint32(0), sel: corps.slice(5, 21), iv: corps.slice(21, 33), publique: corps.slice(33, 98), ferme: corps.slice(98)};
};

export const ouvrir = async (cle, phrase) => {
  const v = await verrou(phrase, cle.sel, cle.tours);
  const privee = await subtle.decrypt({name: 'AES-GCM', iv: cle.iv, additionalData: cle.publique}, v, cle.ferme);
  return subtle.importKey('pkcs8', privee, {name: 'ECDH', namedCurve: 'P-256'}, false, ['deriveBits']);
};

const commune = async (privee, autre, sel, usage) => {
  const pub = await subtle.importKey('raw', autre, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const bits = await subtle.deriveBits({name: 'ECDH', public: pub}, privee, 256);
  const h = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: sel, info: INFO}, h, {name: 'AES-GCM', length: 256}, false, [usage]);
};

export const chiffrer = async (publique, donnees) => {
  const p = await subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']), une = new Uint8Array(await subtle.exportKey('raw', p.publicKey)), iv = alea(12);
  const k = await commune(p.privateKey, publique, coller(une, publique), 'encrypt');
  return coller(Uint8Array.of(1), une, iv, new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv, additionalData: publique}, k, donnees)));
};

export const dechiffrer = async (privee, publique, b) => {
  if (b[0] !== 1) throw new Error('version');
  const une = b.slice(1, 66), iv = b.slice(66, 78), k = await commune(privee, une, coller(une, publique), 'decrypt');
  return new Uint8Array(await subtle.decrypt({name: 'AES-GCM', iv, additionalData: publique}, k, b.slice(78)));
};
