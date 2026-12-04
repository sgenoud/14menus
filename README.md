# 14 menus

Sept jours, deux repas par jour : quatorze menus à trouver chaque semaine.

Une petite application web pour décider ce qu'on mange cette semaine.

Trois écrans :

- **La semaine** — ce qui est prévu, avec aujourd'hui et demain mis en avant,
  même si demain tombe dans la semaine suivante.
- **Planifier** — en trois temps : quels créneaux remplir, quels menus préparer,
  puis quel menu va dans quel créneau.
- **Anciens menus** — les menus des semaines antérieures à celle qu'on planifie,
  les plus récents d'abord. On peut recopier un menu avec sa recette dans la
  liste à placer, sans modifier l'original ni remplir un créneau.

Par défaut, une semaine va du lundi au dimanche, avec deux créneaux par jour :
le midi et le soir. Le **Premier jour de la semaine** se change dans les réglages
et se synchronise avec le plan. Choisir le mardi fait du lundi le dernier jour
de la semaine, sans déplacer les repas déjà placés.

Chaque menu a un titre, une description, et une **recette** : un lien, un texte
complet, des captures d'écran, ou n'importe quelle combinaison des trois. La
recette ne s'affiche jamais dans le flux — cliquer n'importe où sur un menu
l'ouvre dans une visionneuse, quel que soit le jour. Côté planification elle est
repliée par défaut, pour que la saisie reste une liste de titres.

## Développement

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unitaires : modèle + rendu des deux écrans
npm run test:e2e     # Playwright, contre le serveur de dev
npm run typecheck
npm run build
```

Les tests de bout en bout couvrent ce que les tests unitaires ne peuvent pas :
le passage complet par l'écran de planification, la persistance après un
rechargement, la synchronisation entre deux onglets, la reprise du plan sur un
second « appareil » via le relais, et le cas du lien dont le document est
introuvable.

```bash
npm run test:e2e:build                       # contre le bundle de production
npm run test:e2e -- --grep-invert @network   # sans le relais public
```

Les tests du service worker (manifeste, lecture hors ligne) ne tournent que
contre le bundle : le service worker n'est pas généré en développement.
`insecure-context.spec.ts` rejoue le cas « ouvert en HTTP depuis un téléphone »
en retirant `crypto.randomUUID` de la page.

Le dev server et le bundle de production chargent le WebAssembly d'Automerge par
des chemins différents — les deux valent la peine d'être testés. Le test marqué
`@network` dépend de `sync.automerge.org` ; la propagation y prend de quelques
secondes à une minute, il est donc long et réessaie.

## Comment les données sont stockées

Tout l'état vit dans un document [Automerge](https://automerge.org) :

- **IndexedDB** le garde sur cet appareil ;
- **BroadcastChannel** synchronise les onglets ouverts ;
- aucun serveur n'est contacté par défaut.

L'adresse normale de l'application reste propre : ni le document ni l'écran
courant n'y figurent. « La semaine » et « Planifier » sont simplement deux vues
locales, pas des routes.

L'en-tête indique en permanence si le plan est **local** ou **partagé**. Pour
un plan local, les réglages demandent d'abord explicitement de le **Rendre
partageable** et attendent que le relais soit joignable. Ils proposent ensuite
de copier, afficher ou partager son lien.

Le relais se configure dans les options avancées ;
**`wss://sync.automerge.org`** est proposé initialement. Pour un plan local, ce
choix indique où il sera partagé. Pour un plan déjà partagé, enregistrer une
nouvelle adresse connecte d'abord le nouveau relais, puis y déplace la
synchronisation et met à jour les prochains liens produits.

L'invitation contient
à la fois l'identifiant du document et le relais dans son fragment
`#sync=…`. Le navigateur destinataire lit cette capacité, la mémorise localement,
puis la retire immédiatement de la barre d'adresse avec `replaceState`.

> ⚠️ `sync.automerge.org` est un relais **public** : toute personne disposant de
> l'invitation peut lire et modifier le plan. Le fait que le fragment disparaisse
> évite de l'exposer durablement, mais ne remplace ni un compte ni un mot de passe.

Une fois une invitation partagée ou acceptée, l'association entre ce document
et son relais est gardée dans `localStorage`, afin que la synchronisation reprenne
aux lancements suivants. Elle appartient au plan, pas à une configuration
globale de l'appareil. Une invitation reçue peut aussi être collée directement
dans les réglages, sans naviguer d'abord vers son URL.

Démarrer un nouveau plan ne supprime pas l'ancien, mais revient bien à un nouveau
document local sans connexion de synchronisation.

