## 6.13.29

- Journal : la comparaison locale examine toutes les cartes par identifiant, les stats, capacités, passifs et collectifs exposés par les deux moteurs. Les données non comparables sont signalées ; elles ne sont pas présentées comme des modifications.

## 6.13.28

- Journal : résumé séparé de l’annonce Kitsu du 18 décembre, 27 cartes recherchables et collectifs ; une comparaison moteur échouée sera réessayée au prochain démarrage sans bloquer l’interface.

## 6.13.27

- Démarrage : l’interface de secours s’affiche sans attendre le réseau ; les téléchargements moteur sont bornés et le cache précédent est conservé si un patch est incompatible.

# 6.13.23

- Ma collection : import local des aperçus JSON, avec validation et confirmation, séparé de la sauvegarde, des modules et des simulations.

## 6.13.26

- Ma collection : les cartes du dernier aperçu du jeu rejoignent la grille principale, sans doublons ni modification de la sauvegarde ou des simulations.

## 6.13.25

- Ma collection : retire les deux commandes de l’aperçu manuel JSON. La synchronisation visible et les sauvegardes restent inchangées.

## 6.13.24

- Aperçu automatique des cartes visibles sous Ma collection, avec appairage local révocable. Aucun changement de sauvegarde ou de calcul.

## 6.13.22

- Priorité d’invocation : jusqu’à 10 cibles manquantes par famille (PvP/PvE), sans proposer de doublon. Le détail indique les partenaires mesurés et la couverture de l’Arène.
- Arène : présélection dédiée de trios légaux et adversaires simulés à deux niveaux d’étoiles ; anciennes mesures à recalculer.

## 6.13.21

- Progresser : recalcul personnel des cartes à garder au prochain palier, suivi du calcul et réutilisation des rapports compatibles.
- Ma collection : export JSON local des MR, LR-X, LR possédées et du stock de modules avec équipements, distinct de la sauvegarde intégrale.

## 6.13.20

- Progresser : sélection de cibles PvE/PvP par gain simulé dans leur meilleur mode, au lieu de toutes les cartes des bannières. Distingue la carte manquante, le doublon et l’éveil projeté ; indique le mode et les unités.
- Les cibles supplémentaires du catalogue proviennent uniquement d’un rapport complet compatible. Le comparatif rapide ne lance pas cette analyse.
- Cartes à garder à la Transcendance : liste à nouveau visible sur Progresser, distincte du guide d’éveil. Aucune action sur la sauvegarde.

## 6.13.19

- Bannières : vedettes et pools propres à chaque bannière ; les formes éveillées ne sont plus proposées au tirage. Relancer le comparatif après la mise à jour.
- Sauvegarde : une seule fiche par MR, avec son état éveillé si possédé. Les éditions distinctes, LR et LR-X restent séparées.

## 6.13.18 — Progresser recentré sur les bannières

- Retrait des sections Objectif stratégique, Centre stratégique, Priorité XP et Conseils complémentaires de Progresser. Le comparatif des bannières, sa progression et son analyse avancée restent accessibles.
- La liste des cartes à garder reste disponible dans le guide de Transcendance. Aucun calcul enregistré ni élément de collection supprimé.

## 6.13.17 — Progression du comparatif des bannières

- Progresser → Priorité d’invocation affiche l’étape, le temps écoulé et une barre avec les cartes traitées sur le total des bannières ouvertes.
- Le temps restant est estimé après au moins trois nouvelles mesures, pas à partir du pourcentage d’une animation. La durée du dernier comparatif est conservée.
- Aucun changement aux simulations, aux résultats ou à la sauvegarde.

## 6.13.16 — Bannières rapides et cartes à garder

- Le bouton « Comparer les bannières ouvertes » analyse les LR et MR actuellement disponibles, avec un budget réduit. Le catalogue complet, les tickets LR et l’audit des modules restent séparés dans Analyse avancée.
- Les cartes à garder donnent une liste provisoire immédiatement depuis la collection si aucun calcul Campagne personnel compatible n’existe. Le bonus UR/SSR et les cartes gardées d’office sont séparés ; les détails s’ouvrent à la demande.
- Aucun changement au jeu, au Coach de combat ou à la sauvegarde. Un aperçu ne valide ni une dépense de gemmes ni une Transcendance.

