# Arène mondiale — KitsuV2

## Architecture et périmètre

La page Arène existante conserve le Coach et le mode personnel. Le mode mondial utilise le même simulateur natif (search.mjs, duel/auto, règles d'équipement du moteur) et ne nécessite aucune sauvegarde synchronisée. Il n'effectue aucune action dans un match réel.

Le compte de référence est indépendant : transcendance 9, plafond lu dans le moteur, niveau 99 (LR-X 100), 0 étoile, éveil compte 0, modules théoriques du catalogue. Jusqu'à deux modules sur les LR-X, selon les emplacements et règles du jeu. Le catalogue mondial est strictement limité aux cartes MR, LR-X et LR ; les UR, UR-X, SSR, SSR-X et raretés inférieures sont exclues. Aucune composition nominative n'est imposée. Les ancrages de recherche sont choisis automatiquement selon la puissance par franchise et au classement global ; les trios sont générés depuis le catalogue, les liens natifs et les données du patch. Les pools multi-cartes sont explorés en compositions de trois distinctes, sous réserve de légalité native. L'exploration est bornée et non exhaustive. Les anciennes règles PvP du simulateur (notamment PV multipliés par 3) ne sont pas déclarées conformes sans validation sur le moteur et des observations réelles.

## Comptage de recherche et règle PvP

Le catalogue brut de N cartes contient C(N,3) = N×(N−1)×(N−2)/6 trios d'identifiants distincts. Ce nombre n'est pas le nombre de trios légaux. Le moteur actuel utilise un échantillonnage déterministe borné (liens natifs, franchises, ancrages et partenaires génériques) : il expose désormais les propositions uniques examinées, les candidats légaux retenus, les rejets par incompatibilité de rôle, plafond et autres règles, ainsi que les combinaisons non explorées. Les combinaisons non explorées ne sont pas qualifiées d'illégales. Le nombre exact de trios légaux reste explicitement « non calculé » tant qu'une énumération exhaustive n'a pas été exécutée.

Les compteurs de duels distinguent les nouvelles simulations exécutées du nombre de duels repris du cache. Les lectures du cache ne sont jamais présentées comme de nouveaux combats simulés.

La fonction duel() de main / 6.12.9 et celle de la branche PR #31 appliquent toutes deux maxHp ×3 à chaque unité des deux équipes, avant les bonus d'équipe. C'est une vérification statique de l'implémentation héritée, pas une preuve que le PvP du jeu applique réellement PV ×3. Aucun taux de victoire ni gain PvP ne peut donc être certifié avant confrontation avec une source officielle ou des données de match réelles.

## Roadmap officielle — ordre verrouillé

1. **Arène PvP (en cours)** : vérifier les règles réelles, la couverture des trios, les modules et la comparaison appariée avec la 6.12.9. La PR #31 reste ouverte et non fusionnée jusqu'à confirmation des PV ×3 et d'un intervalle de confiance apparié.
2. **Moteur global et estimation des durées** : réparer le moteur de recherche global, mesurer la couverture et les temps réels, séparer simulation/cache et expliquer les trios écartés sans présenter les estimations comme des mesures.
3. **Analyse des passifs, collectifs, synergies et modules** : relier les effets réellement présents dans le jeu aux équipes, mesurer leur contribution et distinguer les effets prouvés des hypothèses.
4. **Connexion de tous les modes et bannières** : rendre cohérents Campagne, Tour, Raids, Arène et recommandations de bannières, sans effacer les règles propres à chaque mode.
5. **Mémoire permanente** : historique local extensible, gestion de l'espace disque, signatures de moteur/patch et invalidation des résultats obsolètes.
6. **Graphe interactif façon Obsidian** : graphe lisible et filtrable, liens explicables au clic, navigation entre cartes, passifs, collectifs, modules, équipes et résultats ; pas une illustration décorative.
7. **Apprentissage évolutif** : apprentissage seulement après validation des étapes 1 à 6, sur des combats indépendants et des résultats vérifiés.

Aucun point ne peut être retiré, fusionné avec un autre ou déclaré terminé sans tests et preuve mesurable.

## Kitsu Brain déjà créé

Le module app/src/brain.mjs existe sur la branche séparée feat/6.13-kitsu-brain : il construit un graphe de connaissances (cartes, capacités/passifs détectables, franchises, collectifs, modules et équipes), puis mémorise localement les résultats de Campagne et les causes d'échec. Il n'est pas intégré à main ni à la version publiée 6.12.9 ; son branchement et ses tests restent à faire.

## Résultats

- Budgets 64/128/256 essais par adversaire final et paire du Top 20.
- Échantillonnage déterministe de trios légaux sur le catalogue MR / LR-X / LR, recherche de modules théoriques légaux (tous les modules actifs, rangs disponibles, deux emplacements LR-X) et optimisation des modules/liens des finalistes, validation sur des adversaires distincts et des graines indépendantes lorsque le panel le permet.
- Les liens du catalogue sont indexés par identifiant de base et propagés à chaque variante de carte ; les plans de liens alternatifs sont évalués par les duels natifs. Les fiches détaillent les liens actifs, les effets des modules et les passifs réellement utilisés.
- Les adversaires issus de matchs réellement observés sont limités au patch courant. Aucune équipe repère n'est injectée. Les adversaires réellement observés et les adversaires synthétiques ont des sources distinctes ; l'audit reste indépendant.
- Victoires, défaites, combats non résolus, intervalle Wilson 95 % conditionnel au panel simulé ; aucun score heuristique présenté comme probabilité.
- Matrice distincte des affrontements entre finalistes ; permutation des côtés.
- Le calcul conserve le journal et les rapports archivés par empreinte moteur, code, profil et paramètres. Le classement personnel reste distinct. L'API d'archives exige le jeton du panneau et un identifiant SHA-256 valide.
- Le conseiller de bannières lit les compositions mondiales du moteur de jeu courant et conserve ses simulations de gain personnel séparées. La présence d'une carte dans une composition classée ne constitue pas un classement individuel.
- Page intégrée : classement, fiches, illustrations quand disponibles, modules réellement utilisés, liens (identifiants du moteur), matrice, archive, comparaison de rangs entre patchs et export PNG Top 10/20.

## Chemins de données Windows — application KitsuV2

Dans l'application Windows installée, `desktop.cjs` définit `classicData = join(app.getPath("userData"), "classique")`, puis transmet ce chemin à `classic.cjs` comme variable `KITSU_DATA`. Le `productName` de `app/package.json` est `KitsuV2`.

Le dossier du moteur est donc :

- Racine des données classiques : `%APPDATA%\\KitsuV2\\classique`
- Moteur : `%APPDATA%\\KitsuV2\\classique\\engine`
- Version active : `%APPDATA%\\KitsuV2\\classique\\engine\\current.txt`
- Fichiers d'une version : `%APPDATA%\\KitsuV2\\classique\\engine\\<version>\\`

Le chemin historique `%APPDATA%\\KitsuAI\\engine` ne doit pas être indiqué pour KitsuV2. En mode développeur, si `KITSU_DATA` n'est pas défini, `chemins.mjs` utilise le dossier `moteur/` du projet.

## Protocole de mesure de la précision du simulateur

Les 10 à 20 premiers combats réels forment un **lot pilote de diagnostic uniquement** : ils servent à détecter des écarts de règles, de PV, de modules, de déroulement ou de conditions initiales. Ils ne seront pas présentés comme une preuve de précision. Si ces combats servent à corriger le moteur, ils seront exclus du jeu de validation final.

Pour chaque combat exploitable, conserver un instantané pris avant le résultat : patch du jeu, trois cartes de chaque côté, variantes, niveaux, étoiles, éveils, passifs/collectifs, modules, côté, statistiques et règles visibles. Enregistrer séparément les valeurs de PV maximum avant combat et au début du combat ; ne pas confondre PV actuels et PV maximum. Conserver aussi le résultat réel, les tours, les K.O. et les PV restants si ces informations sont visibles.

Sur chaque instantané, exécuter **6.12.9 et la version candidate sur exactement les mêmes entrées**, avec des graines appariées. Estimer la probabilité de victoire par plusieurs simulations par entrée (départ à 1 000 graines, puis augmenter jusqu'à ce que la demi-largeur de l'intervalle Monte-Carlo à 95 % soit au plus de 2 points de pourcentage). Cet intervalle mesure seulement l'incertitude due aux simulations ; il ne remplace jamais l'incertitude liée au nombre de vrais combats observés.

La mesure prédictive finale se fera sur un **jeu de combats réels indépendant et tenu à l'écart des corrections** :

1. **Calibration des probabilités** : comparer chaque probabilité prédite (p_i) au résultat observé (y_i\in\{0,1\}), avec score de Brier moyen et log-loss. Produire une courbe fiabilité (probabilité annoncée contre fréquence réelle), ainsi que pente et intercept de calibration.
2. **Décision victoire/défaite** : mesurer l'exactitude au seuil 50 %, avec intervalle de Wilson à 95 %. Cette métrique reste secondaire : un modèle peut classer correctement sans fournir de bonnes probabilités.
3. **Comparaison 6.12.9 / candidate** : calculer les deux scores sur les mêmes combats et la différence appariée `score_candidate - score_6.12.9`. Estimer son intervalle de confiance à 95 % par bootstrap apparié au niveau du combat (et par joueur/adversaire si plusieurs combats sont corrélés). Une différence négative du Brier/log-loss favorise la candidate.
4. **Diagnostic par sous-groupes** : publier séparément les résultats par patch, côté, tranche de puissance et type de composition, sans masquer les groupes trop petits.

À titre de repère, pour estimer une simple proportion de victoires avec une marge d'environ ±5 points à 95 % dans le cas le plus défavorable (proportion proche de 50 %), il faut environ 385 combats indépendants ; ±3 points en demande environ 1 068. Ces seuils ne garantissent pas à eux seuls une calibration précise : le nombre final sera déterminé par les intervalles des scores de Brier/log-loss et par la taille des sous-groupes. Mille graines de simulation sur un seul combat ne comptent toujours que comme **un combat réel observé**.

Aucun taux de précision, gain ou validation n'est déclaré tant que les résultats du jeu de validation indépendant et leurs intervalles de confiance ne sont pas disponibles.

## Validation et limites

Les tests unitaires synthétiques couvrent le profil indépendant, l'inclusion exclusive MR / LR-X / LR, l'exclusion des autres raretés et prototypes, les emplacements de modules LR-X, la légalité des candidats, les liens indexés par identifiant de base, les ancrages dynamiques sans équipe imposée, la reproductibilité, les combats non résolus et les intervalles. La CI Windows de la PR #27 a réussi : lint, 180 tests sur 180, build Windows et tests de puissance. Aucun classement réel de joueurs n'a été calculé pendant cette modification ; le classement reste une simulation locale.

À poursuivre : benchmark CPU/RAM sur le moteur installé, validation des paramètres spécifiques de l'Arène et des résultats sur des matchs réels autorisés, robustesse et calibration du Coach en direct, entraînement/validation des générations, optimisation conjointe plus poussée de l'équipement, sources et coûts de farm, tri offensif/défensif, classement individuel contrôlant les coéquipiers, export avec portraits et options de copie, comparaison détaillée des données de patch et vérification visuelle sur Windows. Aucun de ces points n'est déclaré terminé.

Publication préparée dans la PR #27 après validation CI. Les anciens rapports restent sur disque mais seuls ceux du nouveau schéma mondial sont admis dans l'interface d'archives.

## Deuxième chantier — Coach, apprentissage et analyse avancée

- Relecture PvP terminale conservée même sans acteur actif ; rejet des actions dont acteur/cible ne concordent pas. Le Coach ne joue aucune action. Il invalide les conseils lorsque l’état change, ne lance qu’un calcul PvP simultané, et affiche les probabilités brutes, l’intervalle de Wilson et les alternatives. La génération du userscript conserve les contours orange. Les finalistes de décisions rapprochées reçoivent un lot supplémentaire de graines indépendantes. Les résultats restent conditionnels à la politique adverse simulée.
- Journal de matchs dédupliqué par identifiant/version : actions jouées comparées à la liste de décisions évaluées, adversaire et résultat. Les relectures seules sont distinguées d’un champ serveur explicite `winnerTeam`. Seuls les résultats serveur explicites concordants avec la relecture et une action réellement confirmée alimentent le calibrateur. Un schéma de résultat inconnu n’est pas interprété.
- Calibration conservée par patch sur disque, avec validation chronologique fraîche (30 entraînement, 20 validation minimum, 10 adversaires de composition inconnue) et mesure Brier. L’ancienne génération est conservée en cas d’échec. La calibration s’affiche séparément et ne change pas automatiquement les décisions tactiques. L’apprentissage causal des actions réelles reste non démontré.
- Tier list de remplacements appariés, sans modules de part et d’autre, coéquipiers identiques, jusqu’à trois contextes légaux, graines communes et intervalle conservateur. Classement par borne basse ; tiers conditionnels. Les cartes sans contexte légal sont non mesurées. Les découvertes exigent un gain positif étayé dans au moins deux contextes hors du Top 20.
- Classements offensif (victoires en huit cycles au plus) et défensif (PV restants moyens, KO inclus) : métriques de simulation, pas une certification d’une politique humaine offensive/défensive. Alternance indépendante du côté et de l’ordre des unités.
- Sanctuaire : variantes conjointes d’ajout/retrait/transfert/échange bornées et validées ; exclusion des exemplaires physiques équipés sur les autres équipes identifiées dans la sauvegarde, simulation des améliorations isolées de modules possédés et coûts lus dans le moteur. Les équipes non synchronisées ne peuvent pas être protégées. Sources de farm non vérifiées.
- Performance : index des options de modules, journal mondial isolé par empreinte compatible, vidages regroupés, mesures temps CPU/temps mural/RSS échantillonnée et réutilisation. Aucun benchmark réel avant/après disponible.
- PNG : portraits locaux ou CORS autorisé, téléchargement et tentative de copie presse-papiers ; portraits manquants signalés. Aucun contournement de restriction de téléchargement.
- Sept nouveaux cas de tests synthétiques ciblés réussis dans le harnais JavaScript (dont relecture avec une substitution de `structuredClone` pour le harnais). Les mêmes tests Node sont ajoutés au dépôt. L’adaptation du script Coach par `coach-browser.cjs` et la syntaxe des sources modifiées ont été vérifiées. La CI Windows de cette série est à confirmer.

La validation sur de vrais matchs n’a pas été effectuée : aucune session du jeu ou collection synchronisée réelle n’est accessible dans ce contexte. Les hypothèses PvP héritées (PV ×3, règles de résolution, etc.) restent à confronter à des observations indépendantes. Aucun résultat de classement ni gain de performance réel n’est inventé.
