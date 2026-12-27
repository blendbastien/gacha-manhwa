# Gacha Manhwa · Appel des Étoiles

**2.4.0** pour Foundry VTT 13 et Manhwa Sheet à partir de 1.67.0.

[Manifeste de mise à jour](https://github.com/blendbastien/gacha-manhwa/releases/latest/download/module.json) · [Manifeste 2.4.0 pour The Forge](https://github.com/blendbastien/gacha-manhwa/releases/download/v2.4.0/module.json) · [Guide du module](DOCUMENTATION.md)

![Appel au Créateur](assets/createur.webp)

## La livrée astrale du Méridien

La proue et les wagons portent des ailes dorées sur une laque bleu nuit. Des filets de néon longent la coque et s’étirent avec la vitesse. Au freinage, la vapeur remonte des essieux et prend la couleur du lot le plus rare. La rose des vents se sépare avec les battants de la porte.

## Première synthèse

Ouvrez **Appel des Étoiles** dans le menu Manhwa ou depuis les outils de jeton. Sélectionnez votre personnage et une bannière. Consultez les lots et **Taux et détails**, puis choisissez Gold ou tickets avant de lancer une synthèse ×1 ou ×10.

Essayez **Aperçu gratuit** sous les lots. Après le compostage, quatre plans suivent l’Express du Méridien au ras des rails et sur le viaduc, jusqu’au freinage à quai. Les portes s’ouvrent dans la couleur de la plus haute rareté obtenue. Les cinq derniers lots de l’aperçu montrent les effets de rang B, A, S, SS et SSS. Cliquez sur une silhouette pour dévoiler le lot ou utilisez **Tout passer** pour aller au bilan. L’aperçu utilise des objets fictifs et ne modifie aucune fiche.

**Express du Méridien** est le mode par défaut. Si un poste a déjà un choix enregistré, cliquez sur le bouton des curseurs en haut à droite et choisissez **Révélation des synthèses → Express du Méridien**. Les options légère, immédiate et classique sont conservées.

Le voyage, l’ambiance et les sons de l’Express sont fournis avec le module. Deux tickets Orbis et 286 illustrations accompagnent les tirages et la Boutique stellaire. Les 36 objets SSS de la version 5.2.0 du Catalogue disposent chacun de leur illustration. Les autres entrées se partagent les 250 dessins de famille selon le type, le sous-type et le nom.

Le MJ peut ouvrir **Édition → Voyage** pour choisir le départ, l’arrivée et le décor de chaque bannière. Sélectionnez le rang et la rareté. **Essai gratuit** joue le trajet entier et **Révélation seule** passe directement à l’objet. L’Express utilise la 3D quand elle est disponible. La version dessinée prend le relais sur les postes moins puissants.

Les autres onglets d’**Édition** permettent de choisir les illustrations, les lots, les taux, les coûts et les garanties. Activez la Boutique du Système pour utiliser les lots du Catalogue.

## Mise à jour depuis les versions précédentes

Les identifiants du module, les réglages et les données de fiche sont conservés. Les deux illustrations de bannières incluses prennent le relais en l’absence de fond et d’illustration personnels. Le pack externe reste facultatif.

Après installation, rechargez le monde et reconnectez les joueurs ensemble. La version 2 met à jour les échanges entre le MJ et les joueurs, notamment pour la déconstruction. Les résultats d’une session précédente restent dans l’historique.

## Vérification et livraison

Exécuter les tests avec Node 22.12 ou ultérieur depuis la racine du dépôt.

```bash
node --test tests/*.mjs
git archive --format=zip --prefix=gacha-manhwa/ -o gacha-manhwa.zip HEAD module.json scripts styles assets vendor README.md DOCUMENTATION.md
unzip -tq gacha-manhwa.zip
```

Publier le tag du commit vérifié avec deux pièces jointes, `module.json` et `gacha-manhwa.zip`. Le manifeste stable pointe vers la dernière release. L’archive indiquée est propre à chaque version pour éviter les décalages de cache.