## 6.13.15 — Résultats KitsuV2 dans le panneau en jeu

- Équipe : cartes nommées, choix du monde, trio Global de référence et modules vraiment simulés.
- Plan et Roadmap : couverture à 90 %, priorités et combats de Cauchemar extrême à retravailler, issus d’un rapport Global du moteur actif.
- Santé : raccourci vers la sauvegarde et l’export JSON de la dernière copie enregistrée sur le PC. Pas de nouvelle synchro depuis le jeu.
- Le panneau n’affiche plus l’onglet Combat inactif. Aucun changement au moteur de conseil en direct.

## 6.13.14 — Panneau KitsuV2 pour Tampermonkey

- Le bouton « Installer ou mettre à jour » distribue le panneau à sept onglets. Pas de script à copier : Tampermonkey conserve le canal de mise à jour existant.
- Le panneau en jeu affiche le Plan, la Roadmap, les tirages et la santé du relais local. Les conseils en combat direct restent indisponibles si le Coach historique ne démarre pas.

## 6.13.13 — Coach local dans KitsuV2

- Ouvre le dock depuis Tableau de bord → Coach ou Alt+K dans l’application Windows. Vue Équipe, Plan, Roadmap, Tirage et Santé alimentée par les résultats locaux existants.
- Aucun nouveau calcul ni changement dans le site du jeu. Le conseil de combat en direct et les prévisions non mesurées ne sont pas simulés par l’interface.

## 6.13.12 — Base du dock KitsuAI

- Prépare les données locales des onglets Équipe, Plan, Roadmap, Tirage et Santé à partir des résultats KitsuV2.
- Aucun nouveau panneau visible ni conseil en direct dans le jeu. Le raccordement côté KITSU reste nécessaire.

## 6.13.11 — Panneau KitsuV2 en haut à gauche

- Dans le jeu, un panneau réductible remplace le badge. Il affiche l’état du PC et ouvre Tableau de bord, Campagne ou Synchronisation dans le panneau local.
- Les conseils en combat restent distincts : ce panneau de secours ne les réactive pas.

## 6.13.10 — Détection du script Tampermonkey

- KitsuV2 détecte la version du script dès que son relais répond, même si les conseils en jeu n’ont pas démarré.
- Un badge visible propose le panneau local en cas de blocage. La page Script ne demande plus de réinstaller une version déjà détectée.
- Aucun changement des protections du site, du moteur de calcul ni des données locales.

## 6.13.9 — Démarrage du tableau de bord

- Affiche un écran de chargement jusqu’à ce que le véritable tableau de bord soit prêt. Le panneau de secours ne clignote plus pendant un démarrage normal.
- Si le moteur ne démarre pas, le panneau de secours reste disponible avec un message. La collection et les résultats enregistrés ne changent pas.

## 6.13.8 — Suivi de la Campagne Global

- Compte les trios à balayer selon le profil choisi et affiche la durée réelle à la fin du calcul.
- Un changement de collection personnelle ne masque plus un rapport Global existant.
- Le titre du PNG indique s’il s’agit du Global ou de la collection. Les simulations et les résultats enregistrés ne changent pas.

## 6.13.7 — Campagne Global et diagnostic du Coach

- Campagne Global : le lanceur transmet un réglage accepté par le moteur. Les niveaux de référence restent 99 et 100 pour les LR-X.
- Coach Tampermonkey : l’ancien Guide n’est plus proposé dans la documentation. Si le Coach ne démarre pas, le diagnostic distingue un relais joignable de conseils indisponibles dans le jeu.
- Tableau de bord inchangé ; le suivi indique où consulter le journal si le calcul échoue.

## 6.13.6 — Téléchargement automatique sur Windows

- L’application lit le manifeste directement sur le canal stable GitHub au lieu de passer par le fil des publications.
- Téléchargement automatique et contrôle d’intégrité conservés. Aucun changement de l’interface.

## 6.13.5 — Campagne Global et mises à jour

