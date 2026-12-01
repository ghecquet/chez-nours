# Chez Nours — rapport de requalification QA du MVP

Date : 26 octobre 2026  
Périmètre : spécifications, contrat OpenAPI, frontend `app/`, backend `backend/` et prévisualisation locale.  
Principe : ce rapport ne vaut ni validation des paiements réels, ni autorisation de mise en production.

## Verdict actualisé

| Cible | Verdict | Motif |
|---|---|---|
| Prévisualisation UI en mode mock | **Acceptée** | Les parcours publics fermés et propriétaire de démonstration sont navigables. Le calendrier de nuits, les critères restaurés et les états indisponibles sont vérifiés sur desktop et mobile. |
| Intégration frontend/backend de prévisualisation | **Acceptée avec restrictions** | Les contrats, identifiants, erreurs, enums et opérations sont alignés ; les tests de composants et de domaine passent. Il manque encore un test réseau automatisé démarrant réellement le Worker avec le frontend. L'administration en mode API réel reste conditionnée à OIDC. |
| Production | **Refusée** | D1, OIDC, webhook Stripe signé, e-mail réel, chiffrement/import iCal, paramètres commerciaux et contenus réels ne sont pas livrés. |

## Synthèse des preuves

- `cd backend && npm test && npm run check` : **13/13 tests réussis** et syntaxe Worker valide.
- `cd app && npm test && npm run check` : **15/15 tests réussis** et syntaxe frontend valide.
- `git diff --check` : aucune erreur.
- OpenAPI : **18 opérations** ; routeur backend : **18/18** ; client frontend : **17/17** opérations navigateur, webhook correctement exclu.
- Identifiant dynamique : le logement backend `10000000-0000-4000-8000-000000000001` devient l'identifiant actif frontend, avec `match: true`.
- QA navigateur : aucun message console de niveau erreur/avertissement.
- Mobile `375 × 812` : grille de nuits lisible et responsive.
- Largeur `320 px` : `clientWidth = scrollWidth = 320`, sans débordement horizontal.
- URL ciblée `#/reserver?checkIn=2026-10-28&checkOut=2026-10-31&guests=3` : les trois valeurs sont restaurées dans les champs.
- Calendrier de prévisualisation : 21 nuits rendues, dont quatre indisponibles réellement désactivées et annoncées textuellement dans l'arbre d'accessibilité.

## Requalification QA-001 à QA-009

### QA-001 — Fermé — identifiant de logement dynamique

`config.propertyId` a été supprimé. Tous les appels métier utilisent désormais `activePropertyId(state.property)`, donc la valeur retournée par `getProperty`.

Preuves :

- aucune référence à `config.propertyId` dans le frontend ;
- test frontend « l'identifiant du Property chargé pilote les appels métier » ;
- vérification croisée avec `seedPreview()` : identifiants frontend et backend égaux.

### QA-002 — Fermé — expiration des holds et disponibilités

Le service purge les allocations expirées avant les lectures de disponibilité et les devis. Le hold correspondant passe à `EXPIRED` et l'allocation est supprimée.

Preuve : test backend « expired holds no longer block availability or a new quote » : toutes les nuits redeviennent disponibles, aucune allocation ne subsiste et un nouveau devis retourne `201`.

### QA-003 — Fermé — validation calendaire stricte

`strictDate()` vérifie le format, les composantes UTC et la restitution ISO exacte. Les dates inexistantes ne sont plus normalisées.

Preuve : `2027-02-30` et `2027-04-31` retournent `422 INVALID_DATE`; une plage nulle retourne `422 INVALID_STAY`.

### QA-004 — Fermé — erreur mock alignée sur OpenAPI

Le mock, le backend et le contrat renvoient maintenant tous `409 PROPERTY_BOOKING_NOT_CONFIGURED` lorsque la configuration commerciale manque. Les tests frontend couvrent devis et hold.

### QA-005 — Fermé — calendrier des nuits disponible

La page de réservation consomme `AvailabilityResponse.nights` et rend une grille accessible :

- chaque nuit possède un libellé `Disponible` ou `Indisponible` ;
- une nuit indisponible est un bouton `disabled` ;
- le motif visuel, le texte et l'état désactivé ne reposent pas sur la couleur seule ;
- le minimum de séjour est affiché lorsqu'il est fourni.

