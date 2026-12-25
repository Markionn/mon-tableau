# Mon tableau

Un tableau de bord personnel, installable sur téléphone et ordinateur, qui marche sans réseau.

Ce dépôt est public, mais il ne contient aucune donnée lisible : tout est dans `donnees.bin`, chiffré. Il s'ouvre avec une phrase que seul son propriétaire connaît.

## Comment c'est protégé

- La phrase protège une clé privée (PBKDF2, 600 000 tours, puis AES-GCM). Le résultat est dans `cle.json`.
- Les données sont chiffrées avec la clé publique (ECDH P-256, HKDF, AES-GCM). On peut donc les mettre à jour sans connaître la phrase.
- Le déchiffrement se fait uniquement sur l'appareil. Rien n'est envoyé ailleurs.

## Mettre à jour les données

`node outils/chiffrer.mjs paquet.json` écrit `donnees.bin`. Le paquet est un JSON : `page` (HTML du tableau), `jeux` (un tableau de lignes par jeu de données), `cases` (cases déjà cochées) et `maj` (date). Ne jamais ajouter le paquet au dépôt.

## Changer l'appli

Après une modification de `index.html`, `app.css`, un `.js` ou une icône, lancer `node outils/version.mjs` : il renouvelle le numéro dans `sw.js`, et les appareils prennent la nouvelle version à l'ouverture suivante. Les données, elles, s'affichent depuis l'appareil puis se mettent à jour toutes seules.

Bibliothèques : d3 (ISC), liste de mots BIP-39 (paquet bip39, ISC).
