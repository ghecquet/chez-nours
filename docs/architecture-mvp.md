# Architecture du MVP Chez Nours

Statut : proposition d'architecture à valider avant développement.  
Périmètre : un logement au lancement, modèle extensible à plusieurs logements.

## 1. Décisions produit prises en compte

- site public en français avec pages éditoriales, disponibilités et réservation directe ;
- espace propriétaire privé ;
- voyageur sans compte, avec accès ultérieur par lien sécurisé ;
- paiement intégral via Stripe Checkout ;
- verrouillage des dates pendant 30 minutes avant confirmation du paiement ;
- synchronisation de disponibilité Airbnb et Booking.com par iCal au MVP ;
- aucune migration de données existantes ;
- remplacement de la landing page actuelle au lancement, pas avant.

Les tarifs, frais, règles de séjour, textes, photos et politique d'annulation ne sont pas définis. Ils sont des données configurables, jamais des constantes métier implicites.

L'édition de contenu par le propriétaire est hors MVP. Les textes, médias et équipements sont gérés dans les sources du frontend, relus, puis publiés avec le build. `property_content` représente le contenu publié et permet une évolution future vers un CMS ; aucune route d'administration de contenu n'est exposée dans le contrat MVP.

La représentation publique du logement expose `bookingConfigured` au premier niveau. Cette valeur reste `false` tant que les tarifs, frais ou règles obligatoires à un devis fiable ne sont pas configurés. Le frontend ferme alors les actions de devis et de réservation et présente un état indisponible explicite. Ce contrôle d'interface n'est pas une autorisation : l'API vérifie la configuration à chaque devis et hold et renvoie `409` avec le code stable `PROPERTY_BOOKING_NOT_CONFIGURED` si elle est incomplète.

## 2. Architecture cible

```text
Navigateur public / propriétaire
              |
              v
 Frontend statique (GitHub Pages au début)
              |
              v HTTPS / JSON
 API serverless (api.chez-nours.com)
    |          |            |
    v          v            v
 Base SQL   Stripe       Fournisseur d'e-mail
    ^          |
    |          v
 tâche planifiée <--- Webhook signé
    |
    +---- imports iCal Airbnb / Booking.com
    +---- export iCal Chez Nours
```

### Frontend

Le site public et l'interface propriétaire peuvent être compilés en fichiers statiques. Cela préserve le déploiement GitHub Pages existant pendant le MVP. Les routes peuvent être matérialisées par des répertoires contenant chacun un `index.html` afin d'éviter de dépendre de règles de réécriture absentes de GitHub Pages.

Le frontend ne contient ni secret Stripe, ni URL iCal privée, ni clé d'e-mail, ni règle tarifaire faisant autorité. Il affiche les résultats calculés par l'API.

### Backend obligatoire

Une API est nécessaire pour :

- calculer un devis à partir des règles configurées ;
- garantir atomiquement qu'une nuit n'est pas vendue deux fois ;
- créer et expirer les holds de 30 minutes ;
- créer les sessions Stripe Checkout et traiter les webhooks ;
- stocker les réservations, blocages et imports iCal ;
- authentifier le propriétaire ;
- émettre et vérifier les liens voyageurs ;
- envoyer les confirmations ;
- exécuter les synchronisations planifiées.

Recommandation de déploiement : API sur un runtime serverless HTTP, base SQL avec transactions et contrainte d'unicité, tâches planifiées et secrets gérés par la plateforme. Une implémentation Cloudflare Worker + D1 est cohérente avec le DNS Cloudflare existant, sous réserve de tests de concurrence sur le mécanisme d'allocation des nuits. Le contrat HTTP ne dépend pas de cette plateforme.

## 3. Source de vérité et cohérence du calendrier

La base Chez Nours est la source de vérité du site direct. Elle contient :

- réservations directes confirmées ;
- holds directs non expirés ;
- blocages manuels ;
- périodes indisponibles importées de chaque OTA.

Une date est réservable seulement si aucune de ces sources ne l'occupe. Les événements iCal importés sont des contraintes d'indisponibilité, pas des réservations riches : le MVP ne suppose ni tarif, ni identité voyageur, ni statut de paiement venant d'iCal.