- Campagne Global : le calcul rejoint la file si le moteur est occupé, sans perdre les paramètres globaux.
- Application Windows : recherche des mises à jour au démarrage, au retour au premier plan et toutes les 15 minutes. Téléchargement automatique et installation à la fermeture de l’application.
- Tableau de bord inchangé. Installateur Windows non signé lorsque le certificat n’est pas configuré.

## 6.13.4 — Retour du tableau de bord

- Retour à la présentation du tableau de bord de la 6.12.10. Le chargement de Kitsu Brain est isolé du démarrage.
- Vérification du démarrage du panneau intégré dans Electron avant distribution.
- Installateur Windows non signé.

## 6.13.3 — Récupération du moteur et connexion du Coach

- Les vérifications répétées conservent une version de secours du moteur. Si le cache actif est illisible, chaque copie de secours est vérifiée avant utilisation.
- La mise à jour du moteur ne dépend plus de la présence d’une première sauvegarde. Un redémarrage raté déclenche une tentative de restauration du Coach précédent.
- Le serveur local et le bouton d’installation du Coach utilisent les liens stables.
- Installateur Windows 6.13.3 non signé. Windows peut indiquer « Éditeur inconnu ».

## 6.13.2 — Campagne et mémoire de Kitsu Brain

- En Campagne personnelle, le moteur indexe les trios légaux par paire de cartes pour limiter les allocations mémoire.
- Le rapport global conserve la couverture de la présélection, les liens et les franchises. L’équipe personnelle ne reçoit plus de priorité dans la recherche globale.
- Kitsu Brain distingue les observations du patch actif des captures incomplètes, doublons, conflits et autres patchs.
- Le Coach Tampermonkey suit désormais le canal stable. Si la version 6.13.1 reste affichée, installez une fois le nouveau Coach depuis l’application et confirmez dans Tampermonkey.
- Installateur Windows 6.13.2 non signé. Windows peut indiquer « Éditeur inconnu ».

## 6.13.1 — Kitsu Brain

- Accès à Kitsu Brain depuis le tableau de bord et le menu. Mémoire locale et journal des combats observés par le Coach.
- Recherche Campagne globale et personnelle, suivi de la couverture et conservation des correctifs Cauchemar.
- Actualisation automatique du moteur avec conservation du dernier moteur validé.
- Arène avec décompte des simulations et export du diagnostic. Les projections restent à comparer aux combats réels.
- Sanctuaire avec identification des entrées inconnues et correction de leur affichage.
- Installateur Windows 6.13.1 non signé. Windows peut indiquer « Éditeur inconnu ».

## 6.12.10 — Campagne et Cauchemar

- Correction des éveils et du calcul de puissance pour les trios personnels et globaux.
- Filtrage des candidats aux raretés MR, LR-X et LR.
- Reprise des simulations après une interruption et meilleure gestion des erreurs de calcul.
- Inclusion du module de sélection des trios dans l’installation Windows.

## 6.12.9 — Suivi indépendant des calculs Campagne

- **Suivi personnel déplacé sous son bouton** : statistiques, frise et progression regroupés dans un seul bloc.
- **Suivi global ajouté sous son bouton** : cartes MR/LR-X/LR, trios candidats légaux, journal global repris, validations personnelles exclues, premier balayage, estimation et heure de fin.
- **Progression globale en direct** : état du moteur, barre et étape lue dans le journal du calcul global, sans afficher sa progression dans le panneau personnel.
- **Prévision globale exacte** : le nombre de cartes et de trios candidats utilise le même générateur et les mêmes règles de puissance que le moteur global.
- **Traçabilité du périmètre** : l'état du calcul indique explicitement s'il utilise la collection personnelle ou le catalogue global.
- Direction artistique, palette et composants visuels conservés.

---
## 6.12.8 — Campagne globale fiabilisée et résultats réorganisés

- **Lancement global corrigé :** il ne dépend plus des raretés cochées dans la collection personnelle et transmet explicitement le profil global au moteur.
- **Paramètres globaux indépendants :** difficulté, recherche, essais, tactiques et budget de spécialistes sont transmis au calcul global.
- **Résultats mieux rangés :** la carte des mondes devient le sélecteur unique ; la liste de mondes redondante est retirée.
- **Lecture simplifiée :** diagnostics, podium/Top 10 et audit sont repliés par défaut ; la composition du monde sélectionné reste visible.
- **Base commune :** déplacée sous les deux analyses, dans une section repliable.
- Charte graphique conservée. Tests de non-régression ajoutés sur le lancement global et l'organisation des résultats.

