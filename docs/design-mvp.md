# Chez Nours — spécification UX du MVP

Statut : prêt pour revue croisée avec l’architecture  
Périmètre : site public voyageur et espace privé propriétaire, en français  
Source : cadrage Product Owner validé le 26 octobre 2026

## 1. Principes et limites

- Conserver l’identité existante : crème, brun, typographie éditoriale et tonalité chaleureuse.
- Remplacer la page « bientôt disponible » par le site public seulement lors de la mise en production du MVP.
- Concevoir pour un logement au lancement, sans inscrire « logement unique » dans les composants ou les URLs métier afin de permettre une extension future.
- Permettre la réservation sans création de compte voyageur.
- Séparer clairement le parcours public de l’administration authentifiée.
- Ne jamais présenter une disponibilité iCal comme instantanément synchronisée. L’administration montre la date et l’état de la dernière synchronisation.
- Ne pas inventer les tarifs, conditions d’annulation, textes descriptifs, équipements ou médias absents. Ces éléments sont des données configurables marquées `TODO contenu` dans ce document.
- Les contenus publics du MVP sont intégrés et validés lors du build/déploiement. Leur édition depuis l’espace propriétaire est hors périmètre.

## 2. Architecture de l’information

### Site public

| Route indicative | Page | Objectif principal |
|---|---|---|
| `/` | Accueil | Présenter l’expérience et conduire vers les disponibilités |
| `/le-logement` | Le logement | Décrire espaces, capacité, équipements et galerie |
| `/cauterets` | Destination | Présenter le cadre et les activités utiles au séjour |
| `/infos-pratiques` | Informations pratiques | Localisation approximative, arrivée, règlement et FAQ |
| `/reserver` | Disponibilités | Choisir arrivée, départ et nombre de voyageurs |
| `/reserver/recapitulatif` | Devis et coordonnées | Vérifier prix/règles et saisir les informations du voyageur |
| `/reserver/paiement` | Transition vers Stripe | Afficher le verrouillage de 30 minutes et ouvrir Stripe Checkout |
| `/reserver/confirmation` | Confirmation | Confirmer la réservation après validation serveur du paiement |
| `/reservation/:token` | Réservation voyageur | Consulter une réservation via un lien sécurisé reçu par email |
| `/mentions-legales` | Mentions légales | Informations légales `TODO contenu` |
| `/confidentialite` | Confidentialité | Traitement des données `TODO contenu` |
| `/conditions` | Conditions de réservation | Annulation, remboursement et règles `TODO contenu` |

### Espace propriétaire

| Route indicative | Page | Objectif principal |
|---|---|---|
| `/admin/connexion` | Connexion | Authentifier le propriétaire |
| `/admin` | Tableau de bord | Montrer les arrivées, départs, alertes et état des synchronisations |
| `/admin/calendrier` | Calendrier | Visualiser réservations, blocages et origine des données |
| `/admin/reservations` | Réservations | Rechercher et filtrer les réservations |
| `/admin/reservations/:id` | Détail réservation | Consulter les données et actions autorisées |
| `/admin/disponibilites` | Disponibilités | Créer ou lever un blocage manuel |
| `/admin/synchronisations` | Synchronisations | Configurer les deux sources iCal Airbnb/Booking et consulter leur santé |

## 3. Navigation

### Publique

- En-tête : marque « Chez Nours », Le logement, Cauterets, Infos pratiques, bouton primaire « Voir les disponibilités ».
- Sur mobile : bouton menu avec libellé accessible, panneau plein écran, action de réservation toujours visible sans masquer le contenu.
- Pied de page : liens légaux, contact public `TODO contenu`, accès propriétaire discret et sans mise en avant voyageur.
- Le bouton principal mène toujours au sélecteur de dates, jamais directement au paiement.

### Propriétaire

