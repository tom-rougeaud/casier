/*
  Générateur SEO du Casier Pédagogique Numérique
  Auteur : Tom Rougeaud  ·  Licence : CC BY-NC 4.0
  Réalisé avec l’aide de l’IA : Claude Haiku 5.5 (Anthropic)

  Source unique : scripts/ressources.json (export de la table « resources » de la base).
  Produit :
    - data-casier.js           : liste des fiches publiées (lue par les pages 98 et Macintosh)
    - index.html               : données structurées (JSON-LD) et liste de secours <noscript>
    - sitemap.xml              : pages du Casier uniquement (un sitemap ne peut lister que son propre site)
    - seo/ressources.json      : titre, description, mots-clés et données structurées de chaque ressource,
                                 à appliquer dans le dépôt de chaque appli

  Usage : node scripts/generer-seo.js
*/
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const AUJOURDHUI = new Date().toISOString().slice(0, 10);
const ressources = JSON.parse(fs.readFileSync(path.join(__dirname, 'ressources.json'), 'utf8'));
const publiees = ressources.filter(r => r.pub).sort((a, b) => a.o - b.o);

const echapper = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Nom de fichier d’une couverture, dérivé de l’adresse (même règle que telecharger-couvertures.js).
function nomCouverture(url) {
  const chemin = url.replace(/^https?:\/\/[^/]+\//, '').replace(/\/+$/, '');
  return chemin.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'casier';
}

// Description courte pour les moteurs de recherche : 150 caractères maximum, coupée au mot.
function descriptionCourte(texte) {
  const propre = String(texte || '').replace(/\s+/g, ' ').trim();
  if (propre.length <= 155) return propre;
  const coupe = propre.slice(0, 155);
  return coupe.slice(0, coupe.lastIndexOf(' ')) + ' …';
}

// 1. data-casier.js
// Fiches ajoutées à la main dans data-casier.js (champs « j » : captures supplémentaires) : conservées, jamais effacées.
// Réalisé avec l’aide de l’IA : Claude Haiku 5.5 (Anthropic), routine quotidienne.
const manuelles = {};
try {
  const contexte = { window: {} };
  require("vm").runInNewContext(fs.readFileSync(path.join(RACINE, "data-casier.js"), "utf8"), contexte);
  for (const ancienne of (contexte.window.CASIER && contexte.window.CASIER.items) || []) manuelles[ancienne.u] = ancienne;
} catch (e) { console.warn("data-casier.js existant illisible : aucune fiche manuelle conservée."); }

// Aperçu : clé « a » = nom de fichier de apercus/<thème>/<nom>.webp, quand il existe (98, mac, atomique, xp).
// Correction (Claude Haiku 5.5, routine quotidienne) : la recherche ignore la casse, car le site distingue
// majuscules et minuscules (ex. « QCM.webp » pour l’adresse …/QCM/). La clé écrite est le nom réel du fichier.
const DOSSIERS_APERCUS = ["98", "mac", "atomique", "xp"];
function apercuDe(url) {
  const nom = nomCouverture(url);
  for (const d of DOSSIERS_APERCUS) {
    const dossier = path.join(RACINE, "apercus", d);
    if (!fs.existsSync(dossier)) continue;
    const trouve = fs.readdirSync(dossier).find(f => f.toLowerCase() === nom + ".webp");
    if (trouve) return trouve.replace(/\.webp$/, "");
  }
  return null;
}

const items = publiees.map(r => {
  const it = { t: r.t, u: r.u, x: r.x, g: r.g };
  const ancienne = manuelles[r.u];
  if (ancienne && ancienne.j) it.j = ancienne.j;
  const apercu = apercuDe(r.u);
  if (apercu) it.a = apercu;
  // Les couvertures hébergées dans le Casier restent utilisables par les pages rétro.
  const local = r.img && r.img.startsWith('https://tom-rougeaud.github.io/casier/covers/');
  if (local) it.i = r.img.replace('https://tom-rougeaud.github.io/casier/', '');
  // Image téléchargée par scripts/telecharger-couvertures.js (nom dérivé de l’adresse).
  const nom = nomCouverture(r.u);
  const extension = (r.img && path.extname(new URL(r.img).pathname)) || '.png';
  if (!it.i && fs.existsSync(path.join(RACINE, 'covers', nom + extension))) it.i = 'covers/' + nom + extension;
  return it;
});
const donnees = '/*\n  Projet : Casier — liste des fiches publiées  ·  Généré le ' + AUJOURDHUI + ' par scripts/generer-seo.js\n' +
  '  Auteur : Tom Rougeaud  ·  Licence : CC BY-NC 4.0\n' +
  '  Réalisé avec l’aide de l’IA : Claude Haiku 5.5 (Anthropic)\n*/\n' +
  'window.CASIER = {\n  version: 3,\n  date: "' + AUJOURDHUI + '",\n  base: "https://tom-rougeaud.github.io/",\n  items: ' +
  JSON.stringify(items, null, 1) + '\n};\n';
fs.writeFileSync(path.join(RACINE, 'data-casier.js'), donnees);

// 2. index.html : données structurées et liste de secours
const jsonld = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Casier Pédagogique Numérique',
  inLanguage: 'fr',
  itemListElement: publiees.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: r.u, name: r.t, description: descriptionCourte(r.x) }))
};
const scriptLd = '<script type="application/ld+json">' + JSON.stringify(jsonld) + '</script>';
const secours = '<noscript><ul>\n' + publiees.map(r =>
  '<li><a href="' + echapper(r.u) + '">' + echapper(r.t) + '</a> — ' + echapper(descriptionCourte(r.x)) + '</li>').join('\n') + '\n</ul></noscript>';

let html = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, scriptLd);
html = html.replace(/<noscript><ul>[\s\S]*?<\/ul><\/noscript>/, secours);
fs.writeFileSync(path.join(RACINE, 'index.html'), html);

// 3. sitemap.xml : pages du Casier uniquement
const pages = ['', '98/', 'w31/', 'xp/', 'macintosh/', 'macintosh/classique/', 'beos/', 'amiga/', 'apple2/', 'c64/', 'atomique/', 'horizon/', 'minitel/', 'themes/'];
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map(p => '  <url>\n    <loc>https://tom-rougeaud.github.io/casier/' + p + '</loc>\n    <lastmod>' + AUJOURDHUI + '</lastmod>\n  </url>').join('\n') +
  '\n</urlset>\n';
fs.writeFileSync(path.join(RACINE, 'sitemap.xml'), sitemap);

// 4. Plan SEO par ressource (à appliquer dans chaque dépôt d'appli)
fs.mkdirSync(path.join(RACINE, 'seo'), { recursive: true });
const plan = ressources.map(r => ({
  nom: r.t,
  adresse: r.u,
  publiee: r.pub,
  titre: r.t,
  description: descriptionCourte(r.x),
  motsCles: r.g,
  image: r.img,
  donneesStructurees: {
    '@context': 'https://schema.org',
    '@type': 'EducationalApplication',
    name: r.t,
    url: r.u,
    description: descriptionCourte(r.x),
    inLanguage: 'fr',
    keywords: r.g.join(', '),
    isAccessibleForFree: true,
    image: r.img
  }
}));
fs.writeFileSync(path.join(RACINE, 'seo', 'ressources.json'), JSON.stringify(plan, null, 2) + '\n');

console.log('Fiches publiées dans le Casier :', publiees.length, '· plan SEO :', plan.length, '· date :', AUJOURDHUI);
