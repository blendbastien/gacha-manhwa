# Appel des Étoiles · Guide 2.0.0

## Joueurs

1. Choisissez le personnage affiché en haut de la fenêtre. La barre indique son Gold, les tirages couverts par ses tickets et ses fragments.
2. Choisissez la bannière. Cliquez sur un objet pour le consulter ou ouvrez **Taux et détails** pour connaître les règles. La sélection illustrée est un aperçu des lots.
3. Choisissez **Gold** ou **Tickets**. Les deux commandes affichent le prix exact de l’action. Un ticket valant dix tirages finance un ×10 entier. Le paiement par tickets cherche une combinaison exacte.
4. Si la salle est active et que des spectateurs peuvent vous rejoindre, lancez la synthèse ou attendez la fin du décompte. Annuler la salle avant le départ ne coûte rien.
5. Les objets sont remis sur la fiche avant leur apparition à l’écran. **Passer** permet de voir le récapitulatif. Fermer les résultats conserve les objets.
6. Pour convertir des gains, sélectionnez-les puis confirmez la déconstruction. Les exemplaires que vous possédiez avant le tirage sont protégés. Les doublons déjà convertis, les cosmétiques et les objets d’un autre joueur ne sont pas sélectionnables.

**Historique** filtre les tirages par joueur, bannière et rang. **Boutique stellaire** échange les fragments ou le Gold contre les offres du MJ. Vérifiez le montant et le solde restant avant de confirmer l’achat. Les limites s’appliquent par personnage selon la période choisie.

## Révélation et spectateurs

Chaque joueur peut choisir son mode avec le bouton de réglage dans la barre du haut.

| Mode | Comportement |
| --- | --- |
| Révélation légère | Courte révélation du meilleur lot, puis résumé trié. Aucun moteur 3D ni vidéo. |
| Résultats immédiats | Affiche directement les gains. Ce mode s’applique aussi si le système demande de réduire les animations. |
| Voyage classique | Cinématique historique, avec Hyperligne 2D ou 3D selon les réglages du poste. |

Les deux préférences de spectateurs suivent le compte Foundry. En mode solo, la synthèse n’invite personne. La publication dans le chat, les annonces rares et l’historique partagé dépendent toujours des règles du monde. Les réglages de volume et de rendu sont propres à chaque poste.

## Préparer une partie

Le système **Manhwa Sheet** est requis. La Boutique du Système, identifiée par `last-horizon-catalogue`, fournit les objets, icônes, rangs et blocs de vente. Notifications Manhwa est facultatif. En l’absence du Catalogue, les bannières sans lot restent consultables et aucun tirage vide n’est facturé. Les échanges de tickets virtuels restent disponibles.

L’éditeur du MJ sépare les opérations en sept onglets.

| Onglet | Utilisation |
| --- | --- |
| Apparence | Nom, étiquette, texte, couleurs, fond, illustration, vignette et logo. Glissez une illustration personnelle dans l’aperçu et utilisez la molette pour la redimensionner. Le voyage classique possède sa propre destination. |
| Contenu | Filtres de type, rang, catégorie, monde, blocs de Boutique, ajouts, exclusions, objets à l’affiche et vitrine. |
| Taux | Taux par rang et préréglages de difficulté. Les préréglages incluent les garanties. |
| Coûts & tickets | Prix du ×1 et du ×10, références des tickets acceptés et nombre de tirages par ticket. |
| Règles | Calendrier, saison, réouverture, doublons, compteurs, garanties et annonces. |
| Univers | Galaxies et planètes destinées au voyage classique. |
| Réglages généraux | Pack externe, fragments, annonces, train, couleurs et options du menu. |

Les modifications des bannières restent dans un brouillon jusqu’à **Enregistrer** ou **Voir la page**. Si un autre MJ enregistre entre-temps, la sauvegarde est refusée pour préserver son travail. Les réglages généraux, l’univers et les offres de la Boutique stellaire ont leur propre sauvegarde.

Dans **Boutique stellaire → Gérer**, créez une section et ajoutez des articles, des tickets Orbis ou des cosmétiques. Réglez la monnaie, le prix, les limites et le renouvellement par offre. La recherche et les pages de 24 offres limitent le nombre de cartes à afficher.

## Règles de tirage

- Sans filtre, ajout manuel ou bloc, la bannière puise dans le Catalogue en tenant compte des saisons. Les ajouts explicites complètent les filtres. Les exclusions restent prioritaires. Un bloc retiré ne réactive pas le Catalogue entier.
- Les poids des rangs sont normalisés. Un rang à 0 % reste exclu des tirages ordinaires. Le poids d’un rang vide est redistribué au rang disponible le plus proche ayant un poids positif, en privilégiant le rang inférieur à distance égale. Si aucun rang n’est éligible, le moteur interrompt le tirage.
- Les compteurs sont partagés par les bannières qui ont le même groupe. La garantie progressive augmente la chance à partir du seuil doux. Le seuil dur garantit le rang ciblé ou mieux, dans la limite du meilleur rang disponible. La garantie sur dix tirages compte aussi les synthèses unitaires.
- Le taux de mise à l’affiche s’applique à l’intérieur d’un rang qui contient à la fois des vedettes et des lots ordinaires. La garantie après échec porte sur la prochaine occasion concernée. Le MJ peut imposer un résultat avec ses outils.
- Les objets répétés dans un même ×10 sont traités selon la règle des doublons de la bannière. Un cosmétique acquis est débloqué par Manhwa Sheet. Un doublon cosmétique donne des fragments.

## Données et diagnostic

La version 2 reprend la release 1.27.0, les réglages du monde, les préférences utilisateur, les compteurs, le portefeuille, les offres et les identifiants de bannières existants. Le mode de révélation est un nouveau réglage client. Les anciennes préférences 3D restent disponibles dans le voyage classique.

Les opérations passent par le MJ et le verrou de personnage de la suite Manhwa. Les paiements et les compteurs sont regroupés. Si une opération sur les documents échoue, le module tente de restaurer les modifications précédentes. En cas de coupure, vérifiez l’historique et la fiche avant de relancer. Si une restauration est incomplète, une alerte est envoyée au MJ. Les reçus de déconstruction sont temporaires et limités aux 256 derniers tirages avec objets de la session du MJ. Un changement ou rechargement du MJ peut interrompre cette option. Les objets déjà remis restent sur la fiche.

Les illustrations de base sont livrées en WebP. Les anciens médias restent externes. Le dossier indiqué dans les réglages peut contenir `snd/`, `vid/`, `img/` et `3d/`. Lancez **Diagnostic** pour contrôler ce pack et les capacités du poste. Three.js r160 est fourni sous licence MIT dans `vendor/`.

## Macros

```js
const gacha = game.modules.get("gacha-manhwa").api;
gacha.open();
gacha.open({ actor: game.user.character?.id, banner: "identifiant" });
gacha.history();
gacha.shop(game.user.character?.id);
gacha.editor();  // MJ
gacha.demo("SSS");  // simulation sans paiement
```

La macro `await gacha.pull(bannerId, actorId, 10, "ticket")` lance un vrai tirage sans ouvrir de salle. Le troisième argument vaut 1 ou 10. Les moyens de paiement sont `"gold"` et `"ticket"`.