- Navigation latérale sur écran large et barre compacte/menu sur mobile.
- Conserver en permanence : nom du logement actif, environnement, identité du propriétaire et action de déconnexion.
- Si plusieurs logements sont ajoutés ultérieurement, l’emplacement du nom devient un sélecteur sans modifier le reste de la structure.

## 4. Parcours voyageur

### 4.1 Découvrir le logement

1. Le voyageur arrive sur l’accueil et identifie immédiatement la nature du lieu, sa localisation et sa proposition de valeur.
2. Il explore la galerie, les espaces, la capacité, les équipements et les informations pratiques.
3. Chaque page de contenu propose une action « Voir les disponibilités ».
4. Les informations commerciales absentes restent non publiées ; aucun faux texte ou faux équipement ne doit apparaître.

### 4.2 Vérifier les disponibilités

1. Le voyageur choisit une date d’arrivée puis une date de départ dans un calendrier.
2. Les nuits indisponibles sont désactivées et expliquées visuellement sans dépendre de la couleur seule.
3. Le voyageur renseigne le nombre de personnes selon la capacité `TODO contenu`.
4. Le système vérifie côté serveur les dates, règles de séjour et prix.
5. Si le séjour est valide, un résumé affiche durée, ventilation tarifaire et conditions applicables.
6. Si les dates viennent de changer, l’interface conserve les choix, explique le conflit et propose de nouvelles dates.

### 4.3 Réserver et payer

1. Le voyageur saisit prénom, nom, email, téléphone et les autres données obligatoires définies par le contrat métier.
2. Il accepte explicitement les conditions de réservation et la politique d’annulation `TODO contenu`.
3. La validation crée côté serveur un verrou temporaire de 30 minutes.
4. L’écran de transition affiche le montant, l’échéance du verrou et le fait que la réservation n’est pas encore confirmée.
5. Le voyageur est redirigé vers Stripe Checkout pour payer le montant intégral.
6. Après retour, la page montre un état « vérification du paiement » et interroge périodiquement l’état serveur du verrou ; le retour navigateur seul ne vaut jamais confirmation.
7. Tant que le verrou est `pending_payment`, la page reste en attente. Un verrou expiré, annulé ou associé à un paiement refusé affiche l’état correspondant sans annoncer de réservation.
8. Lorsque le webhook de paiement fait passer le verrou à une réservation `confirmed`, le polling retourne la référence confirmée et la page bascule vers la confirmation.
9. Après confirmation, la page présente la référence, les dates et l’adresse email destinataire. Un email fournit le lien sécurisé de consultation.

### 4.4 Consulter la réservation

1. Le voyageur ouvre le lien sécurisé reçu par email, sans compte.
2. La page affiche référence, statut, dates, voyageurs, montant payé et conditions applicables.
3. Le MVP ne promet aucune modification ou annulation autonome tant que les règles correspondantes ne sont pas fournies.
4. Un lien invalide, expiré ou révoqué n’indique jamais si une réservation existe ; il propose le canal de contact `TODO contenu`.

## 5. Parcours propriétaire

### 5.1 Se connecter

1. Le propriétaire ouvre `/admin/connexion`.
2. Il s’authentifie par le mécanisme défini dans l’architecture.
3. En cas de succès, il rejoint le tableau de bord ; en cas d’échec, un message non technique est annoncé aux technologies d’assistance.
4. Toute route `/admin` redirige un visiteur non authentifié vers la connexion sans révéler de données.

### 5.2 Piloter le calendrier

1. Le tableau de bord montre prochaines arrivées/départs, réservations récentes et alertes de synchronisation.
2. Le calendrier distingue : réservation directe, Airbnb, Booking.com, blocage manuel et verrou de paiement.
3. Chaque entrée possède aussi un libellé/icône ; la couleur n’est jamais l’unique distinction.
4. Un clic ouvre un panneau de détail puis, si nécessaire, la page complète.
5. Le propriétaire peut créer un blocage manuel avec motif facultatif, dates et logement.
6. Avant enregistrement, le système signale les conflits. Aucun écrasement silencieux n’est possible.

