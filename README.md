# KitsuV2 · Guide Windows

## 6.13.0 — Moteur Kitsu automatiquement actualisé

- Le moteur du jeu est vérifié au démarrage puis toutes les 15 minutes.
- Le Coach Tampermonkey reconnaît les bundles `app-*` et `clock-*` du jeu.
- Les scripts et dépendances sont découverts automatiquement depuis Kitsu.games ; aucun numéro de version ni empreinte à modifier manuellement.
- Les nouveaux fichiers sont validés avant installation. Une mise à jour incompatible laisse le dernier moteur fonctionnel en place.
- Les calculs en cours ne sont pas interrompus : le Coach applique le nouveau moteur dès que le serveur est libre, et le worker de l’application attend la fin de son calcul.
- Les résumés et comparaisons de patch sont ajoutés automatiquement au journal.
- Le profil global « Tous les trios légaux · auto » balaie toutes les compositions légales sous le plafond de puissance, sur six combats représentatifs, avant la validation approfondie des finalistes.
- La présélection rapide utilise désormais les liens réels du jeu et les franchises/séries ; le rapport distingue les candidats, le nombre de trios testés et les validations personnelles.
- Les profils Rapide, Approfondie, Nocturne et Personnalisée restent des recherches structurées non exhaustives ; seul le profil large est exhaustif sur les trios.
- L'estimation de durée du global se base sur la vitesse du dernier balayage global, et n'emprunte plus la vitesse d'une campagne personnelle.