---

## 6.12.7 — Campagne et Arène personnelles + globales

- Campagne : deux panneaux indépendants, Ma collection puis Global, sur la même page.
- Arène : analyse personnelle et classement mondial visibles ensemble, dans cet ordre.
- Les analyses Campagne, Arène et sélecteurs compétitifs sont limitées à MR, LR-X et LR.
- Le catalogue global utilise une référence indépendante : niveaux 99/100, zéro étoile, éveil de compte 0 et plafond de référence 64.
- L’interface et le thème visuel existants sont conservés.

---

## 6.12.6 — Restauration intégrale de l’expérience 6.12.4

- Retour à l’intégralité du code, des écrans, des moteurs et de la navigation de la version 6.12.4.
- Aucun élément de la refonte 6.12.5 n’est conservé dans l’application.
- Version technique 6.12.6 uniquement pour permettre la mise à jour depuis l’installation 6.12.5.

---

## 6.12.4 — Bannières rapides et Arène sans équipes imposées

- **Bannières :** recherche bornée par défaut (320 trios de référence, 64 par carte) ; toutes les cartes MR / LR-X / LR restent dans le parcours du catalogue. L'exhaustif reste disponible explicitement.
- **Qualité des échantillons :** les compositions réellement issues des rapports natifs Campagne et des classements globaux PVE/PVP servent de points de départ, sans devenir des équipes imposées.
- **Progression :** affichage du démarrage, du nombre de cartes évaluées et de l'avancement du catalogue.
- **Fraîcheur :** les anciennes mesures sont invalidées après le changement de méthode ; les simulations exactes déjà présentes dans le journal restent réutilisables.
- **Arène mondiale :** suppression de toutes les compositions de personnages codées en dur. Les cartes d'ancrage sont choisies dynamiquement selon les franchises et les statistiques du patch.
- **Validation :** CI Windows, lint, tests, build et installateur vérifiés avant publication.

---

## 6.12.3 — Arène mondiale : vraies compositions PvP

- **Compositions repères :** les équipes fournies sont reconnues et injectées comme candidats prioritaires, puis évaluées par le simulateur. Les pools multi-cartes génèrent toutes les compositions légales distinctes ; les équipes Kanki MR + Kanki LR-X + Ousen et Reinhard ×2 + Subaru sont explicitement prises en compte.
- **Synergies :** le graphe des liens utilise les identifiants de base pour relier correctement toutes les variantes MR, LR-X et LR. Plusieurs plans de liens actifs sont comparés avec le moteur natif.
- **Modules :** les variantes légales sont évaluées en combat avec les emplacements, les conflits et le plafond de puissance du moteur. Les fiches affichent désormais les descriptions et passifs des modules effectivement retenus.
- **Validation :** les compositions repères et les adversaires réellement observés sur le patch courant sont distingués des adversaires synthétiques ; le panel d'audit reste séparé.
- **Tests :** CI Windows réussie, 180 tests sur 180, lint, compilation et tests de puissance. Les résultats restent des simulations locales, pas un classement réel des joueurs.

---

## 6.12.2 — Journal permanent des patchs du jeu

- Nouvelle entrée **Patchs du jeu** dans le menu, séparée des notes de version de l’application.
- Historique consultable avec recherche, filtres, compteur de patchs non lus et lecture individuelle.
- Nouvelles cartes regroupées par franchise, avec raretés et liste complète ; modifications, retraits, mondes, événements et bannières détaillés.
- Archive locale sans plafond de 30 entrées. Le tableau de bord ne transporte plus que le dernier patch ; l’historique complet est chargé à la demande.
- Le bouton « Vu » marque uniquement le patch concerné ; option pour marquer tout l’historique comme lu.

---
## 6.12.1 — Catalogue mondial corrigé et Arène équipée