### 5.3 Surveiller les synchronisations

1. La page possède exactement deux sources configurables au MVP : Airbnb et Booking.com.
2. Pour chaque source, elle affiche un statut : jamais configurée, active, en cours, retardée ou en erreur.
3. Une URL iCal peut être saisie ou remplacée, mais elle est masquée après enregistrement ; l’interface n’expose qu’un indice non sensible permettant d’identifier la source.
4. Elle montre l’heure de dernière tentative et de dernière réussite.
5. Une alerte rappelle que la synchronisation iCal n’est pas instantanée.
6. Une erreur fournit une action de nouvelle tentative et une instruction exploitable, sans détail sensible.

## 6. Wireframes textuels

### 6.1 Accueil — écran large

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Chez Nours       Le logement  Cauterets  Infos      [Disponibilités]│
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  [Photo principale / contenu réel]   Une parenthèse à Cauterets     │
│                                      [Texte réel TODO]               │
│                                      [Voir les disponibilités]       │
│                                                                      │
├──────────────────────────────────────────────────────────────────────┤
│ [Arrivée] [Départ] [Voyageurs]                  [Rechercher]          │
├──────────────────────────────────────────────────────────────────────┤
│ Galerie réelle │ Le duplex │ Équipements │ Cauterets │ Infos         │
├──────────────────────────────────────────────────────────────────────┤
│ Pied de page, légal, contact, accès propriétaire                     │
└──────────────────────────────────────────────────────────────────────┘
```

### 6.2 Accueil — mobile

```text
┌────────────────────────────┐
│ Chez Nours          [Menu] │
├────────────────────────────┤
│ [Photo réelle]             │
│ Une parenthèse à Cauterets │
│ [Texte réel TODO]          │
│ [Voir les disponibilités]  │
├────────────────────────────┤
│ Arrivée                    │
│ Départ                     │
│ Voyageurs                  │
│ [Rechercher]               │
├────────────────────────────┤
│ Sections de contenu        │
└────────────────────────────┘
```

### 6.3 Disponibilités et devis — écran large

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Étape 1 Dates  ───  Étape 2 Coordonnées  ───  Étape 3 Paiement      │
├───────────────────────────────────┬──────────────────────────────────┤
│ Calendrier sur 2 mois             │ Votre séjour                    │
│ [indisponible : motif accessible] │ Dates / nuits / voyageurs       │
│                                   │ Hébergement        [configuré]   │
│                                   │ Frais              [configuré]   │
│                                   │ Total              [calculé]    │
│                                   │ [Continuer]                      │
└───────────────────────────────────┴──────────────────────────────────┘
```

Sur mobile, le calendrier utilise un mois, le résumé devient une section repliable et le bouton principal reste dans le flux normal avec une zone tactile d’au moins 44 × 44 px.

### 6.4 Tableau de bord propriétaire — écran large

```text
┌──────────────┬───────────────────────────────────────────────────────┐
│ Chez Nours   │ Tableau de bord                  [Propriétaire ▾]    │
│ Tableau      ├───────────────────────────────────────────────────────┤
│ Calendrier   │ [Arrivées] [Départs] [Alertes de synchronisation]    │
│ Réservations │                                                       │
│ Disponibilité│ Calendrier synthétique                               │
│ Synchro      │ [Direct] [Airbnb] [Booking] [Blocage] [Verrou]       │
│              │ Prochaines réservations                              │
└──────────────┴───────────────────────────────────────────────────────┘
```

Sur mobile, le bandeau résume d’abord les alertes et événements du jour ; le calendrier passe en liste chronologique accessible. Les actions secondaires sont regroupées, sans geste tactile obligatoire.

## 7. Composants partagés