Les réservations directes confirmées et les blocages manuels sont publiés dans un calendrier iCal privé que le propriétaire configure comme import dans Airbnb et Booking.com. Chaque calendrier OTA est importé séparément. Pour réduire les boucles, chaque événement conserve `source`, `external_uid` et l'empreinte du flux ; un événement exporté par Chez Nours puis réimporté doit être reconnu et ignoré.

La synchronisation iCal n'est pas temps réel. Le tableau propriétaire affiche pour chaque source la date du dernier succès, la prochaine tentative et la dernière erreur. Une synchronisation planifiée toutes les 15 minutes est une valeur d'exploitation configurable ; elle ne supprime pas la latence propre aux plateformes. Le propriétaire peut déclencher un rafraîchissement, avec limitation de fréquence.

## 4. Modèle de données

Toutes les tables métier portent `property_id`, même avec un seul logement.

| Entité | Champs structurants | Contraintes |
|---|---|---|
| `properties` | `id`, `slug`, `timezone`, `currency`, `status` | `slug` unique |
| `property_content` | `property_id`, `locale`, contenu structuré, médias | versionné ; publication explicite |
| `rate_rules` | `property_id`, période, montant, frais, séjour minimum | valeurs configurées ; chevauchements validés |
| `holds` | `id`, `property_id`, arrivée, départ, `expires_at`, statut, devis figé | durée 30 min ; idempotence |
| `night_allocations` | `property_id`, `night`, `kind`, `owner_id`, `expires_at` | clé unique `(property_id, night)` |
| `reservations` | `id`, `property_id`, origine, dates, statut, voyageur, montants | référence Stripe unique si directe |
| `payments` | `id`, `reservation_id`, identifiants Stripe, statut, montant | identifiant Stripe unique |
| `manual_blocks` | `id`, `property_id`, dates, motif | propriétaire uniquement |
| `ical_sources` | `id`, `property_id`, fournisseur, URL chiffrée, état | secret inaccessible au frontend |
| `ical_events` | source, `external_uid`, dates, empreinte, dernière vue | unicité par source/UID |
| `traveler_access_tokens` | hash, réservation, expiration, révocation | jeton brut jamais stocké |
| `audit_events` | acteur, action, cible, date, métadonnées sûres | append-only |

### Garantie anti-chevauchement

Pour chaque nuit `[arrivée, départ)`, l'API réserve une ligne `night_allocations`. Une transaction :

1. supprime ou ignore les allocations de holds expirés ;
2. tente d'insérer toutes les nuits demandées ;
3. échoue intégralement si la contrainte unique rencontre une nuit occupée ;
4. crée le hold et son devis figé seulement si toutes les nuits sont acquises.

La confirmation Stripe transforme, dans une transaction idempotente, les allocations du hold en réservation confirmée. Un job libère les holds expirés ; les lectures de disponibilité considèrent aussi `expires_at`, de sorte qu'un retard du job ne bloque pas les ventes.

## 5. Machines d'état

### Hold

```text
ACTIVE --paiement confirmé--> CONSUMED
ACTIVE --30 min / abandon---> EXPIRED
ACTIVE --annulation serveur-> RELEASED
```

Un hold expiré ne peut pas être réactivé. Une nouvelle tentative crée un nouveau hold après un nouveau contrôle de prix et de disponibilité.

### Paiement

```text
CREATED -> PROCESSING -> SUCCEEDED
                   |----> FAILED
CREATED/PROCESSING ------> EXPIRED
SUCCEEDED ----------------> REFUNDED (selon politique configurée)
```

La redirection navigateur n'est jamais la preuve du paiement. Seul un webhook Stripe valide et idempotent peut confirmer la réservation.

### Réservation

```text
PENDING_PAYMENT -> CONFIRMED -> CANCELLED
PENDING_PAYMENT -> EXPIRED
CONFIRMED -> REFUND_PENDING -> CANCELLED
```

