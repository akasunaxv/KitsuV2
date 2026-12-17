# Préparation 6.12.0

- Version application, lockfile et script de liaison synchronisés.
- Premier lot validé en CI Windows : run 49999110207. Lot final et publication à vérifier.
- Top 20 conservé ; pas de Top 50/100. Voir CHANTIER-6.12.md.
- Publication autorisée par le propriétaire ; aucune certification des performances ou mécaniques sur la collection réelle.

# Préparation 6.11.0 — 17 décembre 2026

- Intégration cumulative des PR #22 et #23 (219 commits en avance sur main avant versionnage).
- Builds de référence [#288](https://github.com/akasunaxv/KitsuV2/actions/runs/49988138646) et [#309](https://github.com/akasunaxv/KitsuV2/actions/runs/49993274975) réussis.
- Version application et lockfile 6.11.0 ; le préparateur génère les scripts distribués avec le même numéro.
- Publication conditionnée au build final et à l'autorisation de publication. Les essais réels en jeu et les mesures de performance avant/après restent non validés.

## Progresser — recommandations vérifiées

- La page conserve deux actions compréhensibles : priorité XP et priorité d'invocation.
- Le classement « équipe idéale parmi toutes les cartes » et les anciens classements globaux ont été retirés.
- Les conseils de collectifs, XP, marché et souvenirs ne réutilisent plus les anciens trios historiques : ils utilisent les trios du dernier rapport Campagne natif et signé.
- Le calcul de bannière et de ticket LR utilise le moteur natif sur la collection actuelle ; les cartes déjà possédées, y compris les cartes éveillées, sont exclues des cibles.
- Les rapports Campagne, Tour et Raid portent maintenant l'empreinte de la sauvegarde. Le plan XP ignore les rapports d'une autre collection et les rapports qui ne sont pas calculés au niveau 99.
- Le calcul historique « tirage » est retiré des conseils lancés par défaut ; le conseiller natif d'invocation le remplace.
- Les tests couvrent les cartes éveillées, la référence native, les mesures d'invocation périmées et le rejet des rapports de progression obsolètes.

---

# Préparation 6.10.4

- PR 14 : fusion des principaux parcours Campagne/Cauchemar/Arène et raccordement du Coach, correctifs de synchronisation.
- Versions application, lockfile, scripts générés et version exécutée alignées sur 6.10.4.
- CI des correctifs jusqu'au commit ba0e89d réussie. Validation finale 6.10.4 et tests en jeu sur collection réelle restent nécessaires.

---

# Synchronisation et mises à jour — correctif

- Délai maximal de 15 secondes pour la vérification GitHub, avec retour à un état réessayable.
- Version du Coach active distinguée de la dernière version détectée hors connexion ; lien vers le script correspondant exactement à l'application installée.
- Message du Coach dans la barre latérale préservé indépendamment du statut de mise à jour de l'application.
- Le script source et sa version d'exécution sont vérifiés dans la CI ; il faut toujours confirmer la mise à jour Tampermonkey et recharger le jeu.

---

# Raccordement du Coach au moteur natif

- Les requêtes locales de classement des équipes et de confirmation Cauchemar utilisent désormais la fonction auto partagée. Les modules équipés du stock synchronisé sont intégrés aux trios admissibles ; absence d'inventaire signalée.
- Les suites d'actions du conseil PC utilisent la même politique, avec graines appariées et prise en compte des K.O. observables. Le classement Arène du Coach utilise des duels natifs sur une présélection bornée (10 cartes, 4 tirages de sélection, 32 de confirmation), adversaire complet estimé au niveau 99 sans modules.
- Le classement et les confirmations du Coach hors ligne, le conseil en direct (y compris Arène) et le worker navigateur embarquent maintenant la même fonction auto. Les anciennes tâches d'entraînement et les analyses spécialisées restent séparées : leurs scores ne sont pas assimilés aux scores auto. Aucun résultat de stock réel ni de performance en jeu n'est déclaré.

---

# Fusion des moteurs — branche de développement

- Le parcours Campagne installé saute la course, les classements et les spécialistes historiques. La présélection est simulée avec la politique auto KitsuV2, puis le même moteur valide les trios, modules, collectifs et spécialistes.
- Les précédents trios sont uniquement des candidats à revalider. Le format historique des étapes est projeté depuis les résultats auto, sous condition de reproduire les équipements ; aucun second calcul de classement.
- Les clés de simulation auto existantes sont conservées ; les résultats historiques utilisant une autre politique ne sont pas assimilés aux scores auto. Le nettoyage automatique des anciens journaux est désactivé sur le nouveau parcours.
- L’Arène native ne lance plus son ancien classement heuristique : les trios sont évalués par la recherche KitsuV2. Le journal de scores est inchangé.
- Un test synthétique de bout en bout vérifie le balayage, la validation et la reprise sans nouveaux jobs.
- La route historique autonome demeure pour les outils de diagnostic ; restent à unifier les autres actions historiques, le conseil en combat et les consommateurs des projections, ainsi qu'à tester le parcours réel et le coût complet. La fusion globale ne peut pas encore être déclarée terminée.

---

# État de KitsuV2 — 6.10.3

- [x] PR 13 fusionnée : modules équipés conservés, UID tracés, diagnostic des places libres, échanges et optimisation des collectifs.
- [x] [CI Windows PR 13](https://github.com/akasunaxv/KitsuV2/actions/runs/49810302900) : 99 tests applicatifs, 61 contrôles moteur, lint, compilation et installation de contrôle.
- [x] Banc théorique : 83/90 à 88/90 emplacements sur le panel boss Cauchemar normal ; relecture ponctuelle des 16 392 étapes : 14 158 à 14 181 succès 3★. Cauchemar normal hors sélection : 2 321 à 2 315. Ces mesures ne garantissent pas une amélioration générale.
- [ ] Stock réel non validé : sauvegarde disponible sans inventaire des modules. Nouvel export du Coach nécessaire.
- [ ] Contrôle visuel sur le PC utilisateur et mesure reproductible des performances à grande échelle.

---

# État de KitsuV2 — 6.10.2

- [x] Les trois correctifs Campagne ont été fusionnés dans main via la PR 11, sur la base de la 6.10.1.
- [x] Tableau combat par combat et classement local redondants retirés ; carte, podium, Top 10 et graphiques conservés.
- [x] Spécialistes regroupés par composition réellement identique, équipements et collectifs ; étapes et difficultés regroupées.
- [x] Recherche de modules étendue aux emplacements légaux des meilleures équipes candidates ; journal du nombre de variantes et motif des emplacements libres.
- [x] 11 contrôles ciblés réussis. CI Windows de la PR 11 réussie : npm ci, npm run lint, npm run release (incluant npm test) et moteur/tests-puissance.mjs.
- [ ] Mesurer la durée avec un inventaire volumineux et valider l'affichage/les modules sur une sauvegarde réelle. Aucun résultat de collection réelle n'est déclaré.
- [ ] Validation complète de l'installation 6.10.2 et du redémarrage sur le PC utilisateur après publication.

---

# État de KitsuV2 — 6.10.1

- [x] Restauration persistante des stratégies acceptées par contexte. Tests de stockage pour Campagne dont Cauchemar, Tour, Raids et Arène. Journal Campagne invalidé par révision de stratégie, résultats automatiques conservés.
- [x] Comparaison des générations et ADN dans Le modèle. Parcours Chromium Tour avec données synthétiques, restauration et relecture sur disque. API locale testée avec rejet sans jeton, succès puis rejet de la date périmée.
- [x] 90 tests applicatifs, 61 tests du moteur, ESLint et double préparation réussis. [Windows et publication](https://github.com/akasunaxv/KitsuV2/actions/runs/49801470257) du commit 7dfa0bc. Migration silencieuse 6.10.0 vers 6.10.1 avec contrôle du paquet et ouverture du tableau de bord.
- [x] [Téléchargement Windows](https://github.com/akasunaxv/KitsuV2/actions/runs/49801889957) de 109 756 388 octets par le composant de la 6.10.1 sous Electron configuré en 6.9.8. SHA-512 vérifié et trois scripts conformes. Installation testée séparément. Le redémarrage depuis le bouton sur un PC utilisateur reste à vérifier.
- [ ] Reste de la checklist 6.10.0 ci-dessous, dont validation sur collection complète, généralisation hors échantillon et intégration Coach et AutoPilot en jeu. Aucun gain de taux de victoire déduit de ces tests.

# État de KitsuV2 — 6.10.0

## Contrôles du 16 décembre 2026

Branche feature/multi-mode-learning issue du commit a483097. La liste ci-dessous complète les checklists des versions précédentes. Les cases validées concernent le parcours indiqué.

- [x] Anciennes vues de résultats débranchées du panneau intégré. Campagne, carte, tableau, Tour, Raids, Arène, Calculs et Synchronisation contrôlés dans Chromium avec pont Electron simulé, moteur vérifié et collection synthétique. Ajout Tour à la file contrôlé. Les paramètres et anciens journaux restent sur disque.
- [x] Sélection manuelle par mode. Six règles initiales puis quatre priorisées selon les résultats de trios similaires. Signaux de cartes, paires, collectifs et modules. Le code des règles est fixe. Le sélecteur apprend leur valeur relative. Les priorités de Tour et de Raid ne changent jamais le score auto affiché.
- [x] Contrôle apparié sur de nouveaux tirages des mêmes situations. 32 essais de présélection et 192 de validation par règle testée, 5 et 32 en Tour. Adoption si le gain moyen dépasse 1,96 erreur standard et si au moins cinq tirages gagnent, contre le témoin et le modèle actif. Cette règle empirique ne garantit aucune généralisation. Les 12 dernières évaluations restent consultables. Les 24 derniers contextes locaux Tour, Raids et Arène sont isolés par empreintes.
- [x] Deux générations exécutées en local sur un sous-ensemble de sauvegarde hors réseau. Au second lancement, les classements de Tour, Raid et duel ont requis zéro nouvelle simulation de classement. L’entraînement consomme des essais supplémentaires. Campagne ciblée avec reprise des observations, contrôle des conseils à part du classement.
- [x] Tests Linux avec Node 24, préparation appliquée deux fois, ESLint, 85 tests applicatifs et 61 tests du moteur. [CI Windows](https://github.com/akasunaxv/KitsuV2/actions/runs/49798761463) réussie. Installation silencieuse de la 6.9.8, mise à niveau 6.10.0, changement du paquet et ouverture du tableau de bord. Publication du commit 1da9a2a.
- [x] Banc public via node tools/bench.mjs DOSSIER_DES_RESSOURCES 12 wide. Moteur D8kWxcsn, 3 fils, 455 trios, 72 combats et 97 861 simulations nouvelles. Un passage froid par version, 49,944 s puis 48,604 s. Reprise 2,439 s puis 2,519 s. Pic RSS 1 341 232 puis 1 392 772 Kio. Empreinte identique 69a0f43925ba5720ca860748937e540ba51f1da406dfa3a8b044065a9b1a3527. Différence trop faible pour conclure à une accélération générale. Index des effets réservé à l’empreinte exacte. Toute copie dérivée du moteur est comparée octet par octet avant réutilisation.
- [x] Téléchargement complet sans requêtes partielles. Vérification native conservée, gestion des erreurs, annulation et nouvel essai. La CI vérifie l’installateur précédent par SHA-256, le manifeste par SHA-512 et le démarrage après migration.

- [x] [Test du canal public sous Windows](https://github.com/akasunaxv/KitsuV2/actions/runs/49799449113). Electron configuré avec la version de départ 6.9.8 et le composant de téléchargement 6.10.0 a reçu 109 751 339 octets pour la 6.10.0. SHA-512 conforme au manifeste, trois scripts conformes aux sources après normalisation des fins de ligne. Aucune exécution automatique de ce fichier dans ce test. L’installation a été testée séparément.
- [x] Collection synthétique de cinq cartes, deux passages en Raid et Tour. Le deuxième a repris 1 656 et 360 simulations de classement respectivement. Les tactiques ont progressé jusqu’à la génération 2. Les candidats issus de la mémoire ont aussi été transmis au duel. Ce test ne mesure pas un gain de victoire.

## À poursuivre

- [ ] Valider le parcours continu depuis un poste utilisateur sous 6.9.8 jusqu’au redémarrage, le retour arrière automatique et les migrations de sauvegardes réelles. Ne jamais valider automatiquement une nouvelle empreinte.
- [ ] Campagne, Cauchemar et Sanctuaire sur inventaire synchronisé complet. Renforcer le classement sur les combats sous 90 %, comparer les deux bilans à paramètres identiques et mesurer la consommation mémoire à grande échelle.
- [ ] Unifier aussi les politiques héritées de présélection, d’entraînement et de conseil. Achever le modèle vivant et la restauration interactive intermode. Mesurer la généralisation sur des adversaires et équipes jamais vus. Le partage de propositions de trios concerne les calculs natifs Tour, Raids et Arène.
- [ ] Contrôler les bonus observés en PvP, les collectifs de raid, les partenaires réels et les contres en partie. Contrôler le Coach et l’AutoPilot en session autorisée, arrêt, reprise et spécialistes équipés inclus.
- [ ] Comparer les autres écrans aux références et terminer les rubriques du cahier initial. Les vérifications locales ci-dessus ne couvrent pas les guides, événements, guilde, albums et progression dans leur intégralité.

---

# État de KitsuV2 — 6.9.8 (candidat à publication)

## Rapport Campagne et mises à jour
- Les archives et les anciens classements ne sont plus visibles dans le panneau intégré ; données et journaux historiques conservés. Les 3★ acquises en jeu restent séparées des simulations.
- La carte conserve les cases colorées, les filtres par difficulté et la progression au seuil de 90 %. Le plan combat par combat affiche les difficultés côte à côte et les équipements des spécialistes confirmés. Un rapport qui ne contient pas la validation commune demande un nouveau calcul.
- Le bouton de secours ouvre l’installateur connu dans le navigateur ou la page des releases GitHub ; l’état natif conserve la version disponible pendant un échec. Le Coach est aligné sur la version de l’application. La CI Windows doit valider et empaqueter la 6.9.8 avant publication. La signature de calcul reste 6.9.7 pour préserver le journal compatible.
- Contrôles effectués hors Windows : syntaxe du script de tableau de bord et transitions simulées de l'updater. Tests statiques ajoutés ; CI et contrôle de l'interface réelle requis.

## Travail restant (ne pas considérer comme livré)
- [ ] Fusion des politiques de combat des modes Tour, Raids et Arène : une seule interface de résultats, distinguer strictement auto et conseil manuel ; comparer à paramètres et graines identiques.
- [ ] Apprentissage multi-mode : modèles par mode, partage des caractéristiques compatibles, entraînement sur historique compatible, jeux de validation indépendants, promotion et restauration des générations sans régression ; ne pas assimiler les simulations à un apprentissage.
- [ ] Tour : régularité des étages, modules et collectifs ; Raids : bonus, partenaires, résultats par boss ; Arène : contres, actions manuelles, probabilités mesurées et vérification des modules.
- [ ] Coach et AutoPilot : synchronisation, sélection des spécialistes validés, reprise, arrêt et diagnostics de bout en bout ; vérifier les données réelles et l'absence de régression.
- [ ] Importer une sauvegarde réelle anonymisée uniquement en local ; mesurer couverture, durée, qualité des recommandations à périmètre égal. Ne jamais publier les données personnelles de collection.
- [ ] Validation Windows complète, test de migration sans effacement, téléchargement automatique et manuel, puis publication seulement après validation.

---

# État de KitsuV2 — 6.9.7

## Fusion des résultats de Campagne
- Podium et Top 10 issus d’une validation commune stratifiée (échantillon, non exhaustif), configurations équipées, couverture à 90 % prioritaire. Les anciennes présélections restent des candidats, pas des résultats définitifs.
- Carte des mondes, plan par étape, diagnostics, graphiques de difficulté, de monde et de boss, export PNG des équipes et équipements alimentés par le rapport auto.
- Comparaison de l’IA historique et d’Auto sur les mêmes équipes, modules, tirages et règle 3★ ; l’IA historique reste un conseil manuel. Les anciennes évaluations auto compatibles conservent leur espace de clés.
- Le budget de spécialistes est utilisé par la recherche auto approfondie (limite contrôlée entre lots) au lieu de financer une seconde recherche historique. Les collectifs et diagnostics historiques approfondis sont évités dans le flux unifié ; le moteur historique demeure une présélection. Le guide reçoit uniquement les trios validés en auto lorsqu’un résultat compatible existe.
- Tests Windows et vérification sur collection réelle requis. La fusion intégrale des algorithmes Tour/Raids/Arène et de l’apprentissage global reste à terminer ; le journal commun ne signifie pas que les politiques de combat sont fusionnées.

---

# État de KitsuV2 — 6.9.6

## Conseiller automatique du Sanctuaire

- [ ] Remplacement du formulaire manuel par une analyse automatique des modules possédés et des ressources importées.
- [ ] Réutilisation des équipes issues des derniers calculs compatibles : un contexte par monde Campagne, raid, Tour et Arène selon les résultats disponibles. L’équipe actuelle du Coach sert de secours pour la Campagne.
- [ ] Évaluation des changements sur toutes les équipes suivies. Un transfert depuis un donneur non observé est refusé ; une baisse statistiquement significative dans un autre contexte bloque le changement.
- [ ] Affichage séparé du plan abordable, des améliorations à farmer, des coûts et des ressources manquantes. Le catalogue est conservé en référence repliée.
- [ ] Validation automatique complète sur Windows, tests unitaires et vérification de l’installateur à effectuer avant publication.

## Fusion progressive
- Le trio principal de Campagne est choisi sur la couverture à 90 % de la validation commune, avant de calculer les spécialistes, diagnostics et améliorations.
- Carte des mondes reconstruite depuis les résultats auto, avec les archives historiques conservées séparément.
- Arène : analyse rapide historique par défaut ; arrêt direct du worker des optimisations, sans rechargement du panneau.
- Les optimisations Tour/Raids/Arène passent par le serveur local et son ordonnanceur. Les évaluations terminées sont journalisées par empreinte du moteur, de la collection, des paramètres et des sources. Arrêt via la commande native ; relance avec les mêmes paramètres pour reprendre les évaluations.
- L'analyse rapide historique de l'Arène reste disponible par défaut et ses équipes servent de référence à la recherche approfondie. Les scores heuristiques ne sont pas des taux de victoire. Le premier balayage de la simulation générale reste approché.
- La reprise des ouvertures et de l'apprentissage en cours de duel, la fusion intégrale du podium global, des exports et de tous les modes restent à terminer. Les tests Windows doivent passer avant publication.

## Campagne — résultats et décisions

- Les compositions sont dédoublonnées par identité de carte, indépendamment de l'ordre et des formes d'une même carte. Le podium final est classé sur la validation commune, et le trio affiché correspond à la meilleure validation.
- Les spécialistes confirmés sont regroupés par monde et difficulté, avec le numéro d'étape, le contrôle du trio principal et la solution équipée.
- Le détail des combats devient un assistant filtrable : étape, difficulté, taux 3★, boss, alternative et modules par emplacement.
- Les classements globaux et présélections internes ne sont plus affichés dans le rapport courant ; les données et calculs restent conservés.
- Les emplacements sont lus depuis l'état réel d'éveil de la carte. Les conflits et doublons ne sont pas codés avec une règle universelle : ils sont contrôlés par les règles natives du mode. Des tests couvrent les deux emplacements, les exemplaires physiques et le filtrage des doublons.
- Les résultats de campagne utilisent l'algorithme 6.9.6. Un nouveau calcul est nécessaire pour produire le rapport avec cette sélection canonique.

## Limites à garder visibles

- Les résultats restent des simulations locales. Les modes sans calcul historique ne sont pas inventés : ils ne sont pas inclus dans le plan tant qu’aucune équipe de référence n’est disponible.
- La protection porte sur les équipes présentes dans l’historique compatible et l’équipe actuelle connue du Coach. Elle ne peut pas garantir la conservation d’une équipe qui n’a jamais été enregistrée.
- Le conseiller ne modifie jamais les équipements dans le jeu ; il fournit un plan à appliquer manuellement.

---

# Correctif 6.9.1 — synchronisation Coach

- Connexion locale : démarrage partagé et vérification périodique du heartbeat sur le port 47124. Le pont historique 47123 reste disponible pour compatibilité, avec son contrôle de liaison intact.
- Synchronisation : lecture locale de la sauvegarde du Coach et import différé pendant les calculs du guide. Pas de suppression des clés historiques ni des sauvegardes.
- Installation : un seul Coach recommandé ; désactiver le Guide séparé dans Tampermonkey. Export JSON conservé.
- Validation : compilation Windows via Actions ; connexion réelle au navigateur et comportement des deux historiques à contrôler sur le PC. La fusion complète des moteurs n’est pas réalisée.

# État de KitsuV2 — 6.9.0

## Reprise du 16 décembre 2026 après la 6.8.0

Les cases cochées portent sur les contrôles décrits, jamais sur une rubrique entière.

- [x] Arène manuelle. Deux passes de 32 trajectoires, branches à chaque décision alliée jusqu’à la fin. Abandon en cas de boucle. Les modules restent automatiques. Le modèle tabulaire réutilise des propositions de douze duels compatibles au plus sur les situations dont la clé correspond. Validation sur 256 nouvelles graines contre la stratégie active et l’automatique, puis 64 trajectoires pour le guide. Dix entrées d’historique, cinq stratégies acceptées restaurables. Un import compatible conserve le calcul et ses générations. Les anciens résultats ne servent pas à entraîner cette version si la signature diffère.
- [x] Arène et Raids. Les valeurs observées se saisissent manuellement. Étoiles, niveaux, éveil de carte et deux modules selon les emplacements. Application de l’éveil en duel via withLk. Le moteur de raid ignore les collectifs et l’éveil de compte. Les partenaires saisis ont un bilan par unité. Les profils aléatoires servent uniquement aux groupes laissés vides.
- [x] Sanctuaire. Objectif principal et contrainte sur une deuxième équipe ou un autre mode. Vérifier les changements sur les cartes partagées et le retrait sur le donneur. Rejeter une perte moyenne observée ou un donneur non renseigné. Le second scénario utilise des essais appariés et un cache propre. Une moyenne non négative ne garantit pas l’absence de perte. Durée de farm calculée sur les deux flux simultanés fournis, inconnue si un rendement nécessaire manque.
- [x] Campagne. Les fils réutilisent un index limité aux cartes concernées et 512 combats maximum. Retour au catalogue complet avant les autres tâches. Le Coach priorise les alternatives avec avantage confirmé atteignant 90 % et indique leur équipement simulé. Le guide PvP affiche la séquence majoritaire par décision et les modules du contre.

## Mesures reproductibles et limites

- 52 tests applicatifs, 61 contrôles de puissance, lint et préparation idempotente. Chromium sur données de contrôle avec moteur validé et pont Electron simulé. Vérification des pages Arène, Tour, Raids et Sanctuaire, du cache, du deuxième objectif et de la sortie du guide. Restauration contrôlée par test automatisé du modèle. La CI Windows contrôle le paquet, le manifeste et une migration depuis la 6.4.0.
- Moteur D8kWxcsn. Deux variantes du même affrontement synthétique ont donné 254 contre 221 et 232 contre 194 victoires sur 256. La génération suivante du premier duel a égalé la précédente à 255 et a été écartée. Sur quatre autres scénarios, le mode automatique gagnait déjà 256 fois sur 256 et aucune stratégie n’a été promue. L’éveil a changé la référence. Ni taux classé, ni mesure d’un progrès général entre versions.
- Commande du banc depuis la racine avec les ressources validées, node tools/bench.mjs CHEMIN 12 wide. Trois fils, 455 trios, 72 combats. Avant et après l’index, même empreinte des résultats mondiaux, 43 217 simulations nouvelles, 69 combats au seuil, 4 541 réussites sur 4 608. Premier passage 30,308 puis 30,240 s, reprise 2,626 puis 2,274 s sans recalcul. Pic à froid déclaré 1 420 748 puis 1 357 804 Kio. Une paire de mesures avec charge variable, aucune accélération générale démontrée.
- Contrôle complémentaire borné de substitutions sur une position par monde et difficulté, avec équipement reconstitué et présélection par puissance. Les données de compte et les résultats individuels restent hors dépôt. Ce protocole ne valide ni la totalité des combats faibles ni le classement complet de l’application.

## Checklist active à poursuivre avec les tableaux historiques

- [ ] Campagne intégrale, comparaison des bilans HTML à périmètre égal, cache du premier passage et coûts CPU. Réutiliser uniquement les journaux compatibles.
- [ ] Modèles par mode hors duel, transfert entre contextes différents, attribution des gains aux passifs et modules, validations sur adversaires réels. Contrôler les sauvegardes volumineuses et l’interface de restauration Windows.
- [ ] Sanctuaire avec export réel contenant gear, arbitrage conjoint sur plusieurs objectifs, rentabilité par devise et ressources constatées. Les taux quotidiens sont déclaratifs.
- [ ] Tour et Raids avec contrôle des bonus en jeu, plans par boss et optimisation d’équipes partenaires. Vérifier le Coach et AutoPilot en situation. Aucun pilotage supplémentaire sans validation.
- [ ] Rubriques des PDF, progression, albums, événements, guides, statistiques et unification des historiques. Différences sémantiques des patchs et restauration automatique de la version stable à terminer.

# État de KitsuV2 — 6.8.0

## Reprise du 16 décembre 2026

Les sections précédentes restent en historique. Ce bloc précise les changements et les limites depuis la 6.7.0.

- [x] Campagne. Après les alternatives habituelles, regrouper les combats toujours sous le seuil par équipe de départ. Tester jusqu’à 30 substitutions, 60 en nocturne, avec nouveaux collectifs. Présélection de 4 essais puis 16 pour cinq variantes au maximum. Deux séries distinctes contre la source puis le trio du monde, seuil de 90 % et intervalles séparés. En mode équipé, réappliquer les modules des cartes de la sauvegarde. En stock ou farm, conserver les modules par emplacement. Recherche bornée, désactivée en rapide.
- [x] Arène. Sur un adversaire choisi, apprentissage tabulaire des trois premières décisions alliées sur le contre retenu. Simulation des branches disponibles, stratégie automatique ensuite. Validation appariée sur 256 nouvelles graines. Historique local et conservation de la stratégie précédente si le gain est incertain. Les fréquences du guide décrivent des situations observées.
- [x] Cache des calculs avancés. Empreintes du contenu des fichiers moteur, du conseiller, des paramètres, des modules et des données de collection utilisées. Les générations suivantes d’un même duel reprennent le classement. Les calculs historiques gardent leur journal distinct.
- [x] Raids avec saisie des partenaires et contrôle des doublons, Tour avec critère de régularité, Sanctuaire avec choix des six difficultés et affichage des ressources manquantes.

## Vérifications locales sur données synthétiques

- 42 tests applicatifs et 61 tests de puissance réussis. Lint, préparation répétée et syntaxe des scripts contrôlés.
- Chromium avec moteur D8kWxcsn et pont Electron simulé. Un duel fixe a donné 166 victoires contre 127 sur 256 tirages. La deuxième génération, 180 contre 165 sur une nouvelle série, a été écartée pour incertitude. Contrôles de la sortie du guide, du raid à deux, de la régularité et du cache du Sanctuaire (323 variantes). Aucune extrapolation au classement réel.
- Filtrage des collectifs des deux trios fixes. 122 entrées conservées sur 3 233 dans ce cas. Après échauffement, deux lots de 300 duels par méthode, ordre ABBA, mêmes graines. 1 713 ms contre 1 218 ms cumulées, soit environ 29 % de temps en moins sur cette boucle. Résultats identiques pour victoires, K.O., 3★ et cycles. La vitesse globale reste à mesurer.
- Banc wide, 455 trios, 72 combats, trois fils. 28,612 s à froid et 2,048 s à la reprise, zéro nouvel essai à la reprise. Même bilan de 69 combats au seuil et 4 541 réussites sur 4 608. Cette comparaison mesure la reprise uniquement.

## Prochaines validations

- [ ] Reprendre les combats faibles sur les 15 mondes avec journal compatible et mesurer les changements sur tirages indépendants. Aucun gain global confirmé pour les substitutions. Comparer les bilans à périmètre et paramètres identiques.
- [ ] Sanctuaire avec inventaire réel, coût du transfert pour le donneur et allocation multi-mode. Tour avec collectifs optimisés. Vérifier niveaux, étoiles, bonus et modules des partenaires et adversaires dans le jeu.
- [ ] Étendre l’apprentissage à d’autres modes, vérifier les conseils en situation, tester Coach et AutoPilot de bout en bout. Le modèle du duel ne généralise pas à tous les adversaires.
- [ ] Conserver le suivi des autres rubriques ci-dessous, notamment fiches, progression, événements, analyses HTML, unification des historiques, maintenance et restauration stable. Vérifier la migration Windows dans Actions.

# État de KitsuV2 — 6.7.0

## Livraison et reprise

- [x] Conseiller du Sanctuaire dans le panneau principal. Import avec inventaire obligatoire. Choisir trois cartes et un objectif. La référence est leur équipement enregistré avec les liens de la sauvegarde. Le catalogue et les coûts viennent du moteur. Une fabrication consomme le coût CRAFT en éclats, puis chaque niveau ajoute ses propres coûts en éclats et fragments. Un solde manquant ne finance aucune dépense de cette ressource. Contrôles de place dans le sac, d’emplacement, de plafond et de doublons. Les transferts indiquent la carte source. Le plan est enregistré localement avec la version de l’analyse.
- [x] Comparaison des remplacements unitaires possibles. Préfiltre de 24 essais par variante, puis 128 pour la sélection, 256 pour les plans combinés et 256 nouveaux essais de vérification du premier plan. En Tour, respectivement 2, 16, 32 et 32 montées. Tirages appariés par étape. Le gain est exprimé en points de victoire en Arène et Raid, points de 3★ en Cauchemar Extrême et étages moyens en Tour. Critère prudent, au moins cinq tirages améliorés et écart moyen supérieur à 1,96 erreur standard des différences. Ce filtre ne garantit pas la rentabilité. Recherche limitée à trois changements, 96 combinaisons conservées, cinq plans simulés ensemble. Le gain combiné est mesuré sans additionner les gains individuels.
- [x] Arène avec saisie de trois ennemis et d’un module par adversaire, rareté et niveau. Le panel automatique reste disponible. Comparaison des collectifs actuels et d'une variante du moteur pour les trios présélectionnés hors raids. Les huit oppositions les plus difficiles au maximum déclenchent un départage des demi-finalistes, puis une comparaison avec le leader sur au moins 128 essais distincts. Ouvertures légales avec vérification des ressources et de la provocation, module automatique et poursuite en auto jusqu’au résultat. Le classement des actions est exploratoire et conditionnel au premier acteur et aux actions disponibles.
- [x] Campagne avec option de rejouer aussi les combats validés. Sous le seuil, présélection de deux alternatives en rapide et six ailleurs si disponibles. Le contrôle réévalue le leader et le remplacement sur les mêmes tirages indépendants. La mention d’avantage net exige des intervalles de Wilson à 95 % disjoints dans le bon sens. L’affichage du Coach ne modifie pas la sauvegarde.
- [x] Tour avec fréquence des premiers étages perdus. Raids avec bilan par carte du joueur sur les simulations de groupe. Le constructeur de raid du moteur validé ne lit pas les liens du trio. Aucun bonus collectif artificiel ajouté.
- [x] Tests locaux de l'application et du moteur de puissance, génération répétée, syntaxe des scripts, interface dans Chromium avec import synthétique et calcul dans le panneau intégré. Le tutoriel reste affiché à la première ouverture. Pendant les contrôles, le réseau externe du moteur a été bloqué. Les tests de montage utilisent une passerelle Windows simulée.
- [ ] En jeu, contrôler les bonus et le premier acteur PvP, les vraies étoiles et les éveils adverses, les modules secondaires, les partenaires de raid et le script après synchronisation. Les paramètres du duel restent un modèle local. Les ouvertures ne constituent pas une politique adaptative pour tous les tours.
- [ ] Étendre le conseiller aux autres difficultés, optimiser les trios et ressources de plusieurs modes ensemble, évaluer la perte sur la carte donneuse et les restrictions de déblocage, puis intégrer le coût temporel du farm. Enrichir les objectifs de Tour et les profils de raid.
- [ ] L'apprentissage par mode, la comparaison et la restauration des générations, la fusion des sauvegardes, le pilotage des spécialistes par AutoPilot et la restauration automatique du binaire restent ouverts. La checklist par rubrique à la fin de ce document s’applique toujours. Les résultats des simulations ne constituent pas un entraînement.

## Contrôles de la 6.7.0

Le moteur D8kWxcsn a été contrôlé localement sur la liste complète des 15 mondes permanents et des six difficultés. Un trio fixe avec équipement reconstitué a servi à la mesure initiale, puis les échecs ont fait l’objet d’un essai distinct de spécialistes sur un ensemble limité. Cette opération hors ligne ne valide ni le stock réel, ni l'optimum global, ni une comparaison directe avec les bilans HTML. Les données et résultats personnels sont exclus du dépôt.

Banc synthétique public sur 72 combats et 455 trios, trois fils, avec d’autres tâches concurrentes. Rapide donne 69 combats au seuil et 4 546 réussites sur 4 608 en 22,60 s, puis 3,22 s à la reprise. Tous les trios donne 69 combats au seuil et 4 541 réussites en 34,61 s, puis 3,41 s. Aucun nouvel essai auto à la reprise des deux profils. Le nouveau contrôle apparié ajoute du travail. Aucun gain de vitesse démontré. Sur un autre test synthétique de trois cartes, 323 variantes du Sanctuaire ont été comparées, avec et sans plan retenu selon l’objectif.


## Phase 2 · Campagne et planification

- [x] Tous les trios · auto, option distincte de Rapide. Course historique limitée à 768 candidats, puis passage de tous les trios admissibles sur deux combats au plus par difficulté disponible. Un tirage par combat commun, lots de 512, classement sur les 3★, le Cauchemar Extrême et les victoires. Jusqu’à 48 par classement avant dédoublonnage. Les essais suivants comparent des variantes de collectifs et d’équipement sur les candidats retenus, puis utilisent des tirages séparés pour valider. Les variantes et les combats de présélection ne sont pas exhaustifs.
- [x] Le journal reprend les lots complets. Les tâches automatiques de comparaison sont préparées par blocs de 192 au maximum. Les scores et les tableaux historiques restent en mémoire. Le pic mémoire total dépend aussi du moteur chargé par chaque fil.
- [x] Calculs accueille une file locale de 24 tâches au maximum. Elle mémorise les réglages lors de l’ajout et s’arrête si le profil change ou si la tâche échoue. La tâche commencée quitte la file et garde son propre journal si son moteur le permet. Après redémarrage, la file attend un lancement manuel. Suspendre la file laisse finir le calcul actif.
- [x] Vérifications locales sur 31 tests applicatifs et 61 tests de puissance. Deux préparations successives identiques. Panneau intégré sous Chromium, ajout et retrait d’une mesure de vitesse et contrôle du pourcentage. Le cycle complet des tâches a été testé en isolation avec un lanceur simulé.
- [ ] Valider un cycle de plusieurs tâches longues sous Windows et l’installation depuis la notification. Contrôler les relances après interruption en cours de tâche.
- [ ] Comparer sur plusieurs collections, vérifier séparément chaque difficulté et rejouer les deux anciens bilans au même périmètre. Mesurer le coût par étape et l’incertitude avant toute modification des réglages par défaut. La durée du balayage affichée ne couvre pas la finale.
- [ ] La checklist par rubrique en fin de document reste ouverte. Priorités suivantes, validation adaptative indépendante, budget du Sanctuaire, comparaison des modèles, migration des résultats et tests connectés du Coach et de l’AutoPilot. Ne pas déduire une amélioration des autres modes de cette livraison.

### Banc hors ligne D8kWxcsn

Même jeu synthétique de 455 trios, 72 combats, 3 fils et 64 validations par combat. Commande `node tools/bench.mjs CHEMIN_DES_ASSETS_VALIDES 12 quick` puis remplacer quick par wide. Les résultats par monde sont identiques à leur propre reprise, sans nouvel essai auto.

| Mode | Froid | Reprise | Pic à froid en Kio | Couverture au seuil 90 % | 3★ sur 4 608 |
|---|---:|---:|---:|---:|---:|
| Rapide | 17,90 s | 1,81 s | 1 331 540 | 69/72 | 4 546 |
| Tous les trios | 26,55 s | 2,13 s | 1 345 596 | 69/72 | 4 541 |

Avant la préparation par blocs, Rapide a donné 17,77 s, 1 394 352 Kio et 4 546 succès. Un passage par configuration, charge non contrôlée. Pas de gain démontré sur le premier calcul. Le jeu synthétique tient déjà en entier dans la sélection Rapide. Le balayage reste facultatif. Aucune sauvegarde de joueur dans le banc.


## Campagne et contrôles de la 6.5.0
- Rapide est le choix initial. Il retient jusqu’à 768 trios admissibles puis 48, 16 et 8. Approfondie en retient jusqu’à 6 144 puis 512, 128, 48 et 24. Ces plafonds réduisent le coût et peuvent éliminer une meilleure équipe. Nocturne et personnalisée gardent la course historique sans ce plafond. Aucun mode ne garantit le meilleur couple trio-équipement.
- La présélection favorise aussi les anciennes équipes gagnantes, les séries communes, la puissance et la diversité. Les classements locaux réintègrent des candidats performants dans le monde et par difficulté. Départage supplémentaire de trois finalistes au plus dans les quatre points du premier. Les essais finaux sont séparés.
- Les rapports indiquent les modules écartés et les collectifs effectivement retenus par le moteur. En stock ou à farmer, les améliorations sont comparées sur échantillon à tirages identiques, avec coûts hors achat. Les soldes absents restent inconnus. Les effets ne se cumulent pas.
- Un bilan par difficulté sépare succès, victoires et couverture. Le tableau des boss et les intervalles de Wilson à 95 % par combat aident à interpréter les cas incertains. Huit résumés locaux sont conservés au maximum par chaîne de rapports du même profil. Les écarts exigent la correspondance des paramètres enregistrés. La validation reste de taille fixe.
- Les tests locaux ont inclus la finale auto sur les 15 mondes et six difficultés du moteur D8kWxcsn, avec 64 tirages par combat. Cette vérification utilise une présélection distincte de la course Windows. Elle ne mesure pas un gain par rapport à une autre version. Aucun inventaire de joueur ni résultat personnel dans ce dépôt.
- Le coach classique reçoit le trio et une alternative sur les combats compatibles, avec leurs équipements simulés. Le résultat ne déclenche aucune action en jeu. Le test local vérifie le contrat de données. Le parcours connecté reste à vérifier.
- Tour avec objectif de palier, raids à deux ou trois et profils de partenaires simulés. Les hausses de PV affichent les variations nettes positives par tour hors réanimations, pas le total brut des soins. L’Arène compare des trios simulés avec et sans modules selon le plafond. Les matchs classés et les adversaires en direct restent à valider.
- La surveillance quotidienne doit relancer le banc sur les ressources dont les SHA-256 correspondent. Le premier passage planifié reste à contrôler.

## Mesures reproductibles
Avec les trois fichiers validés, exécuter `node tools/bench.mjs CHEMIN_DES_ASSETS_VALIDES 48`. Le jeu de test synthétique contient 455 trios, 288 combats et trois fils. Sur un passage à froid, 69,97 s en 6.4.2 et 51,74 s en 6.5.0, puis 5,15 s en reprise. Le nombre de simulations comptabilisées passe de 201 714 à 88 371. Les deux sélections atteignent 275 combats au seuil et 17 857 réussites sur 18 432 essais. La charge de la machine a varié. Ce gain ponctuel ne prédit pas le temps d’une collection complète. Le petit banc sur 72 combats donne 69 au seuil, 4 546 réussites sur 4 608 et aucun nouvel essai auto à la reprise.


## Correctif 6.4.2
Le tri des liens sur les fiches est testé avec plusieurs liens actifs. Cette version conservait les calculs de la 6.4.1.

## Correctif 6.4.1
- Le bonus du compte, si absent, provient du palier lu par le moteur. Les exports explicites restent prioritaires hors simulation d’un autre palier. Les identifiants de cartes éveillées sont également reconnus depuis les données brutes.
- La fiche consulte le kit de la variante, puis le passif du catalogue en repli.
- Chaque rapport de Campagne remplace le précédent par renommage après écriture complète. Le dernier rapport lisible reste disponible localement avec le suffixe .previous. La comparaison refuse les empreintes différentes. Les fichiers restent sur la machine du joueur.
- Le test de référence fixe explicitement le bonus à zéro pour reproduire le témoin technique initial. Il ne prédit pas les résultats d’un compte au palier 8.

## Reprise
La branche stable/6.3.0 préserve le point de départ. Le panneau historique et le coach restent crédités à Drien95. Les adaptations au moteur sont réalisées par app/src/prepare.cjs lors de la construction. Ne pas modifier sa sortie manuellement. Aucun export de joueur, résultat personnel, capture de compte, code de liaison ou moteur du jeu ne doit être commité.

## Contrôle de la campagne
Les six difficultés utilisent la table réelle des combats permanents, sans les étapes déjà à trois étoiles. La course historique applique son IA et ses éliminations. Un équipement initial déterministe respecte les emplacements et le plafond. La finale automatique compare les survivants, les spécialistes et des trios supplémentaires régulièrement espacés dans la liste autorisée. Elle explore plusieurs équipements et sélections de collectifs. Cette recherche est approchée. Les choix de modules initiaux ne couvrent pas toutes les permutations. La campagne classique ne participe pas aux éliminations historiques.

Le classement global utilise un échantillon de chaque monde et difficulté. Les présélections par monde et difficulté réservent une place aux boss et répartissent les autres combats sur la progression. Rapide, approfondie, nocturne et personnalisée emploient respectivement jusqu’à 4, 9, 16 et 12 combats par difficulté pour la première sélection locale, puis jusqu’au double pour l’affinage. La finale utilise 64, 128 ou 256 essais. Le profil personnalisé permet de choisir ce nombre. Le temps de pause se règle séparément.

Les essais finaux du trio par monde débutent à la graine 51000. Les alternatives des combats sous le seuil sont sélectionnées à partir de 61000 puis mesurées à partir de 71000. La sélection est progressive, le nombre d’essais de validation est fixe. Le classement principal maximise la moyenne des 3★. La couverture à 90 % et la moyenne des victoires sont séparées. La couverture décrit un échantillon et ne constitue pas une garantie. Les compteurs de K.O. et de dépassement peuvent se chevaucher. Un K.O. suivi d’une réanimation exclut les 3★ dans la finale auto. Le simulateur historique, lui, utilise les survivants à la fin.

## Test reproductible
Avec Node 22 ou supérieur, dans app, lancer `npm ci`, `node src/prepare.cjs`, `npm run lint`, `npm test`. Depuis la racine, lancer `node tools/bench.mjs CHEMIN_DES_ASSETS_VALIDES`. Le test vérifie les empreintes des trois fichiers, crée son propre jeu de données temporaire et supprime uniquement son répertoire de test. Il ne publie rien.

Sur un jeu artificiel de 15 cartes, 455 trios, 72 combats répartis sur six difficultés, trois fils, un module équipé et 64 essais finaux par combat, le calcul témoin donne les mesures suivantes.

| Variante | Combats au seuil | 3★ sur 4 608 essais | Durée indicative |
| --- | ---: | ---: | ---: |
| 6.3.0 | 68 | 4 478 | 23 s |
| 6.4.0 rapide | 69 | 4 546 | 27 s |
| 6.4.0 reprise | 69 | 4 546 | 2,3 s |

Environ 1,29 Gio au pic du processus de calcul à froid. La mesure de mémoire de la version précédente manque. Les temps dépendent de la machine. Un écart d’un seul combat ne prouve aucune amélioration générale. La recherche froide est plus coûteuse. Le journal réutilise ici 17 028 essais de sélection et de validation. Les anciens rapports ne contiennent pas toutes les graines, les versions et les états requis pour conclure à une régression. Comparer à liste de combats, équipement, statistiques, IA, graines et versions identiques. Les bilans personnels ne sont pas inclus.

## Checklist et suite
| Domaine | Disponible | Travail restant |
| --- | --- | --- |
| Accueil, navigation, synchronisation | Panneau historique, états de mise à jour, profils locaux | Unifier les deux copies des sauvegardes et les historiques |
| Campagne | Six modes, classement, carte, diagnostics détaillés, alternatives, cache | Validation séquentielle, chronométrage des alternatives, comparaison des variantes sur plusieurs collections et élargissement de la recherche conjointe |
| Collection | Fiche native, radar, compétences, équipements, trios et résultats par monde | Réunir les statistiques avec bonus du trio et les résultats de tous les calculateurs |
| Tour, palier, progression | Vues historiques, étages, médiane, record, seuils et collectifs | Économie après Transcendance et vérification des paliers élevés |
| Sanctuaire | Équipés, possédés, à farmer, sans module, coûts depuis +0 | Optimiser plusieurs dépenses sous budget commun et intégrer le prix d’achat |
| Raids | Catalogue moteur, profils simulés, stratégie, phases et groupes | Composition des partenaires en direct dans l’optimiseur, détail des soins et réanimations |
| Arène | Gardiens et trios échantillonnés, compétences auto, comparaison des finalistes | Bonus et modules réels observés en match, validation des règles classées, conseil multi-tours |
| Événements, guilde, albums, guides, règles, journal et réglages | Pages historiques conservées | Contrôle fonctionnel par rubrique et actualisation des règles du Sanctuaire |
| Calculs, modèle vivant et ADN | Entraînement et visualisations historiques | Extension de la file à tous les moteurs, historique des modules et restauration complète |
| Coach, sauvegardes et AutoPilot | Coach existant et import local | Valider le rendu du coach en jeu et la reprise AutoPilot |
| Maintenance | Surveillance quotidienne en lecture seule, empreintes et tests, publication Windows après contrôles | Différences sémantiques par type, validation des nouvelles empreintes, restauration automatique du binaire en cas d’échec |

Le contrôle quotidien échoue volontairement si une ressource n’est plus reconnue. Consulter le résumé en français dans Actions. Une nouvelle empreinte requiert une revue. Aucun code distant inconnu n’est promu. La branche de secours et la release précédente restent disponibles. La réinstallation d’une version antérieure est manuelle.
