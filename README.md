# KitsuV2

Guide indépendant pour les joueurs de [Kitsu](https://kitsu.games). Conception et développement assistés par ChatGPT pour akasunaxv. Cette branche remplace l’application précédente avec une implémentation distincte. Elle ne contient ni sauvegarde personnelle, ni copie du moteur du jeu, ni les illustrations des cartes. Les images sont chargées depuis leurs hébergeurs.

## Préversion publique
[Installer KitsuV2 pour Windows](https://github.com/akasunaxv/KitsuV2/releases/download/v6.0.0-rc.1/KitsuV2-Setup-6.0.0.exe) · [Installer le script Tampermonkey](https://github.com/akasunaxv/KitsuV2/releases/download/v6.0.0-rc.1/kitsu_v2.user.js)

Version de test 6.0.0 non signée. Utilise les liens ci-dessus pour la première installation. La publication stable suivante devra avoir une version supérieure à 6.0.0. Les liens intégrés à l’application et les mises à jour automatiques ciblent le canal stable.

## Sur Windows 10 ou 11 x64

1. Télécharge les deux fichiers de la préversion.
2. Installe KitsuV2 et lance-le avec une connexion internet. La première ouverture télécharge trois ressources JavaScript publiques du jeu, contrôlées par SHA-256 puis mises en cache. Si le jeu retire cette version, la première installation peut nécessiter un nouveau manifeste. Les portraits nécessitent internet.
3. Désactive l’ancien script. Installe Tampermonkey et ouvre [le script 6](https://github.com/akasunaxv/KitsuV2/raw/refs/heads/refonte/v6/kitsu_v2.user.js). Autorise la connexion au réseau local si Chrome le demande pour communiquer avec le guide. Sur kitsu.games, appuie sur Alt + K. Entre le code temporaire de l’écran Synchronisation et choisis Envoyer. Si le navigateur refuse l’accès local, utilise Enregistrer puis Importer ma collection.
4. Choisis un monde ou Tous les mondes, une difficulté et un inventaire. Lance le calcul. Clique sur un portrait du podium pour consulter les liens, les modules et leur niveau. La pause garde la recherche en mémoire tant que la fenêtre reste ouverte. Pour afficher le dernier trio dans le navigateur, utilise le nouveau code avec Lire le trio. Les résultats terminés restent sur le PC jusqu’au prochain import ou changement de cache.

## Comprendre le classement

- Les cartes MR, LR-X et LR possédées passent au niveau 99 ou 100 selon l’éveil, en conservant leurs étoiles. Le moteur fournit le plafond et le plan de liens de la sauvegarde. Les doublons de base sont exclus.
- Chaque combinaison admissible commence sans module. Les 48 meilleures sont réévaluées. La recherche ajoute un module à la fois si le score progresse. Elle respecte les emplacements, les conflits et le coût de puissance. Elle peut manquer une combinaison qui exige plusieurs changements simultanés.
- Les modules possédés gardent leur niveau. À farmer suppose les raretés disponibles au niveau maximal. Les coûts affichés concernent les améliorations. Un export sans inventaire ne prouve pas que le stock est vide.
- Huit demi-finalistes au maximum, puis trois équipes sur des tirages distincts de la sélection. En campagne, chaque combat ouvert reçoit 64, 128 ou 256 essais en finale. Une victoire en huit cycles au plus sans K.O. vaut trois étoiles. La couverture mesure la part des combats où au moins 90 % des essais remplissent cette condition. Ce seuil empirique ne garantit aucune victoire.
- Tour avec PV persistants, arrêt à 400. Raids à trois avec partenaires simulés, sans équipement. Arène contre trois gardiens de niveau 99 sans équipement ni étoiles, PV multipliés par trois. Ces scénarios ne donnent aucun taux officiel.
- Pas de contrôle automatique du jeu. Le script lit seulement les champs utiles de la sauvegarde locale. Le serveur du guide écoute sur 127.0.0.1:47123 et accepte uniquement l’origine du jeu avec un code temporaire pour les imports.

## Maintenance

Node 22 ou plus récent. Dans app, lancer npm ci, npm run lint, npm test puis npm start. Sur Windows, npm run release fabrique le paquet NSIS. Les tests de compatibilité bloquent une divergence de version entre package et script. Les branches de travail construisent un artefact. La publication sur main prépare un brouillon GitHub puis publie ensemble installateur, blockmap, manifeste et script. Le nom historique de l’asset du script est aussi fourni pour les anciens liens. Vérifier la migration manuelle si Tampermonkey conserve deux scripts.

L’application vérifie les versions au démarrage puis toutes les quatre heures et installe une mise à jour téléchargée à la fermeture. Un changement du moteur de jeu nécessite une revue des ressources publiques, des empreintes et des simulations avant publication. Le guide ne peut pas produire de nouvelles versions tout seul.

## Limites

Cette première édition n’intègre pas encore le coaching tour par tour, les ennemis exhaustifs, l’entraînement de modèles, l’économie, les événements, les outils de guilde ou le partage communautaire. La comparaison entre versions doit utiliser la même collection, les mêmes mondes et les mêmes règles.