- `SiteHeader`, `PublicNavigation`, `AdminNavigation`, `SiteFooter`.
- `PropertyHero`, `ContentSection`, `MediaGallery`, `AmenitiesList`.
- `DateRangePicker`, `GuestSelector`, `AvailabilityLegend`.
- `QuoteBreakdown`, `BookingStepper`, `ContactForm`, `HoldCountdown`.
- `StatusBadge`, `OriginBadge`, `ReservationSummary`, `BookingTimeline`.
- `CalendarMonth`, `CalendarList`, `CalendarEntry`, `ManualBlockForm`.
- `SyncHealthCard`, `LastSyncNotice`, `AlertBanner`.
- `LoadingSkeleton`, `EmptyState`, `InlineError`, `ErrorSummary`, `ConfirmationPanel`.
- `LegalConsent`, `SecureLinkError`.

Chaque composant métier reçoit un identifiant de logement, même si l’interface du MVP n’en expose qu’un.

## 8. États obligatoires

| Contexte | Chargement | Vide | Erreur/récupération |
|---|---|---|---|
| Contenus publics | Squelette stable sans saut majeur | Section non publiée | Message discret et contenu essentiel conservé |
| Disponibilités | Calendrier désactivé + libellé | Aucune date ouverte : explication, pas de faux CTA | Réessayer ; ne jamais supposer les dates libres |
| Devis | Résumé en calcul | Sans dates : invitation à les choisir | Conserver la saisie, expliquer règle ou indisponibilité |
| Création du verrou | Bouton occupé et non répétable | Sans objet | Libérer tout verrou partiel et permettre de réessayer |
| Retour paiement | « Vérification du paiement » avec polling du verrou | Sans objet | Différencier refusé, abandonné, expiré, en attente et erreur technique ; arrêter le polling à l’état terminal |
| Réservation sécurisée | Vérification du lien | Sans objet | Message générique pour lien invalide/expiré/révoqué |
| Calendrier admin | Squelette + plage annoncée | « Aucune réservation » avec action de blocage | Bannière persistante ; aucune donnée périmée présentée comme fraîche |
| Synchronisation iCal | Statut « en cours » | « Jamais synchronisé » | Dernière réussite conservée, erreur datée, action de relance |

## 9. Accessibilité et responsive

- Cible minimale : WCAG 2.2 niveau AA.
- Ordre des titres cohérent, repères `header`, `nav`, `main`, `footer` et lien d’évitement.
- Navigation et réservation réalisables intégralement au clavier, focus toujours visible.
- Calendrier utilisable comme grille au clavier et accompagné d’une alternative textuelle/liste sur mobile.
- Noms accessibles explicites pour dates indisponibles, navigation entre mois, menu et icônes.
- Erreurs regroupées en tête de formulaire, associées aux champs et annoncées avec une zone appropriée.
- Contraste d’au moins 4,5:1 pour le texte courant et 3:1 pour grands textes et composants.
- Informations de statut distinguées par texte ou icône en plus de la couleur.
- Respect de `prefers-reduced-motion`; aucun compte à rebours animé en continu.
- Cibles tactiles d’au moins 44 × 44 px et absence de défilement horizontal à 320 px.
- Images avec alternative utile ou `alt=""` si décoratives ; galerie contrôlable sans glissement obligatoire.
- Le minuteur de verrou annonce l’échéance au début, à cinq minutes et à expiration, sans annoncer chaque seconde.

## 10. Contenus et paramètres à fournir

Ces absences ne bloquent pas la construction des composants, mais bloquent la publication d’une expérience commerciale complète.

- `TODO contenu` : description courte et longue du logement.
- `TODO contenu` : photos réelles, légendes, droits d’utilisation et ordre de galerie.
- `TODO contenu` : capacité, couchages, pièces, équipements et accessibilité du logement.
- `TODO contenu` : adresse publique/zone affichable, accès et informations d’arrivée.
- `TODO contenu` : règlement intérieur et informations pratiques.
- `TODO contenu` : recommandations concernant Cauterets.
- `TODO métier` : prix, variations éventuelles, frais, taxes et durée minimale.
- `TODO métier` : politique d’annulation et de remboursement.
- `TODO métier` : coordonnées publiques et mentions légales.
- `TODO métier` : durée de validité du lien sécurisé et actions autorisées au voyageur.

