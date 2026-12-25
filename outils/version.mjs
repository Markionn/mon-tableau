// Donne un nouveau numéro à l'appli quand un de ses fichiers change : les appareils prennent alors la nouvelle version.
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const lieu = (f) => fileURLToPath(new URL('../' + f, import.meta.url)), sw = readFileSync(lieu('sw.js'), 'utf8');
const sans = sw.replace(/VERSION = 'tableau-[^']*'/, "VERSION = ''"), h = createHash('sha256').update(sans);
for (const [, f] of sw.match(/const COQUE = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)) if (f !== './') h.update(f).update(readFileSync(lieu(f)));
const v = 'tableau-' + h.digest('hex').slice(0, 10);
writeFileSync(lieu('sw.js'), sw.replace(/VERSION = 'tableau-[^']*'/, `VERSION = '${v}'`)); console.log(v);
