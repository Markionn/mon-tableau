// node outils/chiffrer.mjs paquet.json : chiffre le paquet pour la clé de cle.json, écrit donnees.bin
import {readFile, writeFile} from 'node:fs/promises';
import {lire, chiffrer} from '../coffre.js';
const ici = new URL('../', import.meta.url), paquet = await readFile(process.argv[2]);
const {cle} = JSON.parse(await readFile(new URL('cle.json', ici), 'utf8')), {publique} = await lire(cle);
JSON.parse(paquet.toString('utf8')); await writeFile(new URL('donnees.bin', ici), await chiffrer(publique, paquet));
console.log('donnees.bin', paquet.length, 'octets chiffrés');