Preuves : tests `availabilityNightModel`, QA navigateur desktop/mobile et mesure de quatre boutons désactivés dans la prévisualisation.

### QA-006 — Fermé pour la prévisualisation — reprise d'e-mail par outbox

La confirmation crée une entrée d'outbox `PENDING` avant l'envoi. Une panne conserve l'entrée et un rejeu du webhook ou `retryPendingEmails()` retente l'envoi sans recréer la réservation.

Preuve : test « email outbox survives failure and duplicate webhook retries delivery » : premier envoi en échec, second réussi, une seule réservation et statut final `SENT`.

Restriction production : l'outbox doit être persistée via D1, le jeton protégé selon la migration et une tâche de reprise réellement planifiée.

### QA-007 — Fermé pour le domaine de prévisualisation — paiement tardif et désordonné

L'allocation atomique distingue deux cas :

- hold expiré mais nuits encore libres : confirmation et réservation réussies ;
- nuits réallouées : aucune double réservation, paiement placé en `PROCESSING` et entrée `MANUAL_REVIEW` idempotente.

Les événements `async_payment_failed`, `expired`, `completed`, dupliqués et désordonnés sont testés.

Restriction production : le webhook signé réel reste absent et les entrées `MANUAL_REVIEW` doivent être exposées au propriétaire et reliées à une procédure de remboursement/régularisation.

### QA-008 — Fermé — limitation de fréquence iCal

Une seconde demande de synchronisation avec une nouvelle clé dans la minute retourne :

- statut `429` ;
- code `SYNC_RATE_LIMITED` ;
- en-tête `Retry-After: 60` dans le scénario vérifié.

Le rejeu avec la même clé reste idempotent.

### QA-009 — Fermé — restauration de la recherche rapide

`bookingSearchValues()` lit et valide `checkIn`, `checkOut` et `guests` dans le fragment. `bookingView()` les réinjecte dans les champs.

Preuves : test unitaire et QA navigateur avec les valeurs `2026-10-28`, `2026-10-31` et `3` effectivement présentes.

## Contrats clés revalidés

- Dates : ISO `date`, arrivée incluse et départ exclu, validation stricte.
- Montants : entiers en unité mineure accompagnés de la devise.
- Enums : holds, paiements, réservations, origines et synchronisations alignés sur OpenAPI.
- Auth : routes propriétaire protégées dans les tests ; OIDC réel reste un blocage production.
- Idempotence : devis, holds, checkout, blocages, configuration iCal et synchronisation couverts.
- `bookingConfigured` : top-level, ferme l'interface et est revérifié par le serveur.
- URL iCal : jamais retournée après écriture dans les tests.
- Confirmation : le retour navigateur ne confirme jamais seul ; le polling dépend de l'état serveur.

## Blocages de production maintenus

Les éléments suivants ne sont pas terminés et interdisent toujours une mise en ligne commerciale :

- adaptateur D1 transactionnel et migrations réellement exécutées ;
- test de concurrence sur la base cible et test réseau frontend–Worker ;
- fournisseur OIDC réel, validation JWT et interface de connexion ;
- vérification Stripe cryptographique sur le corps brut, rapprochement montant/session/hold et secrets réels ;
- outbox e-mail durable, fournisseur réel et tâche planifiée de reprise ;
- exposition sécurisée des paiements en `MANUAL_REVIEW` et procédure opérationnelle ;
- chiffrement plateforme des URL iCal, import/export réel et planification ;
- tarification, capacité, frais, durée minimale et politique d'annulation validés ;
- textes, photos, coordonnées, mentions légales et confidentialité ;
- sauvegarde/restauration, supervision, contrôle post-déploiement et rollback.

## Prochaine porte QA

La prochaine recette doit s'effectuer sur un environnement de test déployé avec D1, OIDC, Stripe en mode test, fournisseur e-mail de test et flux iCal contrôlés. Elle devra couvrir le parcours réseau complet : contenu → disponibilité → devis → hold → Checkout → webhook → polling → outbox → lien voyageur, puis les scénarios de concurrence et de reprise.
