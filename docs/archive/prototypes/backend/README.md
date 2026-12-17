# Backend Chez Nours — MVP

Cloudflare Worker TypeScript aligné sur `docs/openapi.yaml`. Le domaine est découplé des fournisseurs externes afin que les règles de réservation soient testées sans secret.

## Vérification locale

```sh
cd backend
npm test
npm run check
```

Node 22 exécute les tests TypeScript par suppression native des types ; aucune dépendance n'est téléchargée.

## État de déploiement

- `migrations/0001_init.sql` fournit le modèle D1 et la contrainte unique `(property_id, night)`.
- `src/service.ts` porte les invariants métier et `src/router.ts` les 18 opérations HTTP.
- `MemoryStore`, `FakePayments`, `FakeMailer` et l'auth stricte de test rendent la prévisualisation reproductible.
- Les lectures de disponibilité et les devis purgent les allocations de holds expirés ; les dates sont validées comme dates calendaires ISO réelles avant calcul.
- La confirmation crée une entrée d'outbox avant l'envoi du lien voyageur. Un échec conserve `PENDING`; un rejeu Stripe ou `retryPendingEmails()` retente sans recréer la réservation.
- Un paiement tardif confirme encore la réservation si les nuits peuvent être reprises atomiquement. Si elles ont été réallouées, le webhook répond de façon idempotente et enregistre `MANUAL_REVIEW / PAID_DATES_REALLOCATED`; le hold expose `paymentStatus: PROCESSING` pour éviter de présenter le paiement comme perdu ou résolu.
- Les synchronisations manuelles sont limitées à une par logement et par minute. Un second appel avec une autre clé reçoit `429 SYNC_RATE_LIMITED` et `Retry-After`.
- Le Worker refuse les paiements si Stripe n'est pas configuré et le vérificateur de webhook Stripe de production refuse toute opération tant qu'un adaptateur signé n'est pas injecté.
- **Blocage production explicite :** `src/worker.ts` utilise encore `MemoryStore`. Un adaptateur D1 transactionnel et un vérificateur Stripe signé doivent remplacer les adaptateurs de prévisualisation avant tout trafic réel. Les migrations seules ne suffisent pas.
- `Property.bookingConfigured` reste `false` tant que la configuration commerciale est incomplète. `POST /v1/quotes` et `POST /v1/holds` revérifient cet état côté serveur et renvoient `409 PROPERTY_BOOKING_NOT_CONFIGURED` ; le frontend n'est jamais l'autorité.
- Les URLs iCal sont expurgées des réponses. L'implémentation de prévisualisation utilise un marqueur `sealed:` ; un chiffrement avec clé de plateforme est obligatoire en production.

## Matrice contrat → vérification

| Opérations | Test automatisé |
|---|---|
| logement, `bookingConfigured`, disponibilités | `public property exposes bookingConfigured…` |
| devis/hold non configuré | `public property exposes…`, `hold rechecks…` |
| devis, hold, idempotence, conflit de nuits | `quote, atomic hold…` |
| expiration d'un hold et libération des nuits | `expired holds no longer block…` |
| validation calendaire stricte | `invalid calendar dates…` |
| polling hold, checkout, webhook, accès voyageur | `Stripe return never confirms…` |
| panne e-mail et reprise outbox | `email outbox survives failure…` |
| paiement tardif, conflit et événements désordonnés | `late and out-of-order payment events…` |
| authentification propriétaire, calendrier, blocage | `owner auth, calendar block…` |
| liste/configuration iCal expurgée, lancement sync | `owner auth, calendar block…` |
| limitation iCal et `Retry-After` | `iCal synchronization is rate limited…` |
| listes/détails admin, suppressions, lecture d'un run | `remaining owner reads and deletes…` |
| erreurs Problem et rejet de webhook invalide | `problem details and invalid webhook…` |

Chaque opération du contrat est exercée par au moins un scénario HTTP. La validation exhaustive des schémas de réponse OpenAPI reste une porte d'intégration distincte.