Le front doit afficher uniquement des données configurées ; aucun lorem ipsum, faux tarif ou équipement présumé ne doit être publié.
Pour le MVP, ces contenus sont fournis au projet, relus puis intégrés au build/déploiement ; aucune interface d’édition dans `/admin` n’est prévue.

## 11. Critères d’acceptation UI

- [ ] La page « bientôt disponible » n’apparaît plus dans le parcours public du MVP après bascule, mais reste inchangée avant cette bascule.
- [ ] Les pages publiques rendent compréhensibles le logement, sa localisation et l’accès aux disponibilités avec du contenu réel validé.
- [ ] Un voyageur réalise le parcours accueil → dates → devis → coordonnées → Stripe → confirmation sans créer de compte.
- [ ] Le retour Stripe déclenche le polling de l’état serveur du verrou et la réservation n’est jamais présentée comme confirmée avant le passage serveur à `confirmed`.
- [ ] Le verrou de 30 minutes, son échéance et son expiration sont visibles et accessibles.
- [ ] Les nuits indisponibles ne peuvent pas être sélectionnées et sont identifiables sans la couleur seule.
- [ ] Un changement de disponibilité ou de prix conserve la saisie et demande une validation explicite.
- [ ] Le lien sécurisé permet de consulter une réservation sans révéler d’information pour un jeton invalide.
- [ ] L’espace propriétaire est inaccessible sans authentification et visuellement distinct du site public.
- [ ] Le calendrier propriétaire distingue chaque origine et expose la fraîcheur des synchronisations iCal.
- [ ] Un blocage manuel conflictuel ne peut pas écraser silencieusement une réservation ou un verrou.
- [ ] Tous les états listés en section 8 sont implémentés et testables.
- [ ] Les parcours principaux fonctionnent à 320 px, 768 px et 1280 px, au clavier seul et avec réduction des animations.
- [ ] Aucun tarif, politique, équipement, photo ou texte absent n’est inventé dans l’interface publiée.
- [ ] Les composants métier acceptent un identifiant de logement pour préserver l’extension future.

## 12. Matrice de traçabilité du cadrage

| Exigence confirmée | Couverture documentaire |
|---|---|
| Site public et espace propriétaire | Sections 2, 3, 4, 5 et 6 |
| Un logement, extension future | Sections 1, 3, 7 et 11 |
| Voyageur sans compte | Sections 2, 4.3, 4.4 et 11 |
| Pages de contenu, gérées au build/déploiement | Sections 1, 2, 4.1 et 10 |
| Disponibilités et réservation instantanée | Sections 4.2, 4.3 et 8 |
| Paiement intégral Stripe Checkout | Sections 4.3 et 11 |
| Verrou de 30 minutes | Sections 4.3, 8, 9 et 11 |
| Lien sécurisé par email | Sections 4.4, 8 et 11 |
| iCal Airbnb/Booking avec latence | Sections 1, 5.2, 5.3, 8 et 11 |
| Français au lancement | En-tête du document et libellés des parcours |
| Remplacement de la landing au lancement | Sections 1 et 11 |

## 13. Vérification du livrable

Vérification documentaire reproductible :

```sh
test -f docs/design-mvp.md
rg -n "Site public|espace propriétaire|sans compte|Stripe Checkout|30 minutes|lien sécurisé|iCal|TODO contenu|Critères d.acceptation|Matrice de traçabilité" docs/design-mvp.md
git diff --check -- docs/design-mvp.md
```

La revue est acceptée lorsque chaque ligne de la matrice de traçabilité pointe vers une section existante, que chaque `TODO` correspond à une donnée réellement non fournie et qu’aucun fichier applicatif n’a été modifié par cette tâche.
