# Arène mondiale — KitsuV2

## Architecture et périmètre

La page Arène existante conserve le Coach et le mode personnel. Le mode mondial utilise le même simulateur natif (search.mjs, duel/auto, règles d'équipement du moteur) et ne nécessite aucune sauvegarde synchronisée. Il n'effectue aucune action dans un match réel.

Le compte de référence est indépendant : transcendance 9, plafond lu dans le moteur, niveau 99 (LR-X 100), 0 étoile, éveil compte 0, modules théoriques du catalogue. Jusqu'à deux modules sur les LR-X, selon les emplacements et règles du jeu. Tous les personnages non prototypes du catalogue sont admissibles ; la couverture des cartes et les candidats réellement échantillonnés sont affichés. L'exploration est bornée et non exhaustive. Les anciennes règles PvP du simulateur (notamment PV multipliés par 3) ne sont pas déclarées conformes sans validation sur le moteur et des observations réelles.

## Résultats

- Budgets 64/128/256 essais par adversaire final et paire du Top 20.
- Échantillonnage déterministe de trios légaux sur tout le catalogue, optimisation des équipements et liens des finalistes, validation sur des adversaires distincts et des graines indépendantes lorsque le panel le permet.
- Victoires, défaites, combats non résolus, intervalle Wilson 95 % conditionnel au panel simulé ; aucun score heuristique présenté comme probabilité.
- Matrice distincte des affrontements entre finalistes ; permutation des côtés.
- Le calcul conserve le journal et les rapports archivés par empreinte moteur, code, profil et paramètres. Le classement personnel reste distinct. L'API d'archives exige le jeton du panneau et un identifiant SHA-256 valide.
- Le conseiller de bannières lit les compositions mondiales du moteur de jeu courant et conserve ses simulations de gain personnel séparées. La présence d'une carte dans une composition classée ne constitue pas un classement individuel.
- Page intégrée : classement, fiches, illustrations quand disponibles, modules réellement utilisés, liens (identifiants du moteur), matrice, archive, comparaison de rangs entre patchs et export PNG Top 10/20.

## Validation et limites

Les tests unitaires synthétiques couvrent le profil indépendant, toutes les raretés, les prototypes, la légalité des candidats, la reproductibilité, les combats non résolus et les intervalles. La compilation Windows et les tests existants sont vérifiés par la CI de la PR ; vérifier leur statut avant toute publication. La vérification syntaxique du JavaScript du tableau de bord a été effectuée. Aucun classement réel n'a été calculé pendant cette modification.

À poursuivre : benchmark CPU/RAM sur le moteur installé, validation des paramètres spécifiques de l'Arène et des résultats sur des matchs réels autorisés, robustesse et calibration du Coach en direct, entraînement/validation des générations, optimisation conjointe plus poussée de l'équipement, sources et coûts de farm, tri offensif/défensif, classement individuel contrôlant les coéquipiers, export avec portraits et options de copie, comparaison détaillée des données de patch et vérification visuelle sur Windows. Aucun de ces points n'est déclaré terminé.

Ne pas publier sans approbation. La branche dépend de la PR #22 ; les anciens rapports restent sur disque mais seuls ceux du nouveau schéma mondial sont admis dans l'interface d'archives.