[Télécharger KitsuV2](https://github.com/akasunaxv/KitsuV2/releases/latest) · [Guide Tampermonkey](https://github.com/akasunaxv/KitsuV2/releases/latest/download/kitsu_v2.user.js) · [Coach classique](https://github.com/akasunaxv/KitsuV2/releases/latest/download/coach-classique.user.js)

## 6.12.2 — Journal permanent des patchs du jeu

- Une page dédiée rassemble tous les patchs détectés du jeu, avec recherche et filtres.
- Les nouveautés sont regroupées par franchise et les modifications sont détaillées sans résumer les cartes en un bloc illisible.
- Les patchs restent archivés, avec statut lu/non lu par version. Les notes de version KitsuV2 restent séparées.

Voir le [journal technique des changements](CHANGELOG.md).

## 6.12.0 — Intelligence évolutive et optimisation des ressources

- Arène : Top 20 conservé, présélection plus approfondie et diversifiée, audit indépendant sur des adversaires distincts.
- Recherche de trios légaux uniques et réévaluation des compositions historiques. Simulation des deux côtés contre le même adversaire ; arrêt propre des duels non résolus.
- Tier list : intervalles tenant compte des résultats non résolus ; apprentissage soumis à une validation sur plusieurs compositions adverses inédites.
- Sanctuaire PvP : simulations combinées de deux améliorations de modules réellement possédés, coûts natifs et budget disponible ; pas d'addition fictive des gains.
- Cache de duels par blocs réutilisables de 16 tirages, SQLite sur disque lorsque disponible, journal de secours ; archives historiques conservées, métadonnées seules en mémoire côté serveur.
- Invalidation des rapports personnels lorsque les équipes protégées changent. Statistiques par adversaire confirmé et métriques de cache/audit.
- Les fonctionnalités PVE, le Coach, les recommandations d'invocation, la collection et la Transcendance sont conservées.

Les gains CPU/RAM du moteur complet et les mécaniques PvP restent à valider en jeu sur une vraie collection. Voir [le chantier technique](docs/CHANTIER-6.12.md).

## 6.11.0

- Arène mondiale sur le catalogue complet, classement Top 20, tier list, historique des patchs et export PNG.
- Coach PvP en lecture seule, analyse des décisions et des matchs, calibration conditionnelle.
- Bannières multi-modes, optimisation des modules et objectifs stratégiques personnalisés.
- Les simulations restent estimatives ; validation en jeu et benchmark réel encore nécessaires. Voir [le détail technique](docs/ARENA-WORLD.md) et [les nouveautés](CHANGELOG.md).

## 6.10.4

- Campagne et Cauchemar : présélection et validation avec la politique auto KitsuV2, sans relancer la course historique. Les anciens journaux sont conservés.
- Arène : retrait du classement heuristique préalable ; Coach connecté au moteur de duels natif pour une recherche rapide sur une présélection bornée.
- Coach : classement, confirmation Cauchemar et conseil de combat sur PC et dans le navigateur utilisent le même évaluateur automatique. Modules réels synchronisés, candidats invalides exclus.
- Mises à jour : délai maximal de 15 secondes pour la vérification initiale, état réessayable, distinction entre script actif et ancienne version déconnectée, lien d'installation correspondant à l'application, bandeau corrigé.
- Conservation des sauvegardes, générations IA et simulations dont les signatures restent compatibles. Les analyses spécialisées et anciennes tâches d'entraînement restent séparées.
- La validation complète en jeu et sur un inventaire réel synchronisé demeure nécessaire.

## 6.10.3

- Campagne et Cauchemar : conservation des modules déjà équipés et traçabilité des exemplaires physiques dans les résultats.
- Diagnostic des places libres : distinguer inventaire non synchronisé, stock vide, exemplaire utilisé, placement refusé, conflit, plafond de puissance et recherche limitée.
- Affinage du finaliste : remplissage, échanges de modules et variantes de collectifs, comparés au témoin avec des tirages appariés supplémentaires.
- Réduction des variantes équivalentes ; les simulations compatibles restent réutilisables.
- Validation PR 13 : 99 tests applicatifs, 61 contrôles moteur et compilation Windows réussis. Les essais sur 15 mondes et six difficultés utilisent des modules théoriques, non le stock réel. La recherche reste approchée ; aucun gain général de vitesse ou de taux de victoire n'est garanti.

## 6.10.2

- Campagne : retrait du tableau « Ton trio, combat par combat » et de l'ancien classement local redondant. La carte des mondes, les meilleurs trios, le podium global, le Top 10 et les graphiques sont conservés.
- Diagnostic : affichage des combats sous 90 % sans solution confirmée. Les spécialistes ayant exactement le même trio, éveil, niveaux, étoiles, modules et collectifs sont regroupés ; leurs étapes et difficultés sont listées ensemble.
- Modules : recherche séquentielle sur les emplacements légaux des meilleures équipes candidates, avec comptage des variantes testées. Les emplacements libres indiquent leur motif. La recherche reste approchée et ne prétend pas explorer toutes les permutations.
- La restauration des générations et l'ADN introduits en 6.10.1 sont conservés.

## 6.10.1

- Dans **Le modèle**, compare les générations des équipes compatibles. Le volet ADN présente les cartes, modules et collectifs du trio.
- Restaure une stratégie validée en Campagne, Cauchemar, Arène, Tour ou Raids. Les scores automatiques restent inchangés. En Arène, le prochain calcul retrouve la stratégie restaurée sur disque.
- Le serveur vérifie la compatibilité avec la sauvegarde et refuse les changements pendant un calcul.

## 6.10.0

- Tour, Raids et Arène utilisent le même parcours de calcul équipé. Les archives de travail restent locales. La carte et le tableau de Campagne restent disponibles.
- Choisis **Tactiques manuelles** pour comparer les priorités d’action en Tour ou en Raid, ou cibler les combats sous 90 % en Campagne et en Cauchemar. Le modèle garde la stratégie active si la candidate ne dépasse pas aussi le témoin sur de nouveaux tirages. Les taux auto gardent leur sens.
- La file permet d’ajouter et réordonner les calculs des trois modes. Les fiches retrouvent les modules du meilleur trio calculé. Le Coach distingue les suggestions manuelles.
- Téléchargement complet de l’installateur avec contrôle d’intégrité natif. Le bouton d’installation attend la confirmation du téléchargement.
- Recherche approchée. Les partenaires et ennemis restent à renseigner. Aucune garantie de résultat en jeu. Les limites et protocoles figurent dans docs/ETAT.md.

## 6.9.8

- Campagne : un seul rapport visible, carte des mondes et tableau combat par combat alimentés par le moteur KitsuV2. Les données historiques compatibles sont conservées.
- Téléchargement de secours dans le navigateur, état de mise à jour clarifié, versions du Coach et du Guide synchronisées.
- Les modèles multi-mode et les validations sur une collection réelle restent en développement.

## 6.9.6

- Campagne : rapport clarifié par monde, spécialistes confirmés numérotés par étape, compositions réellement distinctes et classement selon les validations finales.
- Assistant de combat avec filtres et recommandations de remplacement équipées ; données de présélection conservées en interne.
- Vérifications de non-régression des emplacements de modules et des règles de doublons propres à chaque mode.
- Les coûts et priorités d’amélioration sont centralisés dans le Sanctuaire.

- Sanctuaire : conseiller automatique relié à l’inventaire et aux équipes calculées. Il recommande les équipements, améliorations et farms utiles, avec coûts exacts, tout en protégeant les autres équipes suivies.
- Les coûts du catalogue complet sont désormais masqués dans une section de référence ; ils ne sont plus confondus avec des priorités de farm.

## 6.9.0

- Arène. Sur un duel saisi, l’apprentissage couvre les décisions alliées jusqu’à la fin du combat. Les stratégies compatibles peuvent proposer des actions. Chaque candidate doit battre la stratégie active et le mode automatique sur des tirages indépendants avant adoption. Les cinq dernières générations acceptées sont restaurables.
- Raids et Arène. Saisie du niveau, des étoiles, de l’éveil de carte et des deux emplacements selon disponibilité. Bilan du raid par personnage des partenaires saisis.
- Sanctuaire. Choisis un second trio et son mode pour vérifier l’effet des transferts. Les pertes observées et les donneurs inconnus excluent le transfert du plan. Estimation en jours à partir de tes rendements.
- Campagne et Coach. Les spécialistes confirmés au seuil passent en tête des propositions. Index des collectifs et cache des combats par fil.
- Les simulations restent locales. Les statistiques des autres joueurs doivent être saisies. Les résultats ne constituent pas une garantie en jeu.

## 6.8.0

- Arène avec adversaire saisi. Le conseiller apprend les trois premières décisions alliées. Relancer le même duel réutilise le classement et teste une nouvelle génération sur des tirages distincts.
- Campagne hors mode rapide. Sur les combats encore sous 90 % de 3★, le calcul teste des remplacements ciblés et affiche les spécialistes confirmés.
- Sanctuaire. Les six difficultés sont sélectionnables. Le plan indique les ressources manquantes.
- Tour. Le nouveau critère de régularité privilégie l’étage atteint dans au moins neuf simulations sur dix.
- Raids. Possibilité de saisir les trios partenaires, simulés au niveau 99 sans étoiles ni modules.
- Les taux sont des résultats simulés. Le guide affiche les décisions PvP apprises, leur exécution en jeu reste à vérifier.

## 6.7.0

- Sanctuaire. Choisis trois cartes et un objectif. Compare les transferts, fabrications et améliorations avec ton équipement actuel. Le conseiller reteste le plan complet avant de proposer une dépense. Aucun achat automatique.
- Arène. Indique les trois cartes et les modules adverses ou conserve le panel simulé. Consulte les contres, le premier personnage à jouer et les taux observés par action et cible. Les scénarios ne prédisent pas le classement réel.
- Campagne. Périmètre au choix, y compris les combats déjà à 3★. Les combats sous 90 % reçoivent plus de candidats. Le trio initial et son alternative sont retestés sur les mêmes tirages. Le Coach distingue les avantages nets et les cas à vérifier.
- Tour et Raids. Étages bloquants et bilan individuel des dégâts, gardes et ruptures du trio en raid.

## 6.6.0

- Campagne → Tous les trios · auto. Chaque trio admissible passe une sélection courte sur les mêmes combats. Seule la sélection finale fait l’objet des essais approfondis. Les variantes d’équipement et les collectifs restent échantillonnés.
- Calculs → File de calculs. Prépare plusieurs tâches, démarre la file ou suspends-la après le calcul actif. Les tâches en attente sont conservées sur le PC. Vérifie le profil avant la reprise.
- Reprise par lots et limitation du nombre de simulations simultanément préparées. Le bilan affiche le nombre de trios testés et de finalistes du balayage.

## Première utilisation

1. Installe l’application Windows x64 et ouvre-la avec internet pour la première vérification du moteur. L’installateur est non signé.
2. Ouvre le guide Tampermonkey sur kitsu.games avec Alt + K. Dans Synchronisation, utilise le code du PC ou importe le fichier enregistré par le guide. Le formulaire de liaison écoute uniquement sur 127.0.0.1:47123.
3. Dans Campagne, choisis tes raretés, le palier, les difficultés, les niveaux et les modules, puis clique sur Lancer le calcul. Équipés utilise les affectations du Sanctuaire si le plafond le permet. Pour optimiser les modules possédés ou à farmer, la course attribue un équipement initial légal lorsque possible. La finale choisit un trio par monde parmi les finalistes et spécialistes, puis optimise progressivement ses emplacements sur un échantillon. Elle mesure ensuite chaque combat restant en automatique sur 64, 128 ou 256 essais. La couverture compte les combats à au moins 90 % de 3★ (huit tours maximum et aucun K.O.). Le temps estimé inclut les essais principaux. Les alternatives peuvent prolonger la finale. Le mode Rapide limite la présélection à 768 trios, Approfondie à 6 144. Nocturne et Personnalisée conservent la course historique sans cette limite. La recherche est approchée.
4. Le menu compte les 3★ acquises sur les six difficultés permanentes. Les cadres restent vides tant que la sauvegarde ne correspond à aucun résultat. Actualise les cartes et équipements depuis Sauvegarde ou le coach classique. Le panneau historique écoute sur 127.0.0.1:47124 et conserve sa propre copie après la première ouverture. Pour la reprendre dans le guide, ouvre Synchronisation puis Importer depuis le coach.
5. Pour les conseils en jeu, active le coach classique dans Tampermonkey. Désactive les versions précédentes. Ne cumule pas coach-classique.user.js et kitsu_ai.user.js qui désignent le même coach. Le guide kitsu_v2.user.js reste distinct.

## Mises à jour

Dans Synchronisation, sélectionne Vérifier pour les mises à jour de l’application. Une fois le téléchargement terminé, choisis Installer et redémarrer ou quitte normalement. Le moteur de Kitsu.games, lui, se vérifie automatiquement au démarrage puis toutes les 15 minutes ; son installation attend la fin des simulations en cours.

[État des fonctionnalités, limites, mesures et feuille de route](docs/ETAT.md)

## Origine et maintenance

Le panneau classique, ses calculs et le coach reprennent la version 5.74.11 du dépôt (commit fc69fec), issue de [KitsuAI par Drien95](https://github.com/Drien95/kitsu-ai). Les crédits et droits des auteurs d’origine restent applicables. L’application principale, la liaison et la recherche avec modules ont été développées pour akasunaxv avec ChatGPT. Les visuels du jeu appartiennent à leurs titulaires. Les extensions privées du projet d’origine ne sont pas incluses.

Node 22 ou plus récent. Dans app, lancer npm ci, npm run lint, npm test puis npm start. Le script de préparation adapte le panneau et le coach à la version et au port. Sur Windows, npm run release génère l’installateur. Les builds sur main publient les versions inédites avec le manifeste et les scripts. Les mises à jour de l’application sont recherchées au démarrage puis toutes les quatre heures et appliquées en quittant. Le moteur du jeu est découvert, téléchargé, vérifié et appliqué automatiquement au démarrage puis toutes les 15 minutes. Les empreintes de contenu et la compatibilité sont contrôlées localement ; le dernier moteur valide est conservé en cas d’échec.
