# Frontend MVP Chez Nours

Prévisualisation statique du site public et de l’espace propriétaire. Elle ne remplace pas la landing page située à la racine du dépôt.

## Lancer et vérifier

Depuis la racine du dépôt :

```sh
python3 -m http.server 8000
```

Ouvrir `http://localhost:8000/app/`. Le mode mock est actif par défaut. Il ne contient ni secret, ni tarif, ni politique commerciale fictive. La réservation reste donc explicitement fermée, tandis que les parcours, états d’erreur et fonctions propriétaire sont inspectables.

L’ouverture du devis et de la réservation dépend exclusivement du champ contractuel top-level `Property.bookingConfigured === true`. Une valeur absente ou `false` garde ces actions fermées.

L’identifiant métier n’est jamais codé dans le frontend : tous les appels de devis, calendrier, blocage et synchronisation utilisent le `Property.id` retourné par `getProperty`. Les critères `checkIn`, `checkOut` et `guests` transmis dans le fragment sont restaurés sur l’écran de réservation.

La page de réservation charge `getAvailability` et affiche une liste responsive de nuits. Chaque nuit expose textuellement « Disponible » ou « Indisponible » ; une nuit indisponible est un bouton natif désactivé, identifiable sans dépendre de la couleur.

Le mock génère uniquement pour la prévisualisation une série glissante de nuits disponibles et indisponibles afin de vérifier ce composant au clavier. Le bandeau de l’application les identifie comme données de démonstration ; elles n’ouvrent ni devis ni paiement.

Pour viser une API de prévisualisation conforme au contrat :

```text
http://localhost:8000/app/?api=https://api.preview.example#/
```

Vérifications automatisées :

```sh
cd app
npm test
npm run check
```

## Authentification et sécurité

- Le bouton de connexion active uniquement l’adaptateur mock local.
- En mode API réelle, un adaptateur OIDC devra fournir le bearer token propriétaire ; aucun mot de passe maison n’est implémenté.
- Le jeton voyageur est lu depuis la partie hash de l’URL (`#/reservation?token=…`) puis envoyé dans l’en-tête `Authorization`. Il n’est pas transmis dans la requête HTTP initiale.
- Les URL iCal ne sont envoyées qu’en écriture et le frontend ne conserve que la réponse expurgée du serveur.
- Le navigateur ne considère jamais le retour Stripe comme une confirmation : il interroge le hold jusqu’à un état terminal.

## Matrice écran → contrat

| Écran/action | `operationId` |
|---|---|
| Accueil et contenus publiés | `getProperty` |
| Choix des dates | `getAvailability` |
| Calcul du devis | `createQuote` |
| Coordonnées et verrou 30 min | `createHold` |
| Transition Stripe | `createCheckoutSession` |
| Retour Stripe et confirmation | `getHold` |
| Lien sécurisé voyageur | `getTravelerReservation` |
| Tableau et calendrier propriétaire | `getOwnerCalendar` |
| Liste des réservations | `listReservations` |
| Détail réservation (client disponible, écran extensible) | `getOwnerReservation` |
| Création d’un blocage | `createManualBlock` |
| Suppression d’un blocage (client disponible) | `deleteManualBlock` |
| État des sources iCal | `listIcalSources` |
| Configuration/remplacement iCal | `configureIcalSource` |
| Désactivation iCal | `disableIcalSource` |
| Relance de synchronisation | `startCalendarSync` |
| Suivi d’une synchronisation (client disponible) | `getCalendarSync` |
| Webhook Stripe | `receiveStripeWebhook`, serveur à serveur, jamais appelé par le frontend |

## Limites de publication

La mise en production reste bloquée tant que les tarifs, frais, capacité, durée minimale, conditions d’annulation, mentions légales, contenus détaillés, médias et connexions réelles ne sont pas fournis. Les pages concernées affichent cet état au lieu d’un faux contenu.
