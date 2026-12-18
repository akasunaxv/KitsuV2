# Raccordement du dock KitsuAI à KitsuV2

Référence de présentation : dock complet KitsuV2 6.10.5, déplaçable et repliable, avec Combat, Équipe, Plan, Roadmap, Tirage, Avenir et Santé. Ne remplacer ni l’interface livrée, ni le Coach principal par un panneau factice.

Le modèle `app/src/coach-dock-model.mjs` projette en lecture seule les rapports déjà produits par KitsuV2. Il ne communique pas avec le site et ne modifie pas les sauvegardes. Il n’ajoute ni route serveur ni permission.

| Onglet | Entrée locale | Ce qui est prêt | Ce qui manque |
| --- | --- | --- | --- |
| Équipe | `modulesV2.worlds[].cards` | Trio du monde, raretés, niveaux, modules | Choix du combat actif fourni par l’intégration officielle |
| Plan | Rapport Campagne du périmètre sélectionné | Couverture au seuil de 90 %, difficulté de référence et taille de l’échantillon | Rendu dans le dock historique |
| Roadmap | `modulesV2.worlds[].details` | Priorités par monde, étapes Cauchemar extrême sous le seuil sans solution déjà confirmée | Rendu dans le dock historique |
| Santé | Version, état du relais et horodatage de la synchro | Indicateurs différenciés : relais connecté et Coach prêt | Déclenchement manuel de la synchro via export approuvé |
| Tirage | Projection de bannières fournie par KitsuV2 | Verdict seulement si la mesure n’est pas périmée | Rendu et collecte approuvée côté jeu |
| Combat | État temps réel fourni par le jeu | Pas de prédiction si l’état est indisponible | Interface officielle en lecture seule pour les actions, cibles et fin de combat ; marquage seulement quand l’intégration le permet |
| Avenir | Prévisions validées | Aucun résultat inventé | Brancher une source mesurée et le rendu |

Le rapport personnel n’est montré que s’il correspond à la collection synchronisée. Le rapport Global s’affiche sans importer de collection, mais reste lié à la version du moteur. Les statistiques continuent de distinguer simulations et résultats réellement joués.

Avant livraison du dock dans le jeu, vérifier : montage autorisé sans modifier les protections du site, onglets accessibles au clavier, synchronisation correcte, couleur du coup et de la cible sur une partie de test fournie par l’équipe du jeu, et absence de conseil obsolète au changement de combat. Aucune action automatique n’est nécessaire.

Tests : `node --test app/test/coach-dock-model.test.mjs` depuis la racine.

### Cartes visibles (facultatif)

Dans **Ma collection → Cartes visibles du jeu**, créer un code d’appairage. Dans le menu
Tampermonkey du Coach, choisir **KitsuV2 : appairer la collection visible**, puis
coller ce code. Ne pas partager le code. Ouvrir **Collection → Mes cartes** sur
kitsu.games avec le compte voulu. Le script lit uniquement les cartes MR, LR-X et LR
rendues dans cette liste, toutes les 30 secondes environ, et envoie les changements à
l’application locale. Il n’observe pas un onglet masqué : la collection doit être ouverte
et active. L’aperçu ne représente pas les cartes absentes de la vue ; les modules,
la sauvegarde et les simulations ne sont pas modifiés. Le script ne vérifie pas l’identité
du compte Kitsu : désactiver et recréer l’appairage avant de changer de compte.
**Désactiver et effacer** révoque le code et supprime l’aperçu automatique.
