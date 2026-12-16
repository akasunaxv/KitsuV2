# État de KitsuV2 — 6.6.0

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