Les transitions de remboursement restent désactivées tant qu'une politique d'annulation n'est pas configurée.

### Synchronisation iCal

```text
IDLE -> RUNNING -> SUCCEEDED
          |-----> FAILED -> RETRY_SCHEDULED -> RUNNING
```

## 6. Contrats et idempotence

Le contrat normatif est `docs/openapi.yaml`.

- Les dates sont des `date` ISO 8601 dans le fuseau du logement ; arrivée incluse, départ exclu.
- Les instants sont en UTC (`date-time`).
- Les montants sont des entiers dans la plus petite unité de la devise.
- `POST /quotes`, `/holds`, `/checkout-session`, les blocages admin et la synchronisation acceptent `Idempotency-Key`.
- Le serveur conserve résultat et empreinte de requête pour une fenêtre documentée ; réutiliser une clé avec un corps différent renvoie `409`.
- Chaque réponse d'erreur suit un schéma commun avec code stable et identifiant de corrélation.
- Les écritures sensibles produisent un événement d'audit.

## 7. Sécurité

- Propriétaire : fournisseur d'identité géré compatible OIDC ; l'API valide signature, émetteur, audience et expiration du JWT. Aucun système de mot de passe maison.
- Voyageur : jeton aléatoire d'au moins 256 bits, limité à une réservation, expirant et révocable. Le lien place idéalement le jeton dans le fragment URL ; le frontend l'envoie ensuite dans l'en-tête `Authorization`, ce qui évite sa présence dans les journaux HTTP.
- Webhook Stripe : vérification de signature sur le corps brut, protection contre le rejeu et unicité de l'identifiant d'événement.
- URLs iCal : traitées comme secrets, chiffrées au repos, masquées dans les logs et jamais retournées par l'API.
- CORS : origines explicites de production et de prévisualisation ; aucune origine générique avec credentials.
- Données personnelles : collecte minimale, politique de conservation configurable, export/suppression opérables par le propriétaire.
- Secrets : variables chiffrées de la plateforme, jamais dans Git, le bundle frontend ou les réponses d'erreur.
- Défenses applicatives : limitation de débit sur disponibilité/devis/holds, validation serveur, CSP, HSTS et cookies admin `Secure`, `HttpOnly`, `SameSite` si une session cookie est retenue.

## 8. Paiement et confirmation

1. Le frontend demande un devis au serveur.
2. Le voyageur confirme ses informations ; le serveur crée atomiquement un hold de 30 minutes avec copie immuable du devis.
3. Le serveur crée une Stripe Checkout Session rattachée au hold, avec montant calculé côté serveur.
4. Stripe redirige le voyageur ; la page de retour affiche un état d'attente si le webhook n'est pas encore traité.
5. Le webhook signé `checkout.session.completed` (et, si activés, les événements asynchrones pertinents) marque le paiement réussi, confirme la réservation, consomme le hold et déclenche l'e-mail.
6. Les événements dupliqués retournent un succès sans répéter les effets.

Après la redirection Stripe, le frontend interroge `GET /v1/holds/{holdId}`. Tant que le webhook n'est pas traité, la réponse conserve `status: ACTIVE` et indique l'état de paiement observé. Quand la transaction de confirmation réussit, elle renseigne `status: CONSUMED`, `paymentStatus: SUCCEEDED` et `reservationId`. Cet endpoint ne retourne jamais de jeton voyageur : le lien d'accès est généré côté serveur et envoyé par e-mail. Si le hold expire ou si le paiement échoue, le frontend affiche l'état correspondant et propose de recommencer par un nouveau devis.

Une erreur après débit mais avant confirmation locale est reprise grâce au journal d'événements Stripe et à une tâche de réconciliation. Le contrat doit être testé sur ce scénario avant mise en production.

## 9. Déploiement et migration

### Étape A — développement sans modifier la production

- conserver `index.html`, `styles.css`, le workflow Pages et `CNAME` actuels ;
- construire le nouveau frontend dans une sortie distincte et le tester sur une URL de prévisualisation ;
- déployer une API de test, une base de test et Stripe en mode test ;
- utiliser des flux iCal de test contrôlés ;
- interdire l'indexation de l'environnement de prévisualisation.

