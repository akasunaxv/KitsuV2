# Coach — journal automatique des combats (lecture seule)

## Sources déjà présentes dans le Coach

- Sauvegarde du jeu : `localStorage["shokan_save_v1"]`, lue par `save()`. Elle expose notamment `owned`, `lv`, `stars`, `lk`, `gear.items` et `gear.eq`.
- PvE : le Coach trouve l'objet de combat du client via ses exports (`st`, `actions`, `active`, `over`). `st.units` expose les unités et leurs PV/statistiques courants ; le résultat est calculé par `BattleCore.outcome(st)`.
- PvP : le Coach observe les trames WebSocket/EventSource et certaines réponses same-origin fetch/XHR. Le match reconnu peut fournir `units`, `actions`, `players`, `me`, `seed`, `id` et parfois `result.winnerTeam`. Les unités rejouées exposent notamment `hp`, `maxHp`, `atk`, `def`, `spd`, `status`, `effects` et parfois `gear`.
- Collectifs : le moteur fournit `G.LINKS`, `G.linkPlan`, `G.activeLinks` et `G.linkKey`.
- Passifs : le moteur fournit le registre général `G.PASSIVES`. Le code existant ne démontre pas qu'un identifiant de passif est associé à chaque unité du match.

## Données que le journal tente de capturer automatiquement

Pour les deux équipes :
- identifiant de carte, nom et rareté ;
- niveau, étoiles et éveil, quand le champ est disponible ;
- modules équipés avec leur emplacement, rang et niveau (propriétaire : sauvegarde `gear.items/gear.eq` ; adversaire : champ explicite de l'unité s'il existe) ;
- passifs par carte seulement si le runtime expose un identifiant/objet explicite ; si la description est indexée par rang et que le rang n'est pas fourni, aucune description de rang n'est choisie par défaut ;
- collectifs actifs et liens effectivement conservés par `G.linkPlan` (pas seulement les liens bruts sauvegardés), quand le moteur sait les calculer ;
- PV maximum au début uniquement si le snapshot est réellement classé `start` ; sinon PV maximum au moment de la première observation (`hpMaxAtCapture`), PV courants et statistiques disponibles ;
- résultat, provenance du résultat, durée, tours et K.O.

### PV hors combat

Le Coach enregistre deux références distinctes :

- `hpOutsideSolo` : repère solo calculé via le premier combat normal de Campagne, une seule carte avec son niveau/étoiles, puis lecture de `BattleCore.allies(state)[0].maxHp`. Pour les cartes possédées, les informations d'éveil du compte sont appliquées. Ce repère n'inclut ni module ni collectif.
- `hpOutsideCombat` : pour l'équipe possédée, reconstruction native du trio avec `G.allyBase`, `G.withLk`, les modules réellement équipés via `G.gearUp`, puis `G.applyBonuses`. Cela vise le PV de l'équipe configurée hors combat, sans multiplicateur PvP. Pour l'équipe adverse, cette valeur reste nulle si la configuration réelle (modules/liens) n'est pas exposée.

La provenance est stockée dans `hpOutsideSource`. Ces valeurs proviennent du moteur, pas d'une lecture garantie du panneau profil ; leur correspondance doit encore être validée sur le jeu. Les horodatages et la durée sont ceux de la première/dernière observation du Coach, pas des timestamps serveur garantis.

### Qualité de l'instantané initial

- PvP : le Coach préfère les unités de la trame initiale du match (`match.units`) avant la relecture des actions ; cet instantané est étiqueté `start`. Le PV max initial n'est renseigné que si cette unité brute expose explicitement `maxHp` ; il reste `null` si le champ manque, même si l'unité rejouée expose un PV max courant.
- PvE : le Coach capture le premier état observé. Il est étiqueté `start` seulement si le cycle est au début et qu'aucune action n'est encore observée ; sinon `first-observed`. Dans ce dernier cas, `hpMaxAtStart` reste nul et la valeur observée est conservée séparément dans `hpMaxAtCapture`.
- Si le Coach ne voit le combat qu'une fois terminé, l'instantané est `end-only` et le champ PV max au début reste nul plutôt que d'inventer une valeur ; la valeur éventuelle au moment de la capture reste dans `hpMaxAtCapture`.

## Ce qui reste manquant ou conditionnel