- **Arène mondiale :** périmètre strict MR, LR-X et LR sur l'ensemble du catalogue du jeu. UR, UR-X, SSR, SSR-X et raretés inférieures sont exclus, y compris dans le sélecteur d'adversaires.
- **Modules de l'Arène mondiale :** modules théoriques actifs évalués avec les rangs disponibles, emplacements réellement débloqués, plafond de puissance, conflits et règles du moteur. Les modules affichés dans les fiches et exports sont ceux utilisés dans les simulations finales.
- **Campagne, Tour et Raids :** catalogue global du jeu séparé de la collection personnelle ; règles de légalité et couverture de recherche affichées.
- **Sauvegarde / Transcendance :** sélection des cartes à conserver fondée sur l'éligibilité LR → LR-X, les étoiles (priorité aux 7★), les progrès et les usages observés, plutôt qu'un choix arbitraire.
- **PC uniquement :** retrait des pages et fichiers de présentation mobile expérimentaux.
- **Validation :** tests de régression ajoutés sur les raretés, les adversaires et les emplacements de modules. Les résultats PvP restent des simulations locales ; la conformité de toutes les mécaniques doit encore être confirmée sur des combats réels.

## 6.12.0 — Intelligence évolutive et optimisation des ressources

- Arène : Top 20 conservé, présélection plus approfondie et diversifiée, audit indépendant sur des adversaires distincts.
- Recherche de trios légaux uniques et réévaluation des compositions historiques. Simulation des deux côtés contre le même adversaire ; arrêt propre des duels non résolus.
- Tier list : intervalles tenant compte des résultats non résolus ; apprentissage soumis à une validation sur plusieurs compositions adverses inédites.
- Sanctuaire PvP : simulations combinées de deux améliorations de modules réellement possédés, coûts natifs et budget disponible ; pas d'addition fictive des gains.
- Cache de duels par blocs réutilisables de 16 tirages, SQLite sur disque lorsque disponible, journal de secours ; archives historiques conservées, métadonnées seules en mémoire côté serveur.
- Invalidation des rapports personnels lorsque les équipes protégées changent. Statistiques par adversaire confirmé et métriques de cache/audit.
- Les fonctionnalités PVE, le Coach, les recommandations d'invocation, la collection et la Transcendance sont conservées.

Les gains CPU/RAM du moteur complet et les mécaniques PvP restent à valider en jeu sur une vraie collection. Voir [le chantier technique](docs/CHANTIER-6.12.md).

## 6.11.0 — Arène mondiale et intelligence stratégique

### Arène PvP
- Classement mondial indépendant de la sauvegarde : toutes les raretés jouables du catalogue, trios légaux, Top 20, fiches, matrice des affrontements et historique par patch.
- Analyse personnelle conservée, avec le même moteur natif. Recherche approchée, couverture mesurée, adversaires de validation distincts et alternance des côtés.
- Tier list S/A/B/C par remplacements appariés, cartes prometteuses hors classement, classements de victoires rapides et de survie.
- Coach en lecture seule : cibles orange, actions légales, conseils invalidés lorsque l'état change, échantillonnage complémentaire et incertitude affichée.
- Historique dédupliqué des matchs et actions observées ; résultats reconstitués distingués des résultats serveur explicites. Calibration conditionnelle sur des échantillons indépendants, avec générations persistantes.
- Sanctuaire PvP : variantes conjointes légales, protection du stock des équipes connues, coûts natifs et simulations isolées des améliorations.
- Export PNG Top 10/20, portraits disponibles, formats portrait/paysage et copie dans le presse-papiers.

### Progression, invocations et performances
- Conseils de bannières élargis aux objectifs Campagne, Tour, Raids et PvP ; évaluation des doublons, éveils, synergies et investissements selon les données disponibles.
- Diagnostics stratégiques, objectifs personnalisés, indicateurs de farm et de modules, prévisions conditionnelles de Transcendance.
- Journal de calcul mondial isolé par empreinte compatible, réutilisation des simulations, indexation des modules et mesures CPU/RAM.
- Préparation d'un panneau mobile expérimental ; la compatibilité Safari réelle n'est pas encore confirmée.

