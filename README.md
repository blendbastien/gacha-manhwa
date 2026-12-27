# Gacha Manhwa · Appel des Étoiles

**2.0.0** pour Foundry VTT 13 et Manhwa Sheet à partir de 1.67.0.

[Manifeste de mise à jour](https://github.com/blendbastien/gacha-manhwa/releases/latest/download/module.json) · [Manifeste 2.0.0 pour The Forge](https://github.com/blendbastien/gacha-manhwa/releases/download/v2.0.0/module.json) · [Guide du module](DOCUMENTATION.md)

![Appel au Créateur](assets/createur.webp)

## Première synthèse

Ouvrez **Appel des Étoiles** dans le menu Manhwa ou depuis les outils de jeton. Sélectionnez votre personnage et une bannière. Consultez les lots et **Taux et détails**, puis choisissez Gold ou tickets avant de lancer une synthèse ×1 ou ×10.

Le bouton de réglage ouvre vos préférences de révélation et de spectateurs. Le mode **Révélation légère** est sélectionné à la première ouverture. **Résultats immédiats** passe directement aux lots. **Voyage classique** retrouve le train, la 2D et la 3D selon les réglages du poste.

Le MJ peut ouvrir **Simulation** pour voir les résultats sans modifier de fiche. **Éditer** permet de choisir les bannières, leurs illustrations, les lots, les poids, les coûts et les garanties. Activez la Boutique du Système pour utiliser les lots du Catalogue.

## Mise à jour depuis la branche 1.x

Les identifiants du module, les réglages et les données de fiche sont conservés. Les deux illustrations incluses prennent le relais en l’absence de fond et d’illustration personnels. Le pack externe reste facultatif.

Après installation, rechargez le monde et reconnectez les joueurs ensemble. La version 2 met à jour les échanges entre le MJ et les joueurs, notamment pour la déconstruction. Les résultats d’une session précédente restent dans l’historique.

## Vérification et livraison

Exécuter les tests avec Node 22.12 ou ultérieur depuis la racine du dépôt.

```bash
node --test tests/*.mjs
git archive --format=zip --prefix=gacha-manhwa/ -o gacha-manhwa.zip HEAD module.json scripts styles assets vendor README.md DOCUMENTATION.md
unzip -tq gacha-manhwa.zip
```

Publier le tag du commit vérifié avec deux pièces jointes, `module.json` et `gacha-manhwa.zip`. Le manifeste stable pointe vers la dernière release. L’archive indiquée est propre à chaque version pour éviter les décalages de cache.
