# Intégrité et sécurité de distribution — 18 décembre 2026

Branche isolée de main (v6.12.9). Ce correctif n'est ni une publication ni une validation des combats en jeu. La PR Arène reste indépendante.

## Preuves

- Téléchargement de la stable avec electron-updater et contrôle exact du tag, du SHA-512 de l'installateur et des trois scripts distribués : [CI 50198130481](https://github.com/akasunaxv/KitsuV2/actions/runs/50198130481). Le Coach généré correspond à l'asset publié ; le fichier versionné non régénéré était obsolète. La CI le régénère désormais au commit exact de publication.
- Audit de référence : 16 vulnérabilités signalées (12 modérées, 4 élevées), dont 2 dans l'arbre d'exécution. Le simple audit fix n'éliminait pas les alertes.
- [CI 50198594888](https://github.com/akasunaxv/KitsuV2/actions/runs/50198594888) : candidat avec Electron 45.8.1, electron-updater 6.8.11, electron-builder 26.18.1 et résolutions transitives ciblées. Audit complet et runtime à zéro au moment du test. Aucun --force. Installation NSIS x64, lancement --verify-installation, présence du Coach et manifeste vérifiés. 188 tests application et 62 moteur réussis. Le verrou testé est désormais versionné et vérifié sans modification.
- Les overrides des outils de packaging sont testés pour la cible officielle Windows NSIS x64 ; pas de garantie pour Squirrel ou macOS. Node >=22.12 est requis. Supprimer les overrides lorsque les dépendances amont propageront leurs correctifs. Un audit sans alerte n'est pas une garantie d'absence de vulnérabilité.

## Signature de code

La publication stable échoue fermée si la signature est absente, invalide, non horodatée ou si le nom du signataire ne correspond pas au nom attendu. Configurer un véritable certificat de signature de code compatible avec electron-builder (ou intégrer un service de signature de confiance), les secrets Actions WIN_CSC_LINK et WIN_CSC_KEY_PASSWORD et la variable KITSU_PUBLISHER_NAME correspondant exactement au nom de l'éditeur certifié. Ne jamais transmettre de clé privée via le dépôt ou le chat. Les contrôles incluent l'installateur et l'exécutable installé. Les tests de branche sont non signés et ne publient rien. La signature positive ne peut pas être validée avant configuration d'une identité de signature ; aucun binaire précédent n'a été resigné. Appliquer ce même verrou à la prochaine pipeline bêta avant sa publication.

## Validation en jeu

La bêta 6.13.1 dispose déjà d'un journal de combats complet. Privilégier ce journal plutôt que les captures manuelles pour comparaison PvE/PvP à configuration identique. Un résultat réel indépendant reste indispensable ; le présent patch ne démontre aucun gain de précision ou de victoire.