## Application installable

`14 menus` s'installe depuis le navigateur et fonctionne **hors ligne** : le
service worker met en cache toute la coquille, y compris les ~3,5 Mo de
WebAssembly d'Automerge, et les données vivent déjà en local dans IndexedDB.
L'adresse du dernier plan est mémorisée dans `localStorage` pour le rouvrir au
prochain lancement, sans avoir à exposer son identifiant dans l'URL.

Hors ligne, la synchronisation entre appareils s'arrête simplement et reprend au
retour du réseau. Deux menus ajoutés séparément sont conservés ; deux modifications
concurrentes du même créneau peuvent produire un conflit limité à ce créneau.

### Mise à niveau d'un plan existant

Un ancien plan propose **Mettre à niveau le plan**. Pour un plan partagé, laissez
les appareils synchroniser leurs dernières modifications, puis fermez l'ancienne
version de l'application et lancez la mise à niveau **sur un seul appareil**.
Ouvrez ensuite la version à jour sur les autres appareils et laissez-la
synchroniser la mise à niveau. L'identifiant du plan et le lien de partage ne changent pas.

La mise à niveau récupère aussi les menus masqués par une création concurrente
de la même semaine. Si deux versions avaient modifié le même créneau de façon
incompatible, tous les menus sont conservés et un résumé indique les créneaux
à vérifier. Le bouton **Masquer ce résumé** mémorise ce choix pour ce plan dans
le navigateur. Les données d'origine restent dans le document pour récupération.
Les modifications faites dans une ancienne version après la mise à niveau ne sont
pas reprises automatiquement.

### Contexte sécurisé

Le service worker, l'installation et `crypto.randomUUID` demandent un **contexte
sécurisé** : `https://` ou `localhost`. Ouvrir le serveur de dev depuis un
téléphone via `http://192.168.x.x:5173` n'en est pas un.

L'application reste entièrement utilisable dans ce cas — les identifiants
retombent sur `crypto.getRandomValues`, et l'enregistrement du service worker est
simplement ignoré — mais il n'y a alors ni installation ni cache hors ligne. Pour
essayer ces fonctions sur un téléphone il faut une vraie origine HTTPS : un
tunnel (`cloudflared`, `ngrok`) ou un certificat de confiance locale (`mkcert`,
dont il faut installer l'autorité sur le téléphone). Un certificat auto-signé
non approuvé ne suffit pas : les navigateurs refusent d'y enregistrer un service
worker.

Deux dessins servent de source : `public/icon.svg` pour l'icône installée (sept
jours, deux repas) et `public/favicon.svg` pour l'onglet — sept colonnes
deviennent illisibles à 16 px, la favicone en garde donc trois. `npm run icons`
produit les PNG des deux à l'aide du Chromium livré avec Playwright, plutôt que
d'ajouter une chaîne d'outils graphiques.

## Structure

```
src/
  automerge/   repo (adaptateurs) et résolution du document au démarrage
  model/       types, initialisation, helpers purs, fonctions de mutation
  components/  week/ (écran semaine) · plan/ (écran planification) · ui/
  styles/      tokens.css (variables) + global.css ; le reste en CSS Modules
```

En v2, une semaine affichée est une projection de trois **maps** : les modèles
de créneaux par semaine, les menus par identifiant et les créneaux modifiés
par lundi/jour/repas. Chaque semaine de planification garde la clé historique
du lundi qui précède son jeudi, même si son premier jour affiché change. Les
créneaux restent rattachés à leur date réelle, calculée à partir de leur clé
lundi/jour. Les menus peuvent donc rester dans leur liste d'origine tout en
apparaissant à la date prévue. Ouvrir le plan ne crée pas de semaine vide, et
deux appareils peuvent modifier les mêmes maps sans remplacer la semaine entière.

Chaque écriture courante dans le document est une fonction nommée dans
`src/model/mutations.ts`, ce qui garde les composants à l'écart de la
manipulation du document et rend les invariants testables — par exemple :
supprimer un menu vide tous les créneaux qui le référençaient.

Les captures de recette vivent **dans le document** pour se synchroniser comme
le reste. `src/model/photos.ts` les ré-encode en WebP (ou JPEG) avant stockage.
La largeur est limitée à 1600 px, la hauteur à 4096 px pour préserver la
lisibilité des captures verticales. Si le résultat dépasse 1,5 Mo, l’import
essaie d’abord une compression plus forte, puis réduit les dimensions.
Si la capture reste trop lourde, l’application propose de la recadrer.

## Pas encore fait

Les tags, les notes par créneau, la liste de courses, l'impression.
