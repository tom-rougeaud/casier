/*
  Téléchargement des couvertures du Casier (pages rétro : 98, Macintosh, etc.)
  Auteur : Tom Rougeaud  ·  Licence : CC BY-NC 4.0
  Réalisé avec l’aide de l’IA : Claude Haiku 5.5 (Anthropic)

  Lance ce script une fois sur ton ordinateur (Node.js 18 ou plus) :
      node scripts/telecharger-couvertures.js
  Il télécharge dans le dossier covers/ l’image de chaque fiche publiée qui n’en a pas encore.
  Relance ensuite node scripts/generer-seo.js pour que les pages rétro utilisent les images.
*/
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const ressources = JSON.parse(fs.readFileSync(path.join(__dirname, 'ressources.json'), 'utf8'));

// Nom de fichier stable, dérivé de l’adresse de la fiche : https://tom-rougeaud.github.io/mcv/terminale/ → mcv-terminale
function nomCouverture(url) {
  const chemin = url.replace(/^https?:\/\/[^/]+\//, '').replace(/\/+$/, '');
  return chemin.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'casier';
}

async function main() {
  const dossier = path.join(RACINE, 'covers');
  fs.mkdirSync(dossier, { recursive: true });
  let ok = 0, deja = 0, echec = 0;
  for (const r of ressources.filter(x => x.pub && x.img && x.img.includes('supabase.co'))) {
    const extension = path.extname(new URL(r.img).pathname) || '.png';
    const cible = path.join(dossier, nomCouverture(r.u) + extension);
    if (fs.existsSync(cible)) { deja++; continue; }
    try {
      const reponse = await fetch(r.img);
      if (!reponse.ok) throw new Error('HTTP ' + reponse.status);
      fs.writeFileSync(cible, Buffer.from(await reponse.arrayBuffer()));
      ok++;
      console.log('OK      ', path.relative(RACINE, cible), '←', r.t);
    } catch (erreur) {
      echec++;
      console.log('ÉCHEC   ', r.t, '—', erreur.message);
    }
  }
  console.log('\nTéléchargées :', ok, '· déjà présentes :', deja, '· échecs :', echec);
  console.log('Étape suivante : node scripts/generer-seo.js');
}

main();
