# Reprise KitsuV2 — étape 1 uniquement (18/12/2026)

## État vérifié avant modification

- Version officielle et branche main : v6.12.9, commit c4105e8bbb69466636520f3ff889ef0fd189337f.
- PR #31 ouverte en brouillon, non fusionnée, branche feature/arena-proof-step1, état audité 6b25e26f10319af1180170816c71abd4d5546de4. Douze fichiers modifiés (voir la PR).
- PR #33 Brain ouverte en brouillon, non fusionnée, feat/6.13-kitsu-brain, eaea046434fa25b6ea314f8342c9a792bcd318a0. Quarante-trois fichiers modifiés par rapport à main, dont les changements Arena de la PR #31.
- Préversion v6.13.1-beta.2 publiée séparément (autorisation antérieure), commit 1d9b7e08f907e321e7102d7a813bdf5732c30987. Les six assets, dont l'installateur, sont présents. /releases/latest pointe toujours vers 6.12.9. Pas de nouvelle publication dans cette reprise.
- Aucun changement de DA, ni de la version stable, ni de la branche Brain.

### Preuves CI (journaux GitHub Actions)

| Référence | App Node | Windows (lint, build, installateur) | Publication |
|---|---:|---|---|
| 6.12.9 / 50075001348 | 188/188 | réussi | stable |
| PR #31 / 50150394703 | 202/202 | réussi | ignorée |
| bêta 2 / 50183734513 | 253/253 | réussi | préversion |
 
Les tests de puissance réussissent également. Le test de rejeu sur les véritables assets téléchargés du jeu reste bloqué : la CI ne lance que la vérification syntaxique de moteur/tests.mjs, et la tentative d'accès au jeu a reçu HTTP 403. Les tests synthétiques ne sont pas un benchmark en jeu.

Deux risques de release à traiter avant toute promotion :
- Le workflow de vérification du canal Windows 50075508364 a téléchargé 6.12.9, mais a échoué sur l'empreinte SHA-512 de coach-classique.user.js. Cause non déterminée ; ne pas assimiler à un installateur corrompu ni ignorer le contrôle.
- npm signale 16 vulnérabilités (12 modérées, 4 élevées) et l'installateur n'est pas signé. L'exposition effective des dépendances doit être auditée ; pas de mise à jour forcée non testée.

## Écarts entre fonctionnalités annoncées et preuves

- Arène : catalogue MR/LR-X/LR, recherche bornée, compte des candidats et rejets, cache séparé, panels simulés, modules théoriques légaux, liens et métriques d'audit présents dans le code. Ni exhaustivité, ni taux de victoire réel certifié. PV ×3 avant liens/modules = hypothèse héritée, non vérifiée. Les trois captures antérieures consignées dans la PR ne sont pas strictement appariées.
- Évaluation : arena-paired-evaluation.mjs calcule Brier, log-loss bornée, classification au seuil .5, calibration et IC appariés par grappe. Les identifiants, signatures et timestamps sont déclaratifs. Pas de manifeste réel apparié, pas de test indépendant effectué.
- Brain : graphe natif filtré et interface interactive, registres de faits/hypothèses, journal Coach passif, diagnostic des PV, assistant local de règles et plans d'expérimentation sont réellement présents dans la branche. Les rapports historiques ne sont pas admis comme preuves. Les liens de franchise et collectifs déclarés ne sont pas des effets causaux mesurés. Pas d'apprentissage autonome validé. Le journal est plafonné (10 000 combats/32 Mo) et certains champs restent inconnus ; la mémoire extensible, archivage/compression et l'exhaustivité des capacités ne sont pas démontrés. La description initiale de PR #33 est antérieure à ses dernières intégrations UI.
- Campagne et Arène : séparation personnelle/globale présente dans la version stable ; la qualité des calculs sur le jeu réel n'est pas démontrée par la CI.
- Les chantiers 2 à 7 sont conservés sans réordonnancement. Aucune reprise de leur développement avant validation de l'étape 1.

## Lot technique de reprise : budget Monte Carlo apparié

Le module arena-paired-trials.mjs prépare une liste indépendante de graines uniformes avec remise, à archiver avant exécution. Il gèle l'identité de la référence 6.12.9, du candidat, du patch, de l'empreinte des assets et du scénario (deux trios ordonnés et ordre de résolution). Il compare les deux versions sur la même liste de graines, par lots de 1 000, en alternant l'ordre d'appel. Il exige un validateur et un adaptateur de simulation par version. Les résultats inconnus ne deviennent pas des défaites ; leurs possibles issues sont incluses dans les bornes. Le harnais n'utilise aucun cache de résultats ; les adaptateurs doivent eux aussi simuler sans cache. Les appels échoués ou les identités discordantes interrompent l'essai, jamais d'exclusion silencieuse.