### Étape B — préparation

- créer les secrets et migrations de production ;
- configurer `api.chez-nours.com`, CORS et l'URL du webhook ;
- vérifier sauvegarde/restauration et procédure de rollback ;
- charger les contenus, règles tarifaires et conditions validés ;
- effectuer des réservations de bout en bout en mode test.

### Étape C — bascule

- publier le nouveau build statique à la place de la landing ;
- conserver la version précédente comme artefact de rollback ;
- exécuter les contrôles post-déploiement : contenu, disponibilité, création/expiration d'un hold, paiement test, e-mail, accès propriétaire et synchronisation iCal ;
- activer les paiements réels uniquement après validation explicite des paramètres commerciaux et légaux.

GitHub Pages peut rester l'hôte du frontend au MVP. Si un rendu serveur, des réécritures avancées ou une publication atomique frontend/API deviennent nécessaires, une migration d'hébergement fera l'objet d'un ADR séparé.

## 10. ADR

### ADR-001 — Frontend statique et API séparée

**Décision :** préserver un frontend statique compatible GitHub Pages et isoler les opérations privilégiées dans une API.  
**Motif :** migration progressive, rollback simple, secrets hors frontend.  
**Conséquence :** CORS et versionnement de contrat doivent être testés.

### ADR-002 — Allocation par nuit

**Décision :** une ligne unique par logement et nuit occupée.  
**Motif :** garantie de concurrence explicite, y compris pour les holds.  
**Conséquence :** volume supérieur à un simple intervalle, négligeable pour un logement et acceptable pour l'extension prévue.

### ADR-003 — iCal limité à l'indisponibilité

**Décision :** ne pas modéliser iCal comme une intégration complète de réservation.  
**Motif :** iCal ne fournit pas un contrat fiable de prix, paiement ou identité.  
**Conséquence :** latence visible et risque résiduel documenté ; un channel manager reste une évolution.

### ADR-004 — Stripe Checkout et confirmation par webhook

**Décision :** page de paiement hébergée par Stripe, confirmation côté serveur.  
**Motif :** réduire le périmètre PCI et ne pas faire confiance au navigateur.  
**Conséquence :** gestion obligatoire des événements asynchrones, doublons et réconciliation.

### ADR-005 — Pas de compte voyageur

**Décision :** accès par jeton de capacité limité à une réservation.  
**Motif :** parcours court conforme au périmètre.  
**Conséquence :** mécanismes de révocation, expiration et renvoi de lien indispensables.

## 11. Risques et conditions de lancement

| Risque | Réduction | Bloquant production |
|---|---|---|
| latence iCal et double réservation résiduelle | affichage de fraîcheur, holds atomiques, procédures de conflit | acceptation explicite du risque |
| règle tarifaire absente | configuration obligatoire et tests de devis | oui |
| politique d'annulation absente | aucune promesse/remboursement automatique | oui |
| contenu ou médias non fournis | placeholders uniquement en prévisualisation | oui pour publication |
| accès OTA non configurés | flux de test puis validation des URLs réelles | oui pour synchro réelle |
| compte Stripe/secrets absents | mode test, secrets de plateforme | oui pour paiement réel |
| fournisseur e-mail non choisi | adaptateur abstrait et boîte de test | oui pour confirmation réelle |
| concurrence mal gérée par l'implémentation SQL | tests parallèles et contrainte unique | oui |

## 12. Portes de qualité

Avant intégration frontend/backend :

1. validation syntaxique OpenAPI ;
2. génération ou validation de types frontend depuis le contrat ;
3. tests de contrat backend pour chaque statut et erreur documentés ;
4. mocks frontend dérivés du même contrat ;
5. revue Tech Lead des dates, montants, enums, auth et idempotence.

Avant production : tests de concurrence sur un même séjour, webhook dupliqué et désordonné, expiration pendant paiement, erreur e-mail après paiement, import iCal supprimé/modifié, révocation de lien voyageur, droits propriétaire et rollback.
