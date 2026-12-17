# Arène mondiale — KitsuV2

## Architecture et périmètre

La page Arène existante conserve le Coach et le mode personnel. Le mode mondial utilise le même simulateur natif (search.mjs, duel/auto, règles d'équipement du moteur) et ne nécessite aucune sauvegarde synchronisée. Il n'effectue aucune action dans un match réel.

Le compte de référence est indépendant : transcendance 9, plafond lu dans le moteur, niveau 99 (LR-X 100), 0 étoile, éveil compte 0, modules théoriques du catalogue. Jusqu'à deux modules sur les LR-X, selon les emplacements et règles du jeu. Le catalogue mondial est strictement limité aux cartes MR, LR-X et LR ; les UR, UR-X, SSR, SSR-X et raretés inférieures sont exclues. Aucune composition nominative n'est imposée. Les ancrages de recherche sont choisis automatiquement selon la puissance par franchise et au classement global ; les trios sont générés depuis le catalogue, les liens natifs et les données du patch. Les pools multi-cartes sont explorés en compositions de trois distinctes, sous réserve de légalité native. L'exploration est bornée et non exhaustive. Les anciennes règles PvP du simulateur (notamment le multiplicateur PV ×3) ne sont pas déclarées conformes. Des captures comparant des PV affichés en PvP et en PvE sont maintenant disponibles ; elles montrent des rapports différents de ×3, mais les configurations ne sont pas strictement appariées. Voir « Observation des PV PvP / PvE ».

## Comptage de recherche et règle PvP

Le catalogue brut de N cartes contient C(N,3) = N×(N−1)×(N−2)/6 trios d'identifiants distincts. Ce nombre n'est pas le nombre de trios légaux. Le moteur actuel utilise un échantillonnage déterministe borné (liens natifs, franchises, ancrages et partenaires génériques) : il expose les propositions uniques examinées, les candidats légaux retenus, les rejets par doublon de base, incompatibilité de rôle, plafond et autres règles, les propositions répétées ignorées et les combinaisons non explorées. L'interface affiche séparément les propositions répétées et les combinaisons jamais examinées. Les combinaisons non explorées ne sont pas qualifiées d'illégales. Le nombre exact de trios légaux reste explicitement « non calculé » tant qu'une énumération exhaustive n'a pas été exécutée.

Les compteurs de duels distinguent les nouvelles simulations exécutées du nombre de duels repris du cache. Les lectures du cache ne sont jamais présentées comme de nouveaux combats simulés.

## Limites fonctionnelles actuellement non validées

- **Politique adverse :** les deux équipes sont pilotées par `auto()` / `BattleCore.autoChoice`. Les taux sont conditionnels à un duel auto contre auto ; ils ne prédisent pas directement le résultat contre un joueur humain ou une stratégie manuelle.
- **Génération des trios :** la recherche utilise les collectifs natifs, les franchises et un échantillonnage générique. Les passifs du moteur sont bien exécutés pendant les simulations, mais leurs synergies ne sont pas encore indexées explicitement pour proposer les candidats. Une synergie reposant uniquement sur un passif peut donc être manquée.
- **Position des personnages :** les trios sont normalisés par identifiant. Le moteur alterne les côtés et l'ordre global des équipes, mais n'explore pas encore les six permutations internes des trois positions.
- **Variantes d'une même base :** l'Arène mondiale autorise actuellement deux identifiants distincts partageant le `baseCardId`. Cette règle de composition n'a pas encore été confirmée dans le jeu ; le compteur de candidats retenus reflète donc la règle modélisée, pas une légalité universelle prouvée.

La fonction duel() de main / 6.12.9 et celle de la branche PR #31 appliquent toutes deux maxHp ×3 à chaque unité des deux équipes, avant les bonus d'équipe. C'est une vérification statique de l'implémentation héritée, pas une preuve que le PvP du jeu applique réellement PV ×3. Les premières captures utilisateur ne valident pas ce facteur : elles donnent des rapports PvP/PvE de ×2,632, ×2,614 et ×2,895. Les niveaux/effets affichés diffèrent entre les captures, donc ces rapports ne suffisent pas non plus à déterminer le multiplicateur réel. Aucun taux de victoire ni gain PvP ne peut être certifié avant un contrôle à configuration identique.

## Observation des PV PvP / PvE — captures du 17/12/2026

Valeurs lues sur les deux captures fournies (première image identifiée PvP, seconde PvE) :

| Carte | PvE affiché | PvP affiché | Rapport PvP / PvE | PvP si ×3 |
|---|---:|---:|---:|---:|
| Gojo (Combat final contre Sukuna) | 21 427 | 56 388 | ×2,632 | 64 281 |
| Satoru Gojo | 21 291 | 55 662 | ×2,614 | 63 873 |
| Kenjaku (Halloween 2026) | 22 621 | 65 481 | ×2,895 | 67 863 |

Ces chiffres sont une observation descriptive, pas une preuve d'un facteur PvP. Les configurations ne sont pas contrôlées à l'identique : Satoru Gojo est niveau 99 sur la capture PvP et niveau 100 sur la capture PvE ; les icônes/effets visibles sous les cartes ne sont pas identiques pour Gojo et Kenjaku. Les captures ne donnent pas les détails suffisants sur éveil, modules, liens, bonus de mode et état exact au moment de la mesure.

**Conclusion provisoire :** le code applique bien un ×3 dans `duel()`, mais les captures ne permettent ni de confirmer ni de réfuter isolément le multiplicateur natif. Il est interdit de présenter ×3 comme une règle du jeu tant qu'un test contrôlé n'a pas séparé le multiplicateur de mode des autres bonus.

**Contrôle demandé avant décision :** même patch, mêmes cartes/variantes, niveau, étoiles, éveil, passifs, liens, modules et bonus ; relever pour chaque carte les PV maximum de base puis les PV maximum initiaux en PvE et PvP. Idéalement, utiliser la même équipe et le même côté, sans changement de configuration entre les mesures. Conserver aussi les captures de l'écran qui affiche les valeurs et les données de départ.

## Roadmap officielle — ordre verrouillé

1. **Arène PvP (en cours)** : vérifier les règles réelles, la couverture des trios, les modules et la comparaison appariée avec la 6.12.9. La PR #31 reste ouverte et non fusionnée jusqu'à clarification des PV PvP/PvE et obtention d'un intervalle de confiance apparié.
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

## Protocole de précision — brouillon, non gelé

### Séparation des échantillons

1. **Diagnostic : 10 à 20 combats.** Ils servent à détecter les écarts de règles, PV, statistiques, passifs, collectifs, modules et conditions initiales. Ils peuvent déclencher des corrections et sont exclus du pilote de variance comme de la validation finale.
2. **Pilote de variance distinct : cible initiale de 200 combats, auprès d'au moins 40 joueurs, au plus 5 combats par joueur dans le pilote.** Les deux versions produisent leurs prédictions avant révélation du résultat. Ce lot sert uniquement à estimer l'écart-type des différences appariées de Brier et la corrélation intra-joueur (ICC). Il n'est pas utilisé pour conclure à une supériorité. Si le pilote révèle un défaut et que le moteur est corrigé, il est abandonné et un nouveau pilote est nécessaire après gel de la candidate.
3. **Validation finale :** nouveau lot indépendant, non utilisé pour diagnostiquer, corriger ou régler les versions. Le nombre de combats sera recalculé après le pilote, avec des bornes prudentes de l'écart-type et de l'ICC. Aucun objectif fixe de 4 500 combats n'est retenu à ce stade.

### Métrique principale et calcul de taille

La métrique principale proposée est la différence appariée de Brier :

`d_i = (p_{candidate,i}-y_i)^2 - (p_{6.12.9,i}-y_i)^2`

Une valeur négative favorise la candidate. La différence moyenne est estimée sur les mêmes combats pour les deux versions.

**Hypothèse de planification provisoire, à confirmer avant gel :** détecter une amélioration moyenne de 0,01 point de Brier, avec alpha bilatéral 5 % et puissance 80 %. Pour un écart-type `s_d` des différences appariées, le nombre de combats indépendants équivalent est :

`n0 = ceil(((1.96 + 0.842) × s_d / 0.01)^2)`

Les combats d'un même joueur sont corrélés. Avec une moyenne de `m = 5` combats par joueur, on applique pour planifier l'effet de grappe `DE = 1 + (m - 1) × ICC`, puis `N = ceil(n0 × DE)`. Le tableau ci-dessous est une analyse de sensibilité, pas une taille finale : l'écart-type et l'ICC réels ne sont pas encore mesurés.

| Écart-type apparié Brier | ICC 0,05 | ICC 0,10 | ICC 0,20 |
|---:|---:|---:|---:|
| 0,05 | 237 combats / 48 joueurs | 276 / 56 | 355 / 71 |
| 0,10 | 942 / 189 | 1 099 / 220 | 1 413 / 283 |
| 0,15 | 2 120 / 424 | 2 473 / 495 | 3 179 / 636 |
| 0,20 | 3 768 / 754 | 4 396 / 880 | 5 652 / 1 131 |

Le nombre de joueurs est arrondi à `ceil(N/5)`. Une cible d'amélioration de 0,005 Brier multiplierait ces tailles approximativement par quatre ; une cible de 0,02 les diviserait approximativement par quatre. Le pilote de 200 combats sert à remplacer les hypothèses par les estimations observées, en utilisant des bornes supérieures prudentes pour éviter un sous-dimensionnement. Si les combats sont aussi corrélés par adversaire, l'analyse devra tenir compte des grappes joueur et adversaire (bootstrap multiway ou plan d'échantillonnage limitant les répétitions).

### Critères de conclusion proposés

- **Supériorité statistique :** borne supérieure de l'IC à 95 % de la différence moyenne appariée de Brier strictement inférieure à zéro.
- **Gain d'ampleur visée :** estimation ponctuelle de la différence au plus égale à `-0,01`. Si l'IC indique une amélioration mais que le gain observé est inférieur à 0,01, le résultat sera décrit comme une amélioration statistique plus faible que l'objectif de planification.
- **Résultat inconclusif :** IC contenant zéro ou échantillon insuffisant ; cela ne prouve ni équivalence ni absence d'effet.
- **Régression :** IC indiquant une dégradation ; ne pas promouvoir la candidate.

Le log-loss est secondaire. Pour éviter les valeurs infinies, les deux versions utilisent le même bornage `epsilon = 1e-6` : `p_clip = min(1 - epsilon, max(epsilon, p_raw))`. Le Brier est calculé avec la probabilité brute `p_raw` ; le log-loss utilise `p_clip`. Les valeurs brutes et bornées sont conservées.

### Budget de simulations et graines

La fonction `duel()` appelle `B.seeded(seed)`. Le plan Arène dérive des graines uint32 de manière déterministe à partir de l'index du duel et de son décalage. Cela établit que le code transmet une graine explicite au BattleCore, mais ne suffit pas à prouver que toutes les opérations du moteur sont déterministes.

Règle de budget proposée, alignée sur le comportement déjà décrit dans la PR :
- Départ à **1 000 graines** par état et par version.
- Ajouter des lots de **1 000 graines**, avec exactement la même liste de graines pour 6.12.9 et la candidate.
- Arrêter seulement lorsque la demi-largeur de l'intervalle de confiance Monte-Carlo à 95 % de la probabilité estimée est au plus de **2 points de pourcentage pour les deux versions**.
- Employer une séquence d'intervalles valide sous vérifications successives (confidence sequence ou dépense d'alpha pré-définie), plutôt que de réutiliser naïvement un IC 95 % ordinaire à chaque palier.
- Si le seuil n'est pas atteint dans le budget de calcul disponible, conserver le résultat comme précision Monte-Carlo insuffisante et ne pas le présenter comme validé. Les graines ne sont jamais comptées comme des combats réels supplémentaires.

Un test de rejeu Arène a été ajouté à `moteur/tests.mjs` : il appelle la vraie chaîne `duel() → B.seeded(seed) → auto()`, compare la trace d'actions et l'état final de deux exécutions, et fait échouer le test si `Math.random` global est appelé. **Ce test n'a pas encore été exécuté avec le moteur installé.** Une tentative de CI dédiée a été bloquée avant le test : `kitsu.games` répond HTTP 403 depuis les runners GitHub Actions. La CI standard vérifie uniquement la syntaxe de `moteur/tests.mjs` et ne charge pas les assets du moteur local. Aucun résultat de rejeu natif n'est donc revendiqué. Les tests existants de Campagne et de Raid à graine identique ne remplacent pas ce test PvP.

### Collecte, calendrier et exclusions

La collecte finale devra provenir d'un export volontaire de combats terminés, fourni par plusieurs joueurs. Les identifiants de joueurs/adversaires seront pseudonymisés ; chaque enregistrement conservera l'identifiant unique du combat, le patch, les deux équipes, variantes, niveaux, étoiles, éveils, passifs, collectifs, modules, côté, statistiques et PV maximum initiaux, résultat, tours/K.O. si disponibles, SHA des deux moteurs, probabilités horodatées avant résultat et graines utilisées.

Un même joueur ne contribuera pas plus de cinq combats au jeu principal sans réviser le plan de grappes. Le recrutement peut passer par un groupe de testeurs Kitsu et un export de match opt-in. Le débit réel doit être mesuré avant de promettre une date. À titre d'ordre de grandeur, 4 500 combats prendraient 180 jours à 25 combats valides/jour, 90 jours à 50/jour ou 45 jours à 100/jour. Ces durées sont des scénarios de débit, pas une promesse ni une justification statistique de 4 500.

Si le patch du jeu change, les cohortes de patch ne seront pas mélangées. On clôturera l'ancienne cohorte et on constituera une nouvelle cohorte avec les deux versions évaluées sur le même patch. Si le nombre de combats ou de joueurs requis n'est pas atteint, le résultat restera **inconclusif** : publier l'IC, l'effectif, le taux de collecte et l'effet minimal détectable, sans prétendre que la candidate est meilleure ou équivalente.

Exclusions fixées avant collecte : doublon technique d'un même combat, mauvais mode, patch incompatible, match interrompu/non terminé, ou données pré-combat essentielles impossibles à reconstruire. Aucune exclusion selon le résultat, le vainqueur, la composition ou l'écart entre prédictions. Les échecs techniques de prédiction d'une version seront comptés et rapportés séparément ; ils ne seront pas silencieusement supprimés.

Ce protocole est un **brouillon à discuter**. Il ne devient définitif qu'après estimation de la variance/ICC du pilote, vérification du rejeu des graines sur le moteur installé et accord explicite sur l'effet Brier minimal pertinent.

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


## Outil de mesure appariée (étape 1)

Le module `app/src/arena-paired-evaluation.mjs` expose `evaluateArenaPairs`. Il calcule Brier, log-loss (epsilon 1e-6), exactitude au seuil 0,5 et calibration par dix classes fixes. Les différences sont candidate moins référence. Pour chaque métrique, un intervalle percentile bootstrap apparié par grappe de joueur (10 000 réplications déterministes) est fourni à partir de 40 grappes ; en dessous il est absent. Ce seuil est une précaution d'affichage, pas une justification de puissance statistique. Ces intervalles sont approximatifs et descriptifs, non une procédure d'arrêt séquentiel ni une autorisation de publier.

Entrée : manifeste avec `patch`, `baselineCommit`, `candidateCommit`, `excludedIds` (diagnostic et pilote), `rows`. Chaque ligne contient `id`, `patch`, `cluster` (identifiant local pseudonymisé stable du joueur), `cohort: 'validation'`, `resultSource: 'server'`, `outcome` (1 victoire, 0 défaite), `outcomeAt` et deux prédictions `baseline` / `candidate` avec `commit`, `p`, `configuration`, `seeds` et `predictedAt`. Les signatures de configuration et de graines doivent être identiques pour les deux versions. Les timestamps utilisent une même horloge. Les lignes incompatibles, doublons, résultats non binaires ou rétrospectifs sont rejetés, jamais ignorés silencieusement. La politique de traitement des nuls doit être gelée avant collecte et leur nombre rapporté.

L'outil ne collecte pas de matchs, ne vérifie pas lui-même les signatures ni la provenance des horodatages et ne lance pas les simulateurs. Il faut encore construire le manifeste authentique, figer le protocole et vérifier l'indépendance des lots et la puissance statistique. Aucun résultat synthétique de test ne constitue une preuve de gain en jeu. Le module reste sur la PR #31, sans intégration UI, sans changement de DA et sans publication.