Pour un maximum pré-déclaré K de lectures, la borne de Hoeffding unilatérale utilise alpha/(4K) pour quatre bornes (inférieure/supérieure des deux versions). L'union des événements d'erreur est bornée à 5 % sous l'hypothèse de tirages IID et d'un simulateur déterministe par graine/scénario. Le calcul s'arrête aux lectures prévues seulement si la demi-largeur de chaque intervalle est au plus 0,02. Les issues non résolues élargissent l'intervalle. La liste de graines complète et celle effectivement utilisée sont signées. L'intervalle de différence est conservateur, issu des bornes simultanées ; les simulations ne sont pas des combats réels. Le résultat ne permet jamais une décision automatique de publication.

Mesures temps mural et temps d'appel des adaptateurs, sans prétendre isoler les performances RAM/CPU dans un processus commun. Les identités d'adaptateur sont vérifiées par concordance, non authentifiées par le harnais. Les vrais adaptateurs natifs aux deux révisions et le rejeu réel restent à raccorder et valider sur les assets installés, avec profils de performance séparés. Quatre nouveaux tests synthétiques exécutés localement sous Node 24 (4/4). CI Windows à refaire sur le commit qui les introduit.

## Conditions restantes (strictement étape 1)

1. Contrôle de PV initiaux PvE/PvP à configuration identique avec captures réelles ou règle officielle vérifiable.
2. Exécution du rejeu natif sur le moteur installé par l'utilisateur (chemin classique/engine, distinct d'engine6).
3. 10–20 combats réels de diagnostic, exclusivement. Le journal passif de la bêta existante peut aider si son fonctionnement sur le jeu est vérifié.
4. Correction uniquement si un écart est prouvé. Raccordement des adaptateurs natifs de comparaison et mesure sur mêmes données/graines.
5. Pilote indépendant, gel du protocole statistique puis validation sans réutilisation des combats de diagnostic. Brier principal, log-loss, calibration, exactitude, IC 95 %, temps, simulations/cache et RAM. Aucun gain annoncé sans données.

La PR #31 reste en brouillon ; aucune modification de main ni nouvelle publication. 

## Correctif du comptage de reprise (même étape 1)

Le code audité avait deux écarts : une reprise complète remettait le compteur racine newTrials à zéro mais conservait les anciens compteurs worldArena.simulations ; et les cache hits de grade() en présélection n'étaient pas inclus dans le compteur Arène local. Le correctif distingue les simulations du calcul en cours, les reprises du journal (présélection et duels fixes) et la reprise d'un rapport complet. Il compte aussi les trios distincts évalués en position testée sans compter plusieurs fois les variantes d'ordre et de modules. Un trio peut apparaître dans les ensembles frais et repris ; le total distinct est leur union. Les compteurs de présélection sont séparés des évaluations ultérieures de tier list/contres.

Le compteur de propositions générées inclut toutes les propositions réellement soumises au contrôle du générateur (dont formes invalides, identifiants répétés et doublons). Il ne signifie pas que tous les trios théoriques ont été générés. Les compteurs sont affichés dans les composants Arène existants ; aucune palette, CSS, typographie ou navigation modifiée. Quatre nouveaux tests de comptage synthétiques passent localement (8 tests du lot au total). Aucune mesure de performance réelle ni de taux de victoire en jeu n'est annoncée.

CI du premier lot (64040361e30df7194352dfa6af4693846543e020, run 50185812640) : 206/206 tests Node et 62/62 contrôles de puissance, lint et construction Windows réussis ; publication ignorée. La CI du correctif de comptage doit à son tour réussir.

## Contrôle du lot de validation

Pour une comparaison formelle, utiliser arenaLedgerDigest(manifest) sur le registre ordonné des prédictions avant de joindre les résultats. Archiver cette empreinte SHA-256 séparément, dans un support indépendant daté. Conserver tous les identifiants de diagnostic et de pilote dans excludedIds (minimum dix distincts). Référence imposée 6.12.9. Les temps sont en millisecondes entières positives. Après rapprochement avec les résultats serveur, appeler evaluateFrozenArenaPairs(manifest, empreinteArchivée). Une suppression, un changement de groupe, de configuration, de graines ou de prédiction invalide la comparaison. Les nuls et résultats absents bloquent cette analyse binaire, sans suppression silencieuse.

Le calcul descriptif historique reste disponible. L'empreinte ne prouve ni la date du dépôt initial, ni la provenance des données, ni l'absence de sélection avant archivage. Ne jamais recalculer la référence après lecture des résultats. Aucune collecte prospective automatique n'est ajoutée par ce changement.