### Fiabilité et limites
- Les deux branches de développement ont passé les tests, le lint et la compilation Windows avant ce changement de version.
- Le build final de cette version doit repasser la CI. Aucun classement réel, gain de performances ou taux de victoire en jeu n'est certifié par les tests synthétiques.
- L'apprentissage tactique causal, les sources de farm non vérifiées et la validation complète des règles PvP sur de vrais matchs restent à approfondir.
- Les sauvegardes historiques, l'ADN, le Coach et les autres modes sont conservés. Les anciens résultats incompatibles doivent être recalculés.

## 6.10.8

- Refonte de Progresser : recommandations natives, retrait des classements historiques et protection contre les données périmées.
- Campagne, Tour, Raids et Arène : choix entre collection personnelle et catalogue global MR, LR-X et LR, résultats séparés.
- Sauvegarde : sélection des cinq LR éligibles au passage LR-X et d'une UR/SSR bonus.
- Correction du filtrage des équipes équipées et ajout du cas Raid aux tests de Transcendance.

## 6.10.7

- Sanctuaire : retrait du conseiller automatique et des simulations/recommandations d’équipes.
- Modules : inventaire possédé regroupé par module, rareté et niveau, avec affichage du coût de la prochaine amélioration et des ressources disponibles.
- Conservation du catalogue complet, des coûts cumulés et de la synchronisation réelle du stock.

## 6.10.6

- Synchronisation Coach : correction de l'import manuel. L'application démarre le moteur local, attend la première sauvegarde du Coach et valide la collection avant de l'importer.
- Synchronisation : affichage d'un état de lecture, d'import et de réussite avec le nombre de cartes récupérées ; les erreurs de lecture ou du moteur sont maintenant explicites.

## 6.10.5
- Synchronisation Coach : le serveur conserve les versions actives vues sur les 150 dernières secondes et privilégie la plus récente. Une ancienne copie ouverte ne peut plus écraser la détection du Coach à jour.
- Ajout de tests de régression pour les installations multiples, l'expiration des signaux et les versions invalides.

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

- Campagne : retrait des archives de l'interface, progression réelle séparée des prédictions, carte des mondes et tableau à trois difficultés issus de la validation commune.
- Mise à jour : lien direct vers l'installateur connu ou page des versions GitHub, statut natif cohérent, bouton du Coach réparé.
- Version du Coach alignée avec l'application. Aucun effacement de sauvegarde ou de journal ; la signature de calcul Campagne 6.9.7 reste inchangée.
- La fusion complète des modes et l'apprentissage multi-mode restent à terminer.

## 6.9.7

- Campagne : podium, Top 10 et graphiques issus d’une validation commune avec modules et collectifs ; plan par étape et export PNG des équipes équipées.
- Comparaison sur des tirages identiques entre Auto et le conseiller historique, sans confondre les conseils manuels avec le taux de réussite du mode Auto.
- Conservation du journal auto compatible et des archives. Le classement global est mesuré sur un échantillon commun explicitement indiqué.

## 6.9.6

- Campagne : carte des mondes basée sur les résultats auto et sélection du trio principal avant les diagnostics et spécialistes.
- Optimisations Tour, Raids et Arène : tâches du serveur local, arrêt natif, journal de reprise des évaluations compatibles. Analyse rapide historique de l’Arène disponible par défaut ; ses équipes servent de références à la recherche approfondie.

- Campagne : résultats refondus par monde. Compositions réellement distinctes (identité canonique des cartes), classement selon la validation finale, spécialistes confirmés par monde/difficulté et numéros d’étape exacts.
- Assistant de combat : filtres par difficulté, boss et seuil 3★, affichage de la meilleure équipe alternative et de ses modules par emplacement. Classements globaux et présélections internes retirés de la vue principale, données conservées.
- Modules : tests de non-régression sur les deux emplacements, les exemplaires physiques uniques et les conflits décidés par le validateur natif propre au mode.
- Les coûts et arbitrages d’amélioration restent centralisés dans le Sanctuaire.

- Sanctuaire : remplacement du formulaire manuel par un conseiller automatique connecté à l’inventaire réel et aux équipes déjà calculées dans Campagne, Tour, Raids et Arène.
- Recommandations globales : équipement, amélioration ou farm avec coûts et ressources manquantes exacts. Les transferts inconnus et les changements qui dégradent significativement une autre équipe suivie sont exclus.
- Catalogue complet replié dans une section de référence ; il n’est plus présenté comme une liste de farm.
- Conservation de l’historique des calculs compatibles entre versions du conseiller. Les résultats anciens ne sont pas réutilisés comme résultats du nouvel algorithme.

