const balance = {
  source: 'annonce',
  de: 'annonce-kitsu',
  vers: '2026-12-18-equilibrage',
  date: Date.parse('2026-12-18T12:00:00+01:00'),
  titre: 'Équilibrage du 18 décembre : 27 cartes et nouveaux collectifs',
  cartesAnnoncees: [
    ['Dragon Ball', 'Golden Freezer', 'Ultime ×2,6 → ×1,7 ; il peut maintenant être esquivé.'],
    ['Dragon Ball', 'Zamasu fusionné', 'Ultime ×2,4 → ×2,1.'],
    ['Dragon Ball', 'Goku Black Rosé', 'Ultime ×1,65 → ×1,45.'],
    ['Fate', 'Gilgamesh', 'Ultime ×3 → ×2,2.'],
    ['Fate', 'Artoria Pendragon', 'Ultime ×1,9 → ×1,5.'],
    ['Jujutsu Kaisen', 'Toji Fushiguro', 'Ultime ×3,6 → ×1,8.'],
    ['L’Attaque des Titans', 'Eren Jäger', 'Ultime ×3,2 → ×2,2.'],
    ['L’Attaque des Titans', 'Porco Galliard', 'Ultime ×3,2 → ×2,6.'],
    ['L’Attaque des Titans', 'Armin Arlert', 'Ultime ×2,6 → ×2 sur toutes les cibles.'],
    ['Naruto', 'Minato Prime', 'Ultime ×3,4 → ×2,6.'],
    ['Naruto', 'Kakashi (Double Mangekyō)', 'Ultime ×3 → ×2,2 ; l’attaque a 33 % de chances d’étourdir.'],
    ['Naruto', 'Obito (Masque orange)', 'Ultime ×1,6 → ×0,8 sur toutes les cibles.'],
    ['Vinland Saga', 'Thorkell', 'Ultime ×3 → ×2,6.'],
    ['Vinland Saga', 'Askeladd', 'Ultime ×1,8 → ×1,5.'],
    ['Lookism', 'Goo Kim', 'Ultime ×2,7 → ×2,1 ; technique ×1,6 → ×2.'],
    ['Sword Art Online', 'Kirito', 'Incarnation : charge +8 % → +6 % ; survit une fois à 1 PV à un coup fatal.'],
    ['Fate', 'Iskandar', 'Frappe toutes les cibles à ×0,5 un tour sur deux.'],
    ['Jujutsu Kaisen', 'Mahoraga (Makora)', 'La technique scelle ; l’ultime effraie toutes les cibles ; réduction de dégâts 15 % → 20 % et régénération.'],
    ['Jujutsu Kaisen', 'Megumi Fushiguro', 'Bouclier de 10 % pour l’équipe.'],
    ['L’Attaque des Titans', 'Levi Ackerman', 'Nouvel effet de dernier recours sur un coup fatal.'],
    ['L’Attaque des Titans', 'Annie Leonhart', 'Nouvel effet de dernier recours sur un coup fatal.'],
    ['L’Attaque des Titans', 'Zeke Jäger', 'L’ultime paralyse et retire 20 points d’énergie.'],
    ['L’Attaque des Titans', 'Reiner Braun', 'Les plaques protègent contre tous les types de dégâts.'],
    ['L’Attaque des Titans', 'Pieck Finger', 'L’ultime soigne.'],
    ['Vinland Saga', 'Thorfinn', 'Enchaîne si son ultime met une cible K.-O.'],
    ['Vinland Saga', 'Thors Snorresson', 'Provoque en début de combat.'],
    ['Sword Art Online', 'Asuna', 'Chaque attaque réduit l’ATK adverse de 10 %.'],
  ],
  collectifsAnnonces: [
    ['Fate', 'Banquet des Rois et Guerres du Saint Graal.'],
    ['L’Attaque des Titans', 'Nouveaux collectifs.'],
    ['Re:Zero', 'Reinhard rejoint le collectif Camp Emilia.'],
    ['Jujutsu Kaisen', 'Mahoraga et Makora rejoignent un collectif avec Sukuna.'],
    ['Death Note', 'Nouveaux collectifs et révision de bonus existants.'],
    ['Mushoku Tensei', 'Nouveaux collectifs.'],
    ['Seven Deadly Sins', 'Nouveaux collectifs.'],
    ['Tokyo Ghoul', 'Bonus Roi borgne : CRIT +15 % → VIT +20 %.'],
  ],
};
export function patchArchive(engine, seen) {
  return [
    ...engine,
    { ...balance, vu: Array.isArray(seen) && seen.includes(balance.vers) },
  ].sort((a, b) => (b.date || 0) - (a.date || 0));
}
export function readPatchAnnouncements(seen, request) {
  const keys = new Set(Array.isArray(seen) ? seen : []);
  if (request?.tout === true || (request?.de === balance.de && request?.vers === balance.vers)) keys.add(balance.vers);
  return [...keys];
}
