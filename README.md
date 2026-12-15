# KitsuV2 · Guide Windows

[Télécharger KitsuV2](https://github.com/akasunaxv/KitsuV2/releases/latest/download/KitsuV2-Setup-6.1.0.exe) · [Guide Tampermonkey](https://github.com/akasunaxv/KitsuV2/releases/latest/download/kitsu_v2.user.js) · [Coach classique](https://github.com/akasunaxv/KitsuV2/releases/latest/download/coach-classique.user.js)

## Première utilisation

1. Installe l’application Windows x64 et ouvre-la avec internet pour la première vérification du moteur. L’installateur est non signé.
2. Ouvre le guide Tampermonkey sur kitsu.games avec Alt + K. Dans Synchronisation, utilise le code du PC ou importe le fichier enregistré par le guide. Le formulaire de liaison écoute uniquement sur 127.0.0.1:47123.
3. Choisis un mode. Les exemples sont identifiés et les calculs personnels les remplacent. Le guide cherche des trios MR, LR-X et LR par monde. Le taux de couverture est la proportion des combats réussis à trois étoiles dans au moins 90 % des essais en finale. Une victoire en huit cycles au plus sans K.O. est comptée. Les 48 trios retenus après une présélection sans équipement reçoivent une optimisation progressive de modules. Les Raids du guide simplifient les partenaires et excluent les modules. Son Arène teste trois gardiens.
4. Depuis le tableau de bord, ouvre **Calculs** pour les analyses, la Tour, les Raids, les analyses multicœurs et l’entraînement. Lors de la toute première ouverture, le panneau reprend la collection déjà chargée. Ensuite, son stockage est séparé. Pour l’actualiser, utilise son onglet Sauvegarde ou le coach classique. Pour reprendre ces cartes dans le guide, ouvre Synchronisation puis Importer depuis le coach. Le serveur classique écoute sur 127.0.0.1:47124 tant que l’application reste ouverte. Quitter KitsuV2 ferme le serveur. Les paramètres et scores des deux calculateurs peuvent diverger.
5. Pour les conseils en jeu, active le coach classique dans Tampermonkey. Désactive les versions précédentes. Ne cumule pas coach-classique.user.js et kitsu_ai.user.js qui désignent le même coach. Le guide kitsu_v2.user.js reste distinct.

## Origine et maintenance

Le panneau classique, ses calculs et le coach reprennent la version 5.74.11 du dépôt (commit fc69fec), issue de [KitsuAI par Drien95](https://github.com/Drien95/kitsu-ai). Les crédits et droits des auteurs d’origine restent applicables. L’application principale, la liaison et la recherche avec modules ont été développées pour akasunaxv avec ChatGPT. Les visuels du jeu appartiennent à leurs titulaires. Les extensions privées du projet d’origine ne sont pas incluses.

Node 22 ou plus récent. Dans app, lancer npm ci, npm run lint, npm test puis npm start. Le script de préparation adapte le panneau et le coach à la version et au port. Sur Windows, npm run release génère l’installateur. Les builds sur main publient les versions inédites avec le manifeste et les scripts. Les mises à jour de l’application sont recherchées au démarrage puis toutes les quatre heures et appliquées en quittant. La mise à jour du moteur du guide nécessite une revue des empreintes. L’estimation de temps concerne la phase en cours.