## 6.9.5

- Campagne : recherche des emplacements de modules supplémentaires, optimisation du stock par défaut, jusqu’à trois compositions distinctes validées sur les mêmes combats et tirages, affichage de chaque module et de son emplacement. Les anciennes analyses sont distinguées des résultats auto.
- Tour, Raids, Arène et Sanctuaire : recherche et contrôle des emplacements, des exemplaires physiques et des conflits via le moteur natif. Un module légal n’est plus systématiquement écarté à cause d’un autre module incompatible.
- Nouveaux tests de régression. Les éventuelles exceptions de cumul spécifiques aux modes restent à confirmer en jeu ; aucun contournement des règles natives. Les résultats existants ne sont pas recalculés automatiquement et les nouvelles validations prennent davantage de temps.

## 6.9.4

- Tour, Raids et Arène : un seul formulaire de lancement par mode, avec les paramètres adaptés à la méthode sélectionnée. Suppression des encarts d’optimisation et de modules en double.
- Conservation des options, du journal et des résultats des deux méthodes. Les moteurs et leurs historiques restent distincts : leur fusion technique complète reste à réaliser.

## 6.9.3

- Tableau de bord : suppression des quatre encarts redondants de trios sous les tuiles principales. Les détails et calculs de chaque mode restent disponibles.

## 6.9.2

- Le Coach KitsuV2 devient le seul script maintenu ; l'ancien Guide séparé est retiré.
- Relais local revu, détection indépendante du chargement du moteur et diagnostic des erreurs.
- Synchronisation automatique toutes les 30 secondes et bouton de synchronisation directe ; l'export JSON reste un secours.
- Protection des sauvegardes : refus des collections vides, invalides ou obsolètes et copie locale précédente avant remplacement.
- La communication réelle avec Tampermonkey sur le PC reste à confirmer ; les tests de compilation ne remplacent pas cette vérification.

## 6.9.1

- Synchronisation : installation du Coach depuis un seul bouton, sans code de liaison affiché. Désactiver l'ancien script Guide séparé dans Tampermonkey.
- Démarrage partagé du serveur local, détection du Coach et lecture automatique de sa sauvegarde locale hors calcul actif.
- Identité visuelle du Coach adaptée à KitsuV2 ; clés historiques conservées pour les données existantes.
- La connexion réelle au navigateur et la migration des sauvegardes restent à vérifier sur le PC du joueur.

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

## 6.5.0

- Campagne plus rapide par présélection et élimination progressive. Rapide et Approfondie explorent un sous-ensemble des trios. Les autres profils gardent la course historique.
- Bilan des six difficultés, boss, intervalles de confiance par combat, historique local et progression de la finale automatique.
- Sanctuaire avec modules écartés, coût et gain estimé des améliorations. Le coach classique reçoit les alternatives par combat.
- Tour avec objectif, raids à deux ou trois et scénarios d’Arène avec modules adverses simulés. Résultats indicatifs hors classement.
- Les anciens résultats restent consultables selon leur compatibilité. Relancer la Campagne pour les nouvelles analyses.

## 6.4.2

- Fiches de cartes. La présence de plusieurs liens dans un trio ne bloque plus les statistiques, les compétences et la liste des liens.

## 6.4.1

- Campagne et Tour. Le moteur récupère le bonus de Renaissance absent des exports bruts et identifie aussi les cartes éveillées via les données du jeu.
- Campagne. Écriture protégée du rapport et conservation de la version précédente. Les écarts ne sont affichés que si les conditions correspondent.
- Fiche. Lecture des compétences de la variante et du passif de référence lorsque le kit individuel manque.

## 6.4.0

