# 6.12.0 — chantier de fiabilité et intelligence stratégique

Branche de travail basée sur le commit main 89651a836ab8d14c40de93553139f88263cbec81 (6.11.0). Le numéro de version distribuée reste 6.11.0 pendant le développement ; aucune publication de 6.12.0.

## Premier lot

- Recherche mondiale : budget calculé sur des trios légaux uniques, couverture réelle par carte, repli borné sur les partenaires les moins coûteux pour une carte non couverte.
- Présélection PvP : deux côtés contre le même adversaire ; les duels explicites équilibrent quatre combinaisons côté/ordre. L'échantillonnage reste borné, non exhaustif.
- Les compositions historiques compatibles sont réintroduites explicitement parmi les candidats et évaluées selon les mêmes règles. Elles ne sont pas déclarées gagnantes sans simulation.
- Les trios mal formés, identifiants dupliqués et états de duel sans acteur sont rejetés/arrêtés proprement ; un combat non résolu n'est pas présenté comme une victoire.
- Les métadonnées adverses ne sont plus recréées à chaque tirage.
- Le contexte des équipes personnelle/Campagne/Tour/Raid est ajouté à la clé du rapport PvP personnel. Une modification de ces équipes invalide le rapport personnel concerné, sans modifier l'identité de base de la collection ni effacer les anciens fichiers d'ADN.
- Sanctuaire PvP : améliorations isolées sur exemplaires physiques synchronisés uniquement ; simulation de deux améliorations distinctes conjointement, avec contrôle du plafond et des coûts natifs en éclats/fragments. Le gain combiné est mesuré sur le même panel et les mêmes graines que le leader, pas calculé en additionnant les gains. Le budget inconnu reste inconnu. Les scénarios peuvent être insuffisamment financés et sont alors signalés ; aucune dépense exécutée.
- Apprentissage : promotion d'une calibration seulement après amélioration sur validation indépendante et au moins 10 matchs contre au moins 3 compositions adverses inédites. Statistiques par trio adverse issu de résultats serveur explicites, comparaison prédiction/résultat sur le sous-ensemble des actions vérifiées. Les générations précédentes restent conservées.

## Contrôles

Six nouveaux tests Node ajoutés ; cinq exécutés dans le harnais JS synthétique (le test SHA-256 de contexte dépend de Node et reste à exécuter en CI). Les cinq tests ciblés existants du module insights/apprentissage passent également, dont refus de promotion sur un adversaire inédit mais répété. Syntaxe des sources et adaptation du Coach vérifiées. CI Windows complète requise. Aucun benchmark réel ni match en jeu exécuté.

## Reste à faire

- Vérifier le pipeline de publication 6.11.0 : la fusion est confirmée, mais aucun workflow post-fusion n'a été retourné par la consultation du commit main au début de ce chantier.
- Validation des mécaniques PvP (dont PV ×3), simulation sur le catalogue réel, test de la collection synchronisée et vérification visuelle.
- Apprentissage tactique sur adversaires variés et mesures indépendantes des politiques ; le calibrateur n'est pas un apprentissage causal.
- Benchmarks CPU/RAM, optimisation sélective du cache par dépendances réellement démontrées.
- Sources de farm, investissements multi-cartes/multi-modes et Transcendance, probabilités de bannières, laboratoire et classements étendus, Safari et AutoPilot PVE.
