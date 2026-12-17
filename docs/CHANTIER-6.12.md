# 6.12.0 — chantier de fiabilité et intelligence stratégique

Branche de travail basée sur le commit main 89651a836ab8d14c40de93553139f88263cbec81 (6.11.0). La branche a été développée sous 6.11.0, puis versionnée en 6.12.0 après autorisation de publication. La disponibilité publique dépend du workflow de release.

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

Six nouveaux tests Node ajoutés ; cinq exécutés dans le harnais JS synthétique (le test SHA-256 de contexte dépend de Node et reste à exécuter en CI). Les cinq tests ciblés existants du module insights/apprentissage passent également, dont refus de promotion sur un adversaire inédit mais répété. Syntaxe des sources et adaptation du Coach vérifiées. CI Windows du premier lot réussie (49999110207). Aucun benchmark réel ni match en jeu exécuté.

## Reste à faire

- Vérifier le pipeline de publication 6.11.0 : la fusion est confirmée, mais aucun workflow post-fusion n'a été retourné par la consultation du commit main au début de ce chantier.
- Validation des mécaniques PvP (dont PV ×3), simulation sur le catalogue réel, test de la collection synchronisée et vérification visuelle.
- Apprentissage tactique sur adversaires variés et mesures indépendantes des politiques ; le calibrateur n'est pas un apprentissage causal.
- Benchmarks CPU/RAM, optimisation sélective du cache par dépendances réellement démontrées.
- Sources de farm, investissements multi-cartes/multi-modes et Transcendance, probabilités de bannières, laboratoire (Top 20 conservé, Top 50/100 écarté à la demande du propriétaire), Safari et AutoPilot PVE.

## Lot 2 — précision et ressources (Top 20 conservé)

- La recherche conserve une majorité des meilleurs candidats et un petit quota de compositions diversifiées. Une présélection à 32 essais précède le réglage des modules. Aucun Top 50/100 n’est exposé.
- Les panels mondiaux de 48 adversaires sont répartis en 16 de présélection, 24 de classement et 8 d’audit indépendant. L’audit ne modifie pas le classement ni les équipements ; ses mesures sont affichées séparément. Si le catalogue ne permet pas un panel suffisant, l’audit n’est pas annoncé.
- Les duels à adversaire fixe sont stockés sous forme d’agrégats de 16 tirages, avec identité exacte du moteur, du code, de la référence, des deux équipes dans leur ordre, des graines et du bloc. Les budgets 64/128/256 peuvent réutiliser les préfixes identiques ; aucun résultat n’est transféré à une mécanique non vérifiée. Le journal historique est conservé.
- Le cache mondial utilise SQLite sur disque et un cache de pages de 8 Mio par défaut, avec transactions groupées et fermeture propre. Si SQLite est indisponible au démarrage, retour au journal JSONL local. Cette limite ne représente pas la RAM totale du processus. Les archives ne restent plus intégralement en mémoire dans le cache serveur ; seules leurs métadonnées sont conservées. Les modules théoriques n’emportent plus leur catalogue de coûts complet dans chaque candidat.
- Les intervalles de la tier list tiennent compte des résultats non résolus dans les deux variantes ; ils ne peuvent plus justifier artificiellement une promotion. Le nombre de résultats non résolus est affiché.
- Cinq tests Node supplémentaires, dont réouverture SQLite et conservation des blocs, sont ajoutés. Quatre tests synthétiques passent dans le harnais JavaScript ; syntaxe et génération Coach vérifiées. La CI Windows finale reste à confirmer. Les gains CPU/RAM du jeu et la qualité sur la collection réelle ne sont pas encore mesurés. Un audit supplémentaire peut coûter des simulations au premier passage ; le bénéfice du cache dépend de la répétition de duels identiques.

Contrôle SQLite local (Node 22.16.0, source identique au blob Git d86b5960840c9cccbf08a850fcece07919bb9d17) : 100 000 enregistrements synthétiques écrits en 1,707 s, 10 000 lectures après réouverture en 62 ms, fichier 14,7 Mio, variation RSS pendant l'écriture +26,9 Mio. Persistance et remplacement d'une entrée invalidée vérifiés. Ce test n'est ni un benchmark du moteur KITSU ni une comparaison avant/après de la RAM du jeu.