- Campagne. Les présélections couvrent les boss et la progression. Les trios reçoivent un équipement initial dans les modes possédés et à farmer. La recherche compare ensuite plusieurs équipes, modules et collectifs.
- Quatre profils de recherche et validation automatique indépendante du trio par monde. La recherche reste approchée.
- Résultats. Victoires, 3★, K.O., cycles, seuils, classement global sur échantillon, spécialistes, alternatives par combat, coûts depuis +0 et diagnostic du cache.
- Les portraits du panneau ouvrent la fiche détaillée avec compétences et modules disponibles.
- Tour, Raids et Arène. Distribution des étages, partenaires simulés variés, statistiques de raid et contres parmi les finalistes face à un échantillon adverse.
- Synchronisation. Progression du téléchargement, nouveautés, installation immédiate et redémarrage, ou installation à la fermeture.
- Surveillance quotidienne du moteur public et rapport de compatibilité dans GitHub Actions. Les empreintes inconnues restent bloquées.
- Les calculs de campagne antérieurs ne contiennent pas le détail de la nouvelle finale. Relancer le calcul pour obtenir les nouveaux indicateurs. Les résultats des simulateurs sont des estimations locales.

## 6.3.0

- Campagne et modules réunis dans Lancer le calcul. Finale automatique par monde avec reprise des simulations.
- Progression réelle sur les six difficultés. Cadres vides avant calcul et retrait des résultats incompatibles avec la sauvegarde.

## 6.2.0

- Optimisation des modules intégrée à Campagne, Tour, Raids et Arène. Le Sanctuaire, la collection et la synchronisation gardent la navigation du panneau.
- Renard rouge et noir, icônes Windows et palette du panneau actualisés.
- Les calculs historiques Campagne, Tour et Raids proposent les modules équipés, la recommandation du podium local ou aucun module. Les optimisations et les analyses multicœurs restent deux étapes. Les calculs généraux proposent les modules équipés ou aucun.
- Mise à jour du coach Tampermonkey nécessaire pour synchroniser les équipements. Le coach enregistre les objets et leur affectation. Un changement d’équipement distingue les journaux de simulation.
- Les Raids du guide utilisent la stratégie du panneau avec deux partenaires fixes. Les modules portent sur ton équipe. En Arène, l’optimiseur conserve trois profils de référence.
- Windows x64, installateur non signé. Travail de Drien95 adapté pour KitsuV2.

## 6.1.0

- Accueil historique de KitsuAI dans la fenêtre KitsuV2. Le menu Calculs ouvre les analyses multicœurs. Trios et modules donne accès au guide, au Sanctuaire et aux recherches par monde.
- Quatre trios illustrés sous les résultats en jeu. Les exemples sont identifiés et cèdent la place aux calculs du guide. Clique sur un module pour voir son niveau et sa rareté.
- Synchronisation permet de reprendre la collection du coach. Le premier import du guide initialise une sauvegarde absente. Les historiques de résultats restent séparés.
- Les modules ne sont pas simulés en Raid. Les trois profils de l’Arène du guide ne couvrent pas toutes les équipes. L’installateur Windows x64 est non signé.
- Panneau et coach issus du travail de Drien95, adaptés à KitsuV2. Les extensions privées absentes du dépôt ne sont pas incluses.

## 6.0.1

- Calculs avancés ouvre le panneau historique dans une deuxième fenêtre. Il possède son propre serveur sur le port 47124 et accepte une première copie de la collection chargée.
- Installe le guide kitsu_v2.user.js pour la synchronisation du tableau de bord. Pour les conseils en jeu, installe aussi coach-classique.user.js et ouvre Calculs avancés. Le fichier kitsu_ai.user.js est un alias du coach pour les anciennes installations. Ne l’installe pas en double.
- Portraits et modules intégrés pour les quatre exemples de lancement. Les résultats personnels les remplacent après le calcul. Les Raids du guide restent sans module.
- Le panneau historique et son coach reprennent les travaux de Drien95 déjà présents dans l’historique de ce dépôt, avec les adaptations de KitsuV2. Le contenu des extensions privées n’est pas inclus.


### Coach intégré à l’application
- Le bouton Coach de la barre latérale ouvre désormais le tableau de bord local dans la fenêtre KitsuV2.
- La page Synchronisation propose un accès direct au Coach, distinct de l’installation du script Tampermonkey.
- Clarification du libellé de suppression des données locales.
