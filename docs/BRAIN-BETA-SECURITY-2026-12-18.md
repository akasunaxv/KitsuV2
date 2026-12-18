# Correctifs immédiats — bêta Brain (18 décembre 2026)

Branche de travail issue de v6.13.1-beta.2, distincte de main, de la publication existante et de la PR #31. Aucune modification du moteur de combat ni de la DA.

## Sécurité
- Résolutions exactes testées sur la branche stable PR #34, reprises sans modifier les versions des dépendances ; seul le numéro de racine du verrou est 6.13.1. Vérifier intégralement la CI bêta avant intégration.
- Signature Authenticode avec horodatage et éditeur attendu requise avant une publication de la branche bêta. Les builds de travail non signés ne publient jamais. Le job ne remplace jamais l'asset ou le tag existant. Un vrai certificat/service et les secrets/variable documentés dans la PR #34 restent indispensables ; ce commit ne signe aucun installateur.
- L'intégrité du Coach embarqué et de ses alias est contrôlée par empreinte. La vérification de téléchargement stable, propre au canal stable, est conservée sur main et ne doit pas être confondue avec une vérification d'un tag bêta.

## Diagnostic PvP sans captures manuelles
Le Coach reste en lecture seule. La collecte et l'appairage sont automatiques. Dans Kitsu Brain > Coach · combats réels (collection personnelle), le bouton **Exporter le diagnostic PV** génère un JSON local avec statistiques, exclusions et jusqu'à 20 exemples appariés. Chaque exemple contient le trio ordonné, les niveaux, étoiles, éveils, modules et liens connus, le PV maximum initial PvE/PvP et le repère hors combat, avec les sources de départ. Le rapport est volontairement borné, sans identifiant de match, identité de joueur, adversaire, horodatage absolu, trame réseau ou token. Il ne contient pas l'historique brut et n'est jamais envoyé automatiquement.

L'utilisateur peut jouer normalement sans captures ni collecte manuelle. Si une analyse externe est nécessaire, il peut partager ce rapport volontairement. Les exemples sont de diagnostic uniquement : pas un lot indépendant, pas un échantillon aléatoire, pas une preuve du multiplicateur natif ×3, pas une preuve de performance. Les conditions réelles d'équipement peuvent différer de la sauvegarde et les bonus adverses peuvent modifier les PV. Si les données initiales manquent, il ne faut pas inventer de valeurs. La validation indépendante reste à réaliser après gel du protocole et collecte réelle.