1. **Niveau/étoiles adverses PvP** : ils ne sont pas garantis par le schéma de match actuellement lu. Le journal les laisse à `null` s'ils ne sont pas explicitement présents.
2. **Modules adverses PvP** : `unit.gear` est présent dans certains états utilisés par le Coach, mais la disponibilité et la structure exacte doivent être vérifiées sur des matchs réels. Aucun module n'est deviné.
3. **Passifs par carte** : le registre global `G.PASSIVES` existe, mais le mapping carte → passif n'est pas établi par le code statique. Le journal n'enregistre que les références explicitement attachées à l'unité ou à sa fiche.
4. **PV hors combat** : le repère solo est sans modules/collectifs ; le PV configuré de l'équipe possédée est reconstruit avec modules/liens/bonus natifs. La correspondance avec le panneau de profil devra être vérifiée en jeu. Pour l'adversaire, le PV configuré reste manquant si son équipement n'est pas exposé.
5. **Début PvE exact** : le Coach sonde l'état de combat ; si le premier tick arrive après le début, il le signale comme `first-observed`. Il ne présente pas cette valeur comme un état initial exact.
6. **Résultat PvP** : priorité au champ serveur explicite `winnerTeam`. Si absent, résultat issu de la relecture BattleCore et marqué `replay`, donc moins probant.
7. **Mode Raid/Tour** : la classification dépend des marqueurs d'état exposés par le client ; le mode général PvE est conservé même si le sous-mode n'est pas certain.

## Stockage et confidentialité

- File d'attente temporaire : `localStorage["kitsu_ai_battle_journal_pending"]`, limitée aux 300 derniers enregistrements en attente.
- Un instantané provisoire est mis en file dès le début observé ; le même identifiant est mis à jour à la fin avec le résultat. Un combat interrompu reste marqué `unknown`.
- Après connexion au serveur local, envoi par le relais KitsuV2 vers `127.0.0.1` et persistance dans `%APPDATA%\\KitsuV2\\classique\\data\\combats-complets.json`.
- Archive locale plafonnée à 10 000 combats et 32 Mo ; déduplication par identifiant local.
- Le serveur reconstruit chaque enregistrement avec une liste blanche. Il n'enregistre ni trame réseau brute, ni nom/ID de compte, ni cookie, ni jeton, ni en-tête d'autorisation, ni URL d'API.
- Le résumé de couverture distingue les champs réellement présents : niveaux, étoiles, modules, passifs, collectifs, liens sélectionnés, PV hors combat (solo et équipe), PV max initial/observé, PV courants et statistiques de départ. Un tableau vide signifie « connu sans élément » ; `null` signifie « non exposé/inconnu ».
- Le journal ne déclenche aucun clic, choix, combat, dépense ou requête de mutation vers Kitsu Games. Il observe les états déjà reçus et écrit uniquement dans la file locale / le serveur local KitsuV2.

Le journal complet est distinct de l'ancien historique de calibration (300 entrées navigateur / archive d'observations normalisée jusqu'à 3 000 entrées). Il ne modifie pas les données de connexion et n'est pas publié avec une release sans validation explicite.


## Diagnostic automatique du multiplicateur PvP (étape 1)

Le Coach relève les PV max initiaux, le patch et la configuration personnelle pendant les combats normalement joués. Les PV PvP ne sont admissibles au diagnostic que si le match est observé et si l'unité de départ est identifiée par sa clé exacte et son identifiant de carte. Un rapprochement par seul identifiant de carte ou un état rejoué ne suffit pas. En PvE seuls les états initiaux de Campagne sont retenus.

Le serveur local calcule automatiquement `battleJournal.hpDiagnostic` dans la réponse existante à `POST /jeu` ; le Coach conserve ce résumé dans `window.__kitsuBattleJournalStatus`. Les rapprochements PvE/PvP utilisent le même patch, le même trio ordonné, les niveaux, étoiles, éveils, progression du compte, modules et liens connus de la sauvegarde, et une fenêtre de 24 heures. Chaque combat est utilisé au plus une fois. Les données insuffisantes sont comptées comme exclusions. Les rapports donnent le nombre de comparaisons et les ratios médians/min/max, sans exporter les identités ni les trames de jeu.

Le rapport compare aussi les PV PvP à la référence reconstruite hors combat. Il ne valide jamais automatiquement ×3 : la configuration de la sauvegarde peut différer de celle du match, et les effets dépendant de l'adversaire et l'ordre des bonus peuvent modifier les PV. Il faut confronter ces observations à la règle native dans les assets ou à un contrôle réellement apparié. Aucun changement de DA, aucune action de jeu automatique. La collecte est passive et n'est pas active sur la version publique tant que la branche n'a pas été distribuée.
