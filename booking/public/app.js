import { GUEST_BOOKING_COPY } from "./guest-booking-copy.js";

// Meteoblue uses a different set of codes for daily and hourly forecasts.
const DAILY_WEATHER_ICONS = {
  1: "Sunny", 2: "Sunny", 3: "Cloudy", 4: "Cloudy", 5: "Fog",
  6: "Rain", 7: "Rain", 8: "Storm", 9: "Snow", 10: "Snow", 11: "Mixed",
  12: "Rain", 13: "Snow", 14: "Rain", 15: "Snow", 16: "Rain", 17: "Snow",
  20: "Cloudy", 21: "Storm", 22: "Storm", 23: "Storm", 24: "Storm", 25: "Storm",
};

export const API_ROUTES = Object.freeze({
  startOtp: "/api/v1/auth/customer/otp/start",
  latestDemoMail: "/__test/mail/latest",
  verifyOtp: "/api/v1/auth/customer/otp/complete",
  ownerPassword: "/api/v1/auth/owner/password",
  logout: "/api/v1/auth/customer/logout",
  availability: "/api/v1/availability",
  quote: "/api/v1/quotes",
  demoFlows: "/__test/checkout/flows",
  ownerMfa: "/owner/mfa/verify",
  ownerOperations: "/api/v1/owner/operations",
  ownerBookingDeposit: "/api/v1/owner/booking-deposit",
  ownerCalendar: "/api/v1/owner/calendar",
  ownerContinuityExport: "/api/v1/owner/continuity/export",
  ownerBeds24Status: "/api/v1/owner/beds24/status",
  ownerBeds24Sync: "/api/v1/owner/beds24/sync",
  reservationHistory: "/api/v1/me/reservations",
  stayGuide: (id, locale) => `/api/v1/me/reservations/${encodeURIComponent(id)}/guide?locale=${encodeURIComponent(locale)}`,
  stayWeather: (id) => `/api/v1/me/reservations/${encodeURIComponent(id)}/weather`,
  customerPoliceForms: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/police-forms`,
  financialDocuments: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/financial-documents`,
  stayRequests: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/requests`,
  acceptCancellation: (reservationId, id) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/requests/${encodeURIComponent(id)}/accept`,
  ownerStayRequests: "/api/v1/owner/stay-requests",
  ownerCancellation: (id) => `/api/v1/owner/stay-requests/${encodeURIComponent(id)}/cancellation`,

  ownerWelcome: "/api/v1/owner/content/welcome",
  ownerWelcomePublish: "/api/v1/owner/content/welcome/publish",
  ownerWelcomeRollback: "/api/v1/owner/content/welcome/rollback",
  documentSpecimen: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/documents/specimen`,
  customerWelcome: (reservationId, locale, demoRelease = false) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/welcome?locale=${encodeURIComponent(locale)}${demoRelease ? '&demoState=released' : ''}`,
});

export const COPY = Object.freeze({
  fr: {
    ownerDepositTitle: "Caution des réservations directes", ownerDepositAmount: "Montant en euros",
    ownerDepositSmoobu: "Le montant est configuré dans Smoobu.",
    ownerDepositHelp: "Saisissez 0 pour désactiver la caution. Ce réglage s’applique aux nouveaux paiements directs.",
    ownerDepositSave: "Enregistrer la caution", ownerDepositSaving: "Enregistrement…", ownerDepositSaved: "Caution enregistrée.",
    ownerDepositError: "Impossible d’enregistrer la caution.", ownerDepositReauth: "Reconnectez-vous à l’espace propriétaire pour enregistrer la caution.",
    skip: "Aller au contenu", demoTitle: "Démo locale", demoBody: "Données synthétiques uniquement. Aucune disponibilité, aucun paiement et aucun envoi réel.",
    brandHomeLabel: "Chez Nours — accueil", titleHome: "Chez Nours — accueil", titleSignin: "Chez Nours — accès au séjour", titleAccount: "Chez Nours — mon séjour", titleAvailability: "Chez Nours — disponibilités exemple", titleBooking: "Chez Nours — informations du séjour", titleCheckout: "Chez Nours — simulation de paiement", titleError: "Chez Nours — erreur d’accès",
    primaryNav: "Navigation principale", language: "Langue", navHome: "Accueil", navAvailability: "Disponibilités", navAccount: "Mon séjour", titleOwner: "Chez Nours — espace propriétaire", ownerDemoHint: "Démo locale : ouvrez owner.chez-nours.localhost, utilisez owner.chez-nours@example.com, puis lancez npm run demo:owner-password et npm run demo:owner-totp dans le terminal.", ownerPasswordTitle: "Connexion propriétaire", ownerPasswordHelp: "Connectez-vous avec votre mot de passe, puis confirmez avec votre code TOTP.", ownerPasswordLabel: "Mot de passe", ownerPasswordAction: "Continuer vers le code TOTP", ownerPasswordChecking: "Vérification…", ownerPasswordError: "Identifiants incorrects ou connexion indisponible.", ownerMfaTitle: "Vérification propriétaire", ownerMfaHelp: "Saisissez le code TOTP de l’outil local. Il s’agit d’un compte de démonstration.", ownerMfaLabel: "Code TOTP à six chiffres", ownerMfaAction: "Vérifier et ouvrir les opérations", ownerMfaChecking: "Vérification…", ownerMfaError: "Code invalide ou vérification indisponible.", ownerMark: "Espace propriétaire · revue", ownerTitle: "Vue des opérations", ownerDescription: "Données synthétiques en lecture seule. Aucun inventaire ni état de canal ne sera modifié.", ownerAlertTitle: "Alerte à traiter", ownerAlertSeverity: "Prioritaire", ownerAlertBody: "Les données de canal d’exemple sont périmées. Réconciliez les disponibilités avant toute réservation.", ownerChannelTitle: "Santé des canaux", ownerChannelStale: "Synchronisation en retard", ownerChannelAge: "Dernière synchronisation : {minutes} min · intervalle attendu : {interval} min", ownerReservationsTitle: "Réservations confirmées", ownerHoldsTitle: "Holds de démonstration", ownerNoGuestData: "Aucun nom, e-mail ou détail de paiement n’est inclus dans cet écran.", ownerSource: "Jeu de données local uniquement", ownerStateConfirmed: "Confirmée", ownerStateActive: "Active", ownerStateExpired: "Expirée", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 voyageur", ownerGuestCountOther: "{count} voyageurs", ownerBackHome: "Retour à l’accueil", ownerWelcomeSectionTitle: "Message d’accueil", ownerWelcomeDescription: "Contenu destiné aux voyageurs. Le brouillon reste dans cet onglet; les versions publiées sont conservées sur le serveur local. Rien n’est publié sur le site public.", ownerWelcomeVersionLabel: "Version {version} · {status}{draft}", ownerWelcomePublished: "publiée en simulation locale", ownerWelcomeEdited: " · modifications non publiées", ownerWelcomeDemoMark: "Aperçu fictif · non publié", ownerWelcomeLocaleFr: "Français", ownerWelcomeLocaleEn: "Anglais", ownerWelcomeLocaleEs: "Espagnol", ownerWelcomeTitleLabel: "Titre", ownerWelcomeBodyLabel: "Message", ownerWelcomePreviewTitle: "Aperçu", ownerWelcomePreviewLocale: "Langue de l’aperçu", ownerWelcomePublish: "Simuler la publication", ownerWelcomeRollback: "Simuler le retour à la version précédente", ownerWelcomeRollbackUnavailable: "Aucune version antérieure disponible.", ownerWelcomeValidationError: "Renseignez un titre et un message dans les trois langues avant de publier.", ownerWelcomePublishSuccess: "La version {version} a été enregistrée sur le serveur local; elle n’est pas publique.", ownerWelcomeRollbackSuccess: "Nouvelle version {version} créée à partir de la version {source}.", ownerWelcomeHistoryTitle: "Historique des versions", ownerWelcomeHistoryItem: "Version {version} · {date}{source}", ownerWelcomeHistorySource: " · copie de la version {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Une autre modification a été enregistrée. L’historique a été actualisé; votre brouillon est conservé. Vérifiez les versions avant de réessayer.", ownerWelcomeSaveFailed: "Impossible d’enregistrer cette version. Votre brouillon est conservé dans cet onglet.", ownerWelcomeHistoryLoadFailed: "Impossible de charger l’historique des versions.", ownerWelcomeVersionConflictRefreshFailed: "Une autre modification existe, mais l’historique n’a pas pu être actualisé. Votre brouillon est conservé.", ownerWelcomeFreshAuthRequired: "La vérification récente a expiré. Reconnectez-vous pour publier ou restaurer une version.", ownerWelcomeReauthAction: "Se reconnecter",
    heroLead: "Une maison de montagne à découvrir avec clarté, puis un séjour à retrouver en toute simplicité.", heroAction: "Accéder à mon séjour", datesAction: "Voir les dates exemples",
    reservationReference: "Référence de réservation", stayRequestIntro: "Demandez une modification ou une annulation. Votre réservation reste en vigueur jusqu’à confirmation.", stayRequestLoading: "Chargement des demandes…", stayRequestUnavailable: "Le suivi des demandes est temporairement indisponible.", stayRequestSignin: "Se reconnecter", stayRequestSession: "Reconnectez-vous pour envoyer votre demande.", stayRequestRequired: "Décrivez votre demande.", stayRequestRequested: "Reçue", stayRequestInReview: "En cours d’examen", stayRequestApproved: "Approuvée", stayRequestRejected: "Refusée", stayRequestCompleted: "Traitée",
    stayRequestSmoobuSent: "Votre hôte a reçu votre demande dans la conversation de la réservation.", stayRequestSmoobuReview: "L’envoi à votre hôte reste à vérifier. Vous pouvez faire le suivi à contact@chez-nours.com.", stayRequestAlreadyOpen: "Cette demande est déjà enregistrée pour cette réservation.",
    cancellationAccept: "Confirmer l’annulation", cancellationPrompt: "Confirmer l’annulation de cette réservation ?", cancellationOffer: "Remboursement proposé : {amount}.", cancellationRefundPending: "Remboursement à traiter : {amount}.", cancellationConfirmed: "Réservation {id} annulée.", cancellationReview: "L’annulation de la réservation {id} est en cours de vérification.", cancellationEmailReview: "L’envoi de l’e-mail de confirmation reste à vérifier.", cancellationHistoryTitle: "Historique des annulations",
    stayGuideTitle: "Livret d’accueil", stayGuideLoading: "Chargement du livret…", stayGuideUnavailable: "Le livret est temporairement indisponible.",
    stayGuideDownload: "Téléchargez votre livret d'accueil personnalisé.",
    stayWeatherTitle: "Météo à Cauterets",
    weatherPreviewLabel: "Séjour de démonstration",
    stayWeatherLoading: "Chargement des prévisions…",
    stayWeatherUnavailable: "Les prévisions sur cette page sont indisponibles pour le moment.",
    stayWeatherOutsideRange: "Les prévisions pour vos dates seront disponibles à l’approche du séjour.",
    stayWeatherLink: "Voir les prévisions sur Meteoblue",
    stayWeatherDay: "Jour",
    stayWeatherTemperature: "Min./max. (°C)",
    stayWeatherPrecipitation: "Précipitations",
    stayWeatherPrecipitationShort: "Précip.",
    weatherIconSunny: "Ensoleillé", weatherIconCloudy: "Nuageux", weatherIconFog: "Brouillard",
    weatherIconRain: "Pluie ou averses", weatherIconSnow: "Neige", weatherIconMixed: "Pluie et neige",
    weatherIconStorm: "Risque d’orages", weatherIconPrecipitation: "Précipitations possibles",
    stayHours: "Arrivée à partir de 16 h · Départ au plus tard à 10 h",
    arrivalAccessTitle: "Accès à l’appartement",
    arrivalSkiLockerTitle: "Casier à skis",
    arrivalUnlockLink: "Voir les instructions d’ouverture",
    keyLockboxCodeLabel: "Code boîte à clefs",
    buildingEntranceCodeLabel: "Code d’entrée de l’immeuble",
    wifiNetworkLabel: "Réseau Wi-Fi",
    wifiPasswordLabel: "Mot de passe Wi-Fi",
    skiLockerNumberLabel: "Numéro du casier à skis",
    skiLockerCodeLabel: "Code du casier à skis",
    flatAddressLabel: "Adresse de l’appartement",
    skiLockerAddressLabel: "Adresse du casier à skis",
    igloohomeInstructions: "Saisissez le code, puis appuyez sur l’icône de cadenas pour déverrouiller la boîte à clés.",
    airbnbReference: "Référence Airbnb", privateStayLinkRequired: "Ouvrez le lien privé reçu avec votre réservation. Si le lien a expiré, contactez votre hôte.",
    airbnbContactIntro: "Une question ? Contactez-nous via la",
    airbnbContactMessaging: "messagerie Airbnb",
    airbnbContactOr: "ou",
    stayGuideLivingAlt: "Illustration du livret représentant le salon de Chez Nours.", stayGuideWinterAlt: "Illustration du livret montrant un ours en écharpe dans un village enneigé.",
    "galleryTitle": "Le duplex en photos",
    "tourTitle": "Une visite en vidéo",
    "tourDescription": "Visite complète du duplex : le salon, la cuisine, les chambres et la salle de bains. Vidéo sans son, 3 min 17.",
    "tourLink": "Ouvrir la vidéo (MP4)",
    "living-room-alt": "Le salon avec son canapé, ses fauteuils et ses tables basses en bois.",
    "salon-canape-alt": "Canapé et tables basses près des fenêtres du salon.",
    "salon-canape-caption": "Le coin canapé",
    "salon-decoration-alt": "Coussins sur le canapé sous deux illustrations encadrées.",
    "salon-decoration-caption": "Les détails du salon",
    "cuisine-alt": "Cuisine ouverte et table dressée à côté de l’escalier blanc.",
    "cuisine-caption": "La cuisine",
    "cuisine-repas-alt": "Table à manger entre le plan de travail et l’escalier.",
    "cuisine-repas-caption": "Le coin repas",
    "chambre-alt": "Lit double et cheminée au manteau terracotta.",
    "chambre-caption": "La chambre principale",
    "chambre-fenetres-alt": "Deux fauteuils près des fenêtres, au pied du lit.",
    "chambre-fenetres-caption": "La chambre côté fenêtres",
    "chambre-lit-alt": "Lit double avec des serviettes pliées et deux liseuses.",
    "chambre-lit-caption": "Le lit double",
    "chambre-cheminee-alt": "Cheminée sous un miroir rond, à côté d’un fauteuil.",
    "chambre-cheminee-caption": "La cheminée de la chambre",
    "enfants-lits-alt": "Deux lits superposés dans une structure en bois et rouge.",
    "enfants-lits-caption": "La chambre des enfants",
    "enfants-lit-haut-alt": "Lit du haut sous les poutres du plafond.",
    "enfants-lit-haut-caption": "Le couchage du haut",
    "salle-de-bains-alt": "Lavabo sur un meuble en bois sous un miroir rond lumineux.",
    "salle-de-bains-caption": "La salle de bains",
    "facade-alt": "Façade aux volets bleus et balcons en fer forgé, vue depuis la rue.",
    "facade-caption": "La façade",
    "divers-echecs-alt": "Échiquier sur une table basse du salon.",
    "divers-echecs-caption": "Le jeu d’échecs",
    "divers-cafe-alt": "Machine à café et bouilloire devant la crédence à motifs.",
    "divers-cafe-caption": "Le coin café",
    "divers-bibliotheque-alt": "Livres rangés sur une étagère en bois.",
    "divers-bibliotheque-caption": "La bibliothèque",
    evidenceMark: "Cette première tranche", evidenceTitle: "L’accueil avant les promesses", evidenceBody: "Cette démonstration valide l’accès au compte et l’exploration du calendrier. Les faits, disponibilités et tarifs réels restent à fournir.",
    evidenceIdentity: "Identité", evidenceIdentityValue: "Mot de passe inutile", evidenceLanguages: "Langues", evidenceData: "Données", evidenceDataValue: "Synthétiques et locales",
    bookingDetailsAction: "Saisir les informations du séjour", bookingStepMark: "Étape suivante · exemple local", bookingTitle: "Informations du séjour", bookingIntro: "Indiquez votre prénom, votre nom et votre adresse e-mail, puis le nombre de voyageurs et votre nationalité. Le téléphone est facultatif.", bookingDemoPrivacy: "Démo Stripe uniquement : utilisez une adresse fictive @example.com. Elle est conservée localement pour relier le paiement vérifié à l’accès au séjour; noms, nationalité et téléphone restent dans cet onglet.", bookingPartyTitle: "Voyageurs et nationalité", travellerCountLabel: "Nombre de voyageurs", bookerNationalityLabel: "Nationalité de la personne qui réserve", nationalityChoose: "Choisir une nationalité", nationalityFrance: "France", nationalitySpain: "Espagne", nationalityOther: "Autre nationalité…", nationalityOtherLabel: "Préciser la nationalité", travellerNamesRule: "Si la personne qui réserve n’est pas française, le nom de chaque voyageur est demandé.", travellerNamesTitle: "Nom des voyageurs", travellerNameLabel: "Nom complet du voyageur {number}", travellerCountNeed: "Indiquez le nombre total de voyageurs.", travellerCountOne: "1 voyageur au total", travellerCountOther: "{count} voyageurs au total", capacityPending: "La capacité exacte du logement reste à confirmer avant toute réservation réelle.", termsTitle: "Conditions à consulter", cancellationTitle: "Annulation et remboursement", cancellationPending: "La politique approuvée sera affichée ici avant le paiement.", houseRulesTitle: "Règles de la maison", houseRulesPending: "Les règles validées seront consultables ici avant le paiement.", paymentUnavailable: "Paiement indisponible dans cette démonstration", demoCheckoutAction: "Continuer vers la simulation locale", demoCheckoutMark: "Parcours local uniquement", demoCheckoutTitle: "Simulation de paiement", demoCheckoutIntro: "Cette maquette ne crée aucune session Stripe et ne débite aucun paiement.", demoOnlyLabel: "Simulation locale · aucun paiement", demoCheckoutStateTitle: "État de la simulation", demoCheckoutOpen: "Le checkout simulé est prêt. Aucune donnée de contact n’a été envoyée.", demoCheckoutReturnedPending: "Retour navigateur reçu. Le serveur signale toujours « en attente »; aucune réservation n’est confirmée.", demoCheckoutSuccess: "Le serveur a enregistré un événement de réussite simulé. Aucune réservation ni aucun paiement réel n’existent.", demoCheckoutFailure: "Le serveur a enregistré un échec simulé. Aucune réservation n’a été créée.", demoCheckoutExpired: "Le hold de démonstration a expiré. Aucune réservation n’a été créée.", demoCheckoutNoBooking: "Aucune réservation réelle n’est créée, même après un succès simulé.", demoReturnAction: "Revenir sans événement de paiement", demoSuccessAction: "Simuler un événement de réussite", demoFailureAction: "Simuler un événement d’échec", demoCheckStatus: "Vérifier l’état côté serveur", demoBackToDetails: "Revenir aux informations", demoHoldExpires: "Le hold de démonstration expire à", demoDatesUnavailable: "Ces dates ne sont plus ouvertes dans le calendrier de démonstration. Choisissez une autre période.", demoUnavailable: "La simulation locale n’est pas disponible. Réessayez.", backToDates: "Retour au calendrier", bookingSummaryTitle: "Votre sélection",
    bookerDetailsTitle: "Informations du réservant", bookerFirstNameLabel: "Prénom", bookerLastNameLabel: "Nom", bookerEmailLabel: "Adresse e-mail", bookerPhoneLabel: "Téléphone · facultatif", travellersSectionTitle: "Voyageurs",
    accountMark: "Espace voyageur", signinTitle: "Retrouver votre séjour", signinLead: "Recevez un code à usage unique. Aucun mot de passe à mémoriser.",
    policeFormsMark: "Formalités du séjour", policeFormsTitle: "État des voyageurs", policeFormsComplete: "Toutes les formalités requises sont validées.", policeFormsPending: "{validated} sur {required} formalités sont validées. Les informations d’accès restent protégées.", policeFormItem: "Voyageur {index} · {status}", policeFormValidated: "Validé", policeFormSubmitted: "À vérifier", policeFormMissing: "À renseigner", financialDocumentsMark: "Documents financiers", financialDocumentsTitle: "État des documents", financialDocumentAvailable: "Disponible", financialDocumentNotConfigured: "En attente de configuration", financialDocumentDisabled: "Désactivé jusqu’à validation fiscale", stayRequestsMark: "Demandes liées au séjour", stayRequestKindLabel: "Type de demande", stayRequestModification: "Modification", stayRequestCancellation: "Annulation", stayRequestMessageLabel: "Votre demande", stayRequestSubmit: "Envoyer la demande", stayRequestSent: "Demande envoyée.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "Aucune demande pour ce séjour.",
    trustNote: "Le code ne confirme ni paiement ni réservation. Il ouvre uniquement les données autorisées de ce compte synthétique.",
    emailTitle: "Recevoir un code", emailLabel: "Adresse e-mail", emailAction: "Envoyer le code", emailSending: "Envoi en cours…",
    backEmail: "Modifier l’adresse", otpTitle: "Saisir le code", otpHelp: "Saisissez les six chiffres reçus. Le message reste volontairement générique.", otpLabel: "Code à six chiffres", otpAction: "Ouvrir mon séjour", otpChecking: "Vérification…", resend: "Renvoyer un code",
    localDemoTitle: "Outil local uniquement", localDemoBody: "Révèle le code synthétique du puits de test. Cette fonction n’existe pas en production.", revealCode: "Révéler le code synthétique",
    accountTitle: "Vos séjours", accountHistoryTitle: "Réservations associées à votre compte", accountHistoryLoading: "Chargement de vos séjours…", accountHistoryEmpty: "Aucune réservation n’est associée à ce compte.", accountHistoryItem: "Séjour du {arrival} au {departure} · {total}", logout: "Se déconnecter", accountLoading: "Chargement de votre réservation…", syntheticFixture: "Réservation synthétique locale", stayHeading: "Détails du séjour sélectionné",
    arrival: "Arrivée", departure: "Départ", specimenTotal: "Total de spécimen", boundaryTitle: "À propos de ce document", boundaryBody: "Aucune facture, instruction d’accès, disponibilité ou action de paiement n’est disponible dans ce document.", stayResourcesTitle: "Préparer le séjour", welcomeGuideMark: "Guide de séjour", welcomeGuideTitle: "Les repères utiles, au même endroit", welcomeGuideBody: "Relisez votre confirmation et gardez le portail à portée de main. Les informations vérifiées sur le logement seront ajoutées ici.", arrivalDetailsMark: "Accès protégé", arrivalDetailsTitle: "Informations d’arrivée", arrivalDetailsStatus: "Protégées jusqu’à la fenêtre de mise à disposition", arrivalDetailsBody: "L’adresse précise et les instructions d’accès apparaîtront ici lorsque les conditions seront réunies, normalement 48 heures avant l’arrivée. Aucun code réel n’est inclus dans cette démonstration.", welcomeDemoLabel: "États de démonstration · aucun contenu réel", welcomeStateLabel: "État du guide de démonstration", welcomeStateLocked: "Protégé", welcomeStateReleased: "Disponible", welcomeStateOffline: "Copie hors ligne", welcomeReleasedStatus: "État disponible · simulation locale", welcomeOfflineStatus: "Copie hors ligne · spécimen local", welcomeLockedNote: "Les informations d’arrivée ne sont pas présentes dans la page tant que leur fenêtre de mise à disposition n’est pas atteinte.", welcomeReleasedNote: "État de démonstration uniquement. Les informations réelles ne sont pas chargées et aucun secret ne s’affiche.", welcomeOfflineNote: "Aucun fichier n’est créé ni conservé. Les copies hors ligne réelles pourront devenir obsolètes.", documentMark: "Documents", documentTitle: "Confirmation de séjour · spécimen", documentBody: "Spécimen synthétique, non émis. Ni facture ni reçu; ne prouve ni réservation ni paiement.", documentDetails: "Afficher le contenu du spécimen", documentReference: "Référence", documentDates: "Dates du séjour", documentAmount: "Total illustratif", documentNotice: "Données fictives · spécimen non émis · aucune preuve de réservation ou de paiement.", documentSpecimenAction: "Créer le spécimen de séjour", documentSpecimenWorking: "Création du spécimen…", documentSpecimenSuccess: "Spécimen {sequence} prêt. SHA-256 : {sha256}.", documentSpecimenError: "Impossible de créer ou de récupérer le spécimen. Réessayez.", documentSpecimenAccessError: "Spécimen indisponible ou accès non autorisé.", documentSpecimenInvalidLocale: "Langue de document non prise en charge.", documentSpecimenIdLabel: "Identifiant du document", documentSpecimenSequenceLabel: "Séquence", documentSpecimenLocaleLabel: "Langue du document", documentSpecimenHashLabel: "Empreinte SHA-256", documentSpecimenCreatedLabel: "Créé le", documentSpecimenDownload: "Télécharger le fichier HTML", documentSpecimenOpenPrint: "Ouvrir pour lire ou imprimer", documentSpecimenOpenHint: "Le document s’ouvrira dans un onglet isolé. Utilisez l’impression du navigateur si nécessaire.",
    cleaningAccommodation: "Hébergement", cleaningFee: "Frais de ménage",
    touristTax: "Taxe de séjour",
    bookingTermsTitle: "Conditions générales de vente",
    bookingTermsLoading: "Chargement des CGV…",
    bookingTermsRead: "Faites défiler le texte jusqu’à la fin pour pouvoir cocher la case.",
    bookingTermsEnd: "Vous pouvez maintenant cocher la case.",
    bookingTermsUnavailable: "Impossible de charger les conditions générales de vente.",
    bookingTermsRetry: "Réessayer",
    bookingTermsAccept: "J’ai lu et j’accepte les conditions générales de vente.",
    bookingTermsRequired: "Acceptez les conditions générales de vente pour continuer.",
    bookingTermsChanged: "Les conditions générales de vente ont changé. Consultez et acceptez la nouvelle version.",
    availabilityTitle: "Choisir les dates", availabilityIntro: "Consultez un calendrier d’exemple, puis examinez la forme d’un devis. Rien ici ne reflète l’inventaire ou les tarifs réels.", datesLabel: "Arrivée", departureLabel: "Départ", guestsLabel: "Voyageurs", availabilityAction: "Vérifier les dates exemples", availabilityFixture: "Calendrier synthétique · non réservable", available: "Exemple ouvert", unavailable: "Exemple fermé", calendarPrevious: "Mois précédent", calendarNext: "Mois suivant", calendarChooseArrival: "Sélectionnez votre date d’arrivée, puis votre date de départ.", calendarChooseDeparture: "Choisissez maintenant votre date de départ.", calendarSelected: "Dates sélectionnées", calendarGridLabel: "Calendrier des disponibilités exemples", selectedDatesUnavailable: "Cette sélection contient des nuits indiquées comme fermées dans le calendrier exemple.", quoteTitle: "Aperçu du devis", quoteStay: "Séjour sélectionné", quoteChooseDates: "Choisissez une arrivée et un départ pour voir le prix exemple.", quoteUpdating: "Mise à jour du prix exemple…", quoteUnavailable: "Cette période comprend des nuits fermées dans le calendrier exemple. Essayez d’autres dates.", quoteStayDetails: "Du {arrival} au {departure} · {nights} nuits", quoteAccommodation: "Hébergement · exemple uniquement", quoteFees: "Frais obligatoires · exemple uniquement", quoteTotal: "Total illustratif", quoteWarning: "Montants de maquette uniquement. Ce n’est ni un tarif, ni une offre, ni un devis payable.", bookingDisabled: "La réservation reste fermée tant que les disponibilités, tarifs et conditions réels ne sont pas configurés.", invalidDateRange: "Choisissez une date de départ postérieure à l’arrivée.", invalidGuests: "Saisissez au moins un voyageur.", noNights: "Aucune nuit à afficher pour cette période.",
    errorMark: "Accès au séjour", errorTitle: "Impossible d’ouvrir cette page", genericError: "Vérifiez votre code ou recommencez. Aucune information de compte n’est révélée.", retry: "Recommencer", footer: "Chez Nours · Cauterets",
    invalidEmail: "Saisissez une adresse e-mail valide.", invalidOtp: "Saisissez exactement six chiffres.", genericOtpSent: "Si ce compte est disponible, un code a été préparé.", genericVerifyError: "Le code est invalide, expiré ou déjà utilisé.", genericNetworkError: "La connexion locale a échoué. Réessayez.", demoUnavailable: "Le révélateur local n’est pas disponible.", demoCode: "Code synthétique : {code}", signedOut: "Vous êtes déconnecté.", sessionExpired: "Votre session n’est plus active. Demandez un nouveau code.", logoutUnconfirmed: "La déconnexion n’a pas pu être confirmée. Réessayez ou fermez ce navigateur pour protéger votre séjour.",
  },
  en: {
    ownerDepositTitle: "Direct booking security deposit", ownerDepositAmount: "Amount in euros",
    ownerDepositSmoobu: "Set the amount in Smoobu.",
    ownerDepositHelp: "Enter 0 to disable the deposit. This applies to new direct payments.",
    ownerDepositSave: "Save deposit", ownerDepositSaving: "Saving…", ownerDepositSaved: "Deposit saved.",
    ownerDepositError: "The deposit could not be saved.", ownerDepositReauth: "Sign in again to save the deposit.",
    skip: "Skip to content", demoTitle: "Local booking demo", demoBody: "Synthetic data only. No live availability, payment or message delivery.",
    brandHomeLabel: "Chez Nours — home", titleHome: "Chez Nours — home", titleSignin: "Chez Nours — stay sign-in", titleAccount: "Chez Nours — my stay", titleAvailability: "Chez Nours — example dates", titleBooking: "Chez Nours — stay details", titleCheckout: "Chez Nours — payment simulation", titleError: "Chez Nours — access error",
    primaryNav: "Primary navigation", language: "Language", navHome: "Home", navAvailability: "Availability", navAccount: "My stay", titleOwner: "Chez Nours — owner space", ownerDemoHint: "Local demo: open owner.chez-nours.localhost, use owner.chez-nours@example.com, then run npm run demo:owner-password and npm run demo:owner-totp in a terminal.", ownerPasswordTitle: "Owner sign in", ownerPasswordHelp: "Sign in with your password, then confirm with your TOTP code.", ownerPasswordLabel: "Password", ownerPasswordAction: "Continue to TOTP", ownerPasswordChecking: "Checking…", ownerPasswordError: "Incorrect credentials or sign-in unavailable.", ownerMfaTitle: "Owner verification", ownerMfaHelp: "Enter the TOTP code from the local tool. This is a demo account.", ownerMfaLabel: "Six-digit TOTP code", ownerMfaAction: "Verify and open operations", ownerMfaChecking: "Verifying…", ownerMfaError: "Invalid code or verification unavailable.", ownerMark: "Owner space · review", ownerTitle: "Operations overview", ownerDescription: "Synthetic, read-only data. No inventory or channel state will be changed.", ownerAlertTitle: "Alert to review", ownerAlertSeverity: "Priority", ownerAlertBody: "The sample channel data is stale. Reconcile availability before accepting bookings.", ownerChannelTitle: "Channel health", ownerChannelStale: "Synchronization is delayed", ownerChannelAge: "Last sync: {minutes} min · expected interval: {interval} min", ownerReservationsTitle: "Confirmed reservations", ownerHoldsTitle: "Demonstration holds", ownerNoGuestData: "No guest names, email addresses or payment details are included here.", ownerSource: "Local fixture only", ownerStateConfirmed: "Confirmed", ownerStateActive: "Active", ownerStateExpired: "Expired", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 traveller", ownerGuestCountOther: "{count} travellers", ownerBackHome: "Back to home", ownerWelcomeSectionTitle: "Welcome message", ownerWelcomeDescription: "Guest-facing content. Drafts stay in this tab; published versions persist on the local server. Nothing is published on the public site.", ownerWelcomeVersionLabel: "Version {version} · {status}{draft}", ownerWelcomePublished: "published in local simulation", ownerWelcomeEdited: " · unpublished edits", ownerWelcomeDemoMark: "Fictional preview · not published", ownerWelcomeLocaleFr: "French", ownerWelcomeLocaleEn: "English", ownerWelcomeLocaleEs: "Spanish", ownerWelcomeTitleLabel: "Title", ownerWelcomeBodyLabel: "Message", ownerWelcomePreviewTitle: "Preview", ownerWelcomePreviewLocale: "Preview language", ownerWelcomePublish: "Simulate publishing", ownerWelcomeRollback: "Simulate rollback to previous version", ownerWelcomeRollbackUnavailable: "No previous version is available.", ownerWelcomeValidationError: "Fill in a title and message in all three languages before publishing.", ownerWelcomePublishSuccess: "Version {version} saved on the local server; it is not public.", ownerWelcomeRollbackSuccess: "New version {version} created from version {source}.", ownerWelcomeHistoryTitle: "Version history", ownerWelcomeHistoryItem: "Version {version} · {date}{source}", ownerWelcomeHistorySource: " · copy of version {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Another change was saved. The history is refreshed; your draft is preserved. Review the versions before trying again.", ownerWelcomeSaveFailed: "This version could not be saved. Your draft is preserved in this tab.", ownerWelcomeHistoryLoadFailed: "The version history could not be loaded.", ownerWelcomeVersionConflictRefreshFailed: "A competing change exists, but history could not be refreshed. Your draft is preserved.", ownerWelcomeFreshAuthRequired: "Recent verification has expired. Sign in again to publish or restore a version.", ownerWelcomeReauthAction: "Sign in again",
    heroLead: "A mountain home to discover with clarity, then a stay to retrieve without friction.", heroAction: "Access my stay", datesAction: "Explore example dates",
    reservationReference: "Booking reference", stayRequestIntro: "Request a change or cancellation. Your booking stays in place until you receive confirmation.", stayRequestLoading: "Loading requests…", stayRequestUnavailable: "Request history is temporarily unavailable.", stayRequestSignin: "Sign in again", stayRequestSession: "Sign in again to send your request.", stayRequestRequired: "Describe your request.", stayRequestRequested: "Received", stayRequestInReview: "In review", stayRequestApproved: "Approved", stayRequestRejected: "Declined", stayRequestCompleted: "Completed",
    stayRequestSmoobuSent: "Your host received your request in the booking conversation.", stayRequestSmoobuReview: "Delivery to your host is still unverified. For an update, contact contact@chez-nours.com.", stayRequestAlreadyOpen: "This request has already been saved for this booking.",
    cancellationAccept: "Confirm cancellation", cancellationPrompt: "Cancel this booking?", cancellationOffer: "Proposed refund: {amount}.", cancellationRefundPending: "Refund pending: {amount}.", cancellationConfirmed: "Booking {id} cancelled.", cancellationReview: "Cancellation of booking {id} is being checked.", cancellationEmailReview: "Email delivery still needs to be checked.", cancellationHistoryTitle: "Cancellation history",
    stayGuideTitle: "Welcome guide", stayGuideLoading: "Loading the guide…", stayGuideUnavailable: "The guide is temporarily unavailable.",
    stayGuideDownload: "Download your personalized welcome guide.",
    stayWeatherTitle: "Weather in Cauterets",
    weatherPreviewLabel: "Demo stay",
    stayWeatherLoading: "Loading the forecast…",
    stayWeatherUnavailable: "The forecast is temporarily unavailable on this page.",
    stayWeatherOutsideRange: "The forecast for your dates will be available closer to your stay.",
    stayWeatherLink: "See the forecast on Meteoblue",
    stayWeatherDay: "Day",
    stayWeatherTemperature: "Low/high (°C)",
    stayWeatherPrecipitation: "Precipitation",
    stayWeatherPrecipitationShort: "Precip.",
    weatherIconSunny: "Sunny", weatherIconCloudy: "Cloudy", weatherIconFog: "Fog",
    weatherIconRain: "Rain or showers", weatherIconSnow: "Snow", weatherIconMixed: "Rain and snow",
    weatherIconStorm: "Chance of thunderstorms", weatherIconPrecipitation: "Possible precipitation",
    stayHours: "Check-in from 4 pm · Check-out by 10 am",
    arrivalAccessTitle: "Apartment access",
    arrivalSkiLockerTitle: "Ski locker",
    arrivalUnlockLink: "See the unlocking instructions",
    keyLockboxCodeLabel: "Key lockbox code",
    buildingEntranceCodeLabel: "Building entrance code",
    wifiNetworkLabel: "Wi-Fi network",
    wifiPasswordLabel: "Wi-Fi password",
    skiLockerNumberLabel: "Ski locker number",
    skiLockerCodeLabel: "Ski locker code",
    flatAddressLabel: "Apartment address",
    skiLockerAddressLabel: "Ski locker address",
    igloohomeInstructions: "Enter the PIN, then press the lock icon to unlock the key box.",
    airbnbReference: "Airbnb reference", privateStayLinkRequired: "Open the private link you received with your booking. If the link has expired, contact your host.",
    airbnbContactIntro: "Questions? Contact us via",
    airbnbContactMessaging: "Airbnb messaging",
    airbnbContactOr: "or",
    stayGuideLivingAlt: "Welcome booklet illustration of the Chez Nours living room.", stayGuideWinterAlt: "Welcome booklet illustration of a bear in a scarf in a snowy village.",
    "galleryTitle": "The duplex in photos",
    "tourTitle": "A video tour",
    "tourDescription": "Full tour of the duplex: living room, kitchen, bedrooms and bathroom. Silent video, 3 min 17.",
    "tourLink": "Open the video (MP4)",
    "living-room-alt": "The living room with its sofa, armchairs and wooden coffee tables.",
    "salon-canape-alt": "Sofa and coffee tables by the living room windows.",
    "salon-canape-caption": "The sofa corner",
    "salon-decoration-alt": "Sofa cushions beneath two framed illustrations.",
    "salon-decoration-caption": "Living room details",
    "cuisine-alt": "Open kitchen and a set table beside the white staircase.",
    "cuisine-caption": "The kitchen",
    "cuisine-repas-alt": "Dining table between the kitchen counter and the staircase.",
    "cuisine-repas-caption": "The dining area",
    "chambre-alt": "Double bed and fireplace with a terracotta surround.",
    "chambre-caption": "The main bedroom",
    "chambre-fenetres-alt": "Two armchairs by the windows at the foot of the bed.",
    "chambre-fenetres-caption": "Bedroom facing the windows",
    "chambre-lit-alt": "Double bed with folded towels and two reading lights.",
    "chambre-lit-caption": "The double bed",
    "chambre-cheminee-alt": "Fireplace beneath a round mirror beside an armchair.",
    "chambre-cheminee-caption": "The bedroom fireplace",
    "enfants-lits-alt": "Bunk beds in a wooden frame with red supports.",
    "enfants-lits-caption": "The children’s room",
    "enfants-lit-haut-alt": "Upper bunk beneath the ceiling beams.",
    "enfants-lit-haut-caption": "The upper bunk",
    "salle-de-bains-alt": "Washbasin on a wooden vanity beneath an illuminated round mirror.",
    "salle-de-bains-caption": "The bathroom",
    "facade-alt": "Street view of the façade with blue shutters and wrought-iron balconies.",
    "facade-caption": "The façade",
    "divers-echecs-alt": "Chessboard on a living room coffee table.",
    "divers-echecs-caption": "The chess set",
    "divers-cafe-alt": "Coffee machine and kettle against the patterned backsplash.",
    "divers-cafe-caption": "The coffee corner",
    "divers-bibliotheque-alt": "Books lined up on a wooden shelf.",
    "divers-bibliotheque-caption": "The bookshelf",
    evidenceMark: "This next slice", evidenceTitle: "A clearer way to explore", evidenceBody: "This demonstration adds a sample calendar and quote preview. Property facts, availability and rates still need to be supplied.",
    evidenceIdentity: "Identity", evidenceIdentityValue: "No password needed", evidenceLanguages: "Languages", evidenceData: "Data", evidenceDataValue: "Synthetic and local",
    bookingDetailsAction: "Enter stay details", bookingStepMark: "Next step · local example", bookingTitle: "Stay details", bookingIntro: "Enter your first and last name and email, then the number of travellers and your nationality. Phone is optional.", bookingDemoPrivacy: "Stripe demo only: use a fictional @example.com address. It is stored locally to link verified payment to stay access; names, nationality and phone stay in this tab.", bookingPartyTitle: "Travellers and nationality", travellerCountLabel: "Number of travellers", bookerNationalityLabel: "Booker's nationality", nationalityChoose: "Choose a nationality", nationalityFrance: "France", nationalitySpain: "Spain", nationalityOther: "Other nationality…", nationalityOtherLabel: "Specify nationality", travellerNamesRule: "If the booker is not French, the name of every traveller is required.", travellerNamesTitle: "Traveller names", travellerNameLabel: "Full name of traveller {number}", travellerCountNeed: "Enter the total number of travellers.", travellerCountOne: "1 traveller in total", travellerCountOther: "{count} travellers in total", capacityPending: "The flat's exact occupancy limit still needs confirmation before real bookings.", termsTitle: "Terms to review", cancellationTitle: "Cancellation and refunds", cancellationPending: "The approved policy will be shown here before payment.", houseRulesTitle: "House rules", houseRulesPending: "The approved rules will be available here before payment.", paymentUnavailable: "Payment is unavailable in this demonstration", demoCheckoutAction: "Continue to local simulation", demoCheckoutMark: "Local flow only", demoCheckoutTitle: "Payment simulation", demoCheckoutIntro: "This mockup creates no Stripe session and charges no payment.", demoOnlyLabel: "Local simulation · no payment", demoCheckoutStateTitle: "Simulation status", demoCheckoutOpen: "The simulated checkout is ready. No contact details were sent.", demoCheckoutReturnedPending: "Browser return received. The server still reports pending; no reservation is confirmed.", demoCheckoutSuccess: "The server recorded a simulated success event. No real payment or reservation exists.", demoCheckoutFailure: "The server recorded a simulated failure. No reservation was created.", demoCheckoutExpired: "The demonstration hold expired. No reservation was created.", demoCheckoutNoBooking: "No real reservation is created, even after a simulated success.", demoReturnAction: "Return without a payment event", demoSuccessAction: "Simulate a successful event", demoFailureAction: "Simulate a failed event", demoCheckStatus: "Check server status", demoBackToDetails: "Back to details", demoHoldExpires: "Demonstration hold expires at", demoDatesUnavailable: "These dates are no longer open in the sample calendar. Choose another stay.", demoUnavailable: "The local simulation is unavailable. Try again.", backToDates: "Back to calendar", bookingSummaryTitle: "Your selection",
    bookerDetailsTitle: "Booker information", bookerFirstNameLabel: "First name", bookerLastNameLabel: "Last name", bookerEmailLabel: "Email address", bookerPhoneLabel: "Phone · optional", travellersSectionTitle: "Travellers",
    accountMark: "Guest space", signinTitle: "Retrieve your stay", signinLead: "Receive a single-use code. There is no password to remember.",
    policeFormsMark: "Stay formalities", policeFormsTitle: "Traveller readiness", policeFormsComplete: "All required formalities are validated.", policeFormsPending: "{validated} of {required} formalities are validated. Access information remains protected.", policeFormItem: "Traveller {index} · {status}", policeFormValidated: "Validated", policeFormSubmitted: "Under review", policeFormMissing: "To complete", financialDocumentsMark: "Financial documents", financialDocumentsTitle: "Document status", financialDocumentAvailable: "Available", financialDocumentNotConfigured: "Awaiting configuration", financialDocumentDisabled: "Disabled pending tax review", stayRequestsMark: "Stay requests", stayRequestKindLabel: "Request type", stayRequestModification: "Modification", stayRequestCancellation: "Cancellation", stayRequestMessageLabel: "Your request", stayRequestSubmit: "Send request", stayRequestSent: "Request sent.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "No requests for this stay.",
    trustNote: "The code confirms neither payment nor booking. It only opens the records authorized for this synthetic account.",
    emailTitle: "Receive a code", emailLabel: "Email address", emailAction: "Send the code", emailSending: "Sending…",
    backEmail: "Change the address", otpTitle: "Enter the code", otpHelp: "Enter the six digits you received. The message intentionally remains generic.", otpLabel: "Six-digit code", otpAction: "Open my stay", otpChecking: "Checking…", resend: "Send another code",
    localDemoTitle: "Local tool only", localDemoBody: "Reveals the synthetic code from the test sink. This feature does not exist in production.", revealCode: "Reveal the synthetic code",
    accountTitle: "Your stays", accountHistoryTitle: "Reservations linked to your account", accountHistoryLoading: "Loading your stays…", accountHistoryEmpty: "No reservation is linked to this account.", accountHistoryItem: "Stay from {arrival} to {departure} · {total}", logout: "Sign out", accountLoading: "Loading your reservation…", syntheticFixture: "Local synthetic reservation", stayHeading: "Selected stay details",
    arrival: "Arrival", departure: "Departure", specimenTotal: "Specimen total", boundaryTitle: "About this document", boundaryBody: "No invoice, access instruction, availability or payment action is available in this document.", stayResourcesTitle: "Prepare for your stay", welcomeGuideMark: "Stay guide", welcomeGuideTitle: "Useful details, in one place", welcomeGuideBody: "Review your confirmation and keep the portal close at hand. Verified information about the flat will be added here.", arrivalDetailsMark: "Protected access", arrivalDetailsTitle: "Arrival information", arrivalDetailsStatus: "Protected until the release window", arrivalDetailsBody: "The exact address and access instructions will appear here when the stay conditions are met, normally 48 hours before arrival. This demonstration contains no real access code.", welcomeDemoLabel: "Demonstration states · no real content", welcomeStateLabel: "Demonstration guide state", welcomeStateLocked: "Locked", welcomeStateReleased: "Available", welcomeStateOffline: "Offline copy", welcomeReleasedStatus: "Available state · local simulation", welcomeOfflineStatus: "Offline copy · local specimen", welcomeLockedNote: "Arrival information is absent from the page until its release window is reached.", welcomeReleasedNote: "Demonstration state only. Real information is not loaded and no secret is shown.", welcomeOfflineNote: "No file is created or retained. Real offline copies may become outdated.", documentMark: "Documents", documentTitle: "Stay confirmation · specimen", documentBody: "Synthetic specimen, not issued. Not an invoice or receipt and not proof of a booking or payment.", documentDetails: "Show specimen contents", documentReference: "Reference", documentDates: "Stay dates", documentAmount: "Illustrative total", documentNotice: "Fictional data · specimen not issued · no proof of booking or payment.", documentSpecimenAction: "Create stay specimen", documentSpecimenWorking: "Creating specimen…", documentSpecimenSuccess: "Specimen {sequence} is ready. SHA-256: {sha256}.", documentSpecimenError: "Could not create or retrieve the specimen. Try again.", documentSpecimenAccessError: "Specimen unavailable or access not authorized.", documentSpecimenInvalidLocale: "This document language is not supported.", documentSpecimenIdLabel: "Document ID", documentSpecimenSequenceLabel: "Sequence", documentSpecimenLocaleLabel: "Document language", documentSpecimenHashLabel: "SHA-256 hash", documentSpecimenCreatedLabel: "Created", documentSpecimenDownload: "Download HTML file", documentSpecimenOpenPrint: "Open to read or print", documentSpecimenOpenHint: "The document opens in an isolated tab. Use the browser’s print command if needed.",
    cleaningAccommodation: "Accommodation", cleaningFee: "Cleaning fee",
    touristTax: "Tourist tax",
    bookingTermsTitle: "Terms and conditions of sale",
    bookingTermsLoading: "Loading the terms…",
    bookingTermsRead: "Scroll to the end of the terms to enable the checkbox.",
    bookingTermsEnd: "You can now tick the checkbox.",
    bookingTermsUnavailable: "The terms and conditions could not be loaded.",
    bookingTermsRetry: "Try again",
    bookingTermsAccept: "I have read and accept the terms and conditions of sale.",
    bookingTermsRequired: "Accept the terms and conditions to continue.",
    bookingTermsChanged: "The terms and conditions have changed. Please read and accept the new version.",
    availabilityTitle: "Choose your dates", availabilityIntro: "Explore a sample calendar, then review the shape of a quote. Nothing here reflects real inventory or rates.", datesLabel: "Check-in", departureLabel: "Check-out", guestsLabel: "Guests", availabilityAction: "Check sample dates", availabilityFixture: "Synthetic calendar · not bookable", available: "Sample open", unavailable: "Sample closed", calendarPrevious: "Previous month", calendarNext: "Next month", calendarChooseArrival: "Select your arrival date, then your departure date.", calendarChooseDeparture: "Now choose your departure date.", calendarSelected: "Selected dates", calendarGridLabel: "Sample availability calendar", selectedDatesUnavailable: "This selection includes nights marked closed in the sample calendar.", quoteTitle: "Quote preview", quoteStay: "Selected stay", quoteChooseDates: "Choose arrival and departure dates to see the sample price.", quoteUpdating: "Updating sample price…", quoteUnavailable: "This stay includes nights marked closed in the sample calendar. Try different dates.", quoteStayDetails: "{nights} nights · {arrival} to {departure}", quoteAccommodation: "Accommodation · example only", quoteFees: "Mandatory fees · example only", quoteTotal: "Illustrative total", quoteWarning: "Mockup amounts only. This is not a rate, offer or payable quote.", bookingDisabled: "Booking stays closed until real availability, rates and terms are configured.", invalidDateRange: "Choose a departure after arrival.", invalidGuests: "Enter at least one guest.", noNights: "No nights to show for this period.",
    errorMark: "Stay access", errorTitle: "This page cannot be opened", genericError: "Check your code or start again. No account information has been revealed.", retry: "Start again", footer: "Chez Nours · Cauterets",
    invalidEmail: "Enter a valid email address.", invalidOtp: "Enter exactly six digits.", genericOtpSent: "If this account is available, a code has been prepared.", genericVerifyError: "The code is invalid, expired or already used.", genericNetworkError: "The local connection failed. Try again.", demoUnavailable: "The local reveal tool is unavailable.", demoCode: "Synthetic code: {code}", signedOut: "You are signed out.", sessionExpired: "Your session is no longer active. Request a new code.", logoutUnconfirmed: "Sign-out could not be confirmed. Try again or close this browser to protect your stay.",
  },
  es: {
    ownerDepositTitle: "Fianza de reservas directas", ownerDepositAmount: "Importe en euros",
    ownerDepositSmoobu: "El importe se configura en Smoobu.",
    ownerDepositHelp: "Introduce 0 para desactivar la fianza. Este ajuste se aplica a los nuevos pagos directos.",
    ownerDepositSave: "Guardar fianza", ownerDepositSaving: "Guardando…", ownerDepositSaved: "Fianza guardada.",
    ownerDepositError: "No se pudo guardar la fianza.", ownerDepositReauth: "Vuelve a iniciar sesión para guardar la fianza.",
    skip: "Saltar al contenido", demoTitle: "Demostración local", demoBody: "Solo datos sintéticos. Sin disponibilidad, pagos ni mensajes reales.",
    brandHomeLabel: "Chez Nours — inicio", titleHome: "Chez Nours — inicio", titleSignin: "Chez Nours — acceso a la estancia", titleAccount: "Chez Nours — mi estancia", titleAvailability: "Chez Nours — fechas de ejemplo", titleBooking: "Chez Nours — datos de la estancia", titleCheckout: "Chez Nours — simulación de pago", titleError: "Chez Nours — error de acceso",
    primaryNav: "Navegación principal", language: "Idioma", navHome: "Inicio", navAvailability: "Disponibilidad", navAccount: "Mi estancia", titleOwner: "Chez Nours — espacio del propietario", ownerDemoHint: "Demo local: abra owner.chez-nours.localhost, use owner.chez-nours@example.com y ejecute npm run demo:owner-password y npm run demo:owner-totp en un terminal.", ownerPasswordTitle: "Acceso del propietario", ownerPasswordHelp: "Inicie sesión con su contraseña y confirme después con el código TOTP.", ownerPasswordLabel: "Contraseña", ownerPasswordAction: "Continuar al código TOTP", ownerPasswordChecking: "Verificando…", ownerPasswordError: "Credenciales incorrectas o acceso no disponible.", ownerMfaTitle: "Verificación del propietario", ownerMfaHelp: "Introduzca el código TOTP de la herramienta local. Es una cuenta de demostración.", ownerMfaLabel: "Código TOTP de seis dígitos", ownerMfaAction: "Verificar y abrir operaciones", ownerMfaChecking: "Verificando…", ownerMfaError: "Código no válido o verificación no disponible.", ownerMark: "Espacio del propietario · revisión", ownerTitle: "Vista de operaciones", ownerDescription: "Datos sintéticos de solo lectura. No se modificará el inventario ni el estado del canal.", ownerAlertTitle: "Alerta pendiente", ownerAlertSeverity: "Prioritaria", ownerAlertBody: "Los datos de canal de ejemplo están desactualizados. Reconcilie la disponibilidad antes de aceptar reservas.", ownerChannelTitle: "Estado de los canales", ownerChannelStale: "Sincronización retrasada", ownerChannelAge: "Última sincronización: {minutes} min · intervalo previsto: {interval} min", ownerReservationsTitle: "Reservas confirmadas", ownerHoldsTitle: "Holds de demostración", ownerNoGuestData: "Esta vista no incluye nombres, correos ni datos de pago de huéspedes.", ownerSource: "Solo datos locales de ejemplo", ownerStateConfirmed: "Confirmada", ownerStateActive: "Activo", ownerStateExpired: "Caducado", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 viajero", ownerGuestCountOther: "{count} viajeros", ownerBackHome: "Volver al inicio", ownerWelcomeSectionTitle: "Mensaje de bienvenida", ownerWelcomeDescription: "Contenido para huéspedes. Los borradores permanecen en esta pestaña; las versiones publicadas se guardan en el servidor local. No se publica nada en el sitio público.", ownerWelcomeVersionLabel: "Versión {version} · {status}{draft}", ownerWelcomePublished: "publicada en simulación local", ownerWelcomeEdited: " · cambios sin publicar", ownerWelcomeDemoMark: "Vista previa ficticia · no publicada", ownerWelcomeLocaleFr: "Francés", ownerWelcomeLocaleEn: "Inglés", ownerWelcomeLocaleEs: "Español", ownerWelcomeTitleLabel: "Título", ownerWelcomeBodyLabel: "Mensaje", ownerWelcomePreviewTitle: "Vista previa", ownerWelcomePreviewLocale: "Idioma de vista previa", ownerWelcomePublish: "Simular publicación", ownerWelcomeRollback: "Simular la restauración de la versión anterior", ownerWelcomeRollbackUnavailable: "No hay ninguna versión anterior disponible.", ownerWelcomeValidationError: "Complete el título y el mensaje en los tres idiomas antes de publicar.", ownerWelcomePublishSuccess: "La versión {version} se guardó en el servidor local; no es pública.", ownerWelcomeRollbackSuccess: "Nueva versión {version} creada a partir de la versión {source}.", ownerWelcomeHistoryTitle: "Historial de versiones", ownerWelcomeHistoryItem: "Versión {version} · {date}{source}", ownerWelcomeHistorySource: " · copia de la versión {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Se guardó otro cambio. El historial está actualizado y se conserva el borrador. Revise las versiones antes de volver a intentarlo.", ownerWelcomeSaveFailed: "No se pudo guardar esta versión. El borrador se conserva en esta pestaña.", ownerWelcomeHistoryLoadFailed: "No se pudo cargar el historial de versiones.", ownerWelcomeVersionConflictRefreshFailed: "Existe otro cambio, pero no se pudo actualizar el historial. Se conserva el borrador.", ownerWelcomeFreshAuthRequired: "La verificación reciente ha caducado. Vuelva a iniciar sesión para publicar o restaurar una versión.", ownerWelcomeReauthAction: "Volver a iniciar sesión",
    heroLead: "Una casa de montaña para descubrir con claridad y una estancia que puede consultar sin complicaciones.", heroAction: "Acceder a mi estancia", datesAction: "Ver fechas de ejemplo",
    reservationReference: "Referencia de reserva", stayRequestIntro: "Solicite un cambio o una cancelación. Su reserva sigue vigente hasta recibir la confirmación.", stayRequestLoading: "Cargando las solicitudes…", stayRequestUnavailable: "El historial de solicitudes no está disponible temporalmente.", stayRequestSignin: "Volver a iniciar sesión", stayRequestSession: "Vuelva a iniciar sesión para enviar su solicitud.", stayRequestRequired: "Describa su solicitud.", stayRequestRequested: "Recibida", stayRequestInReview: "En revisión", stayRequestApproved: "Aprobada", stayRequestRejected: "Rechazada", stayRequestCompleted: "Tramitada",
    stayRequestSmoobuSent: "Tu anfitrión recibió la solicitud en la conversación de la reserva.", stayRequestSmoobuReview: "El envío al anfitrión sigue pendiente de verificación. Para más información, escribe a contact@chez-nours.com.", stayRequestAlreadyOpen: "Esta solicitud ya está registrada para esta reserva.",
    cancellationAccept: "Confirmar la cancelación", cancellationPrompt: "¿Desea cancelar esta reserva?", cancellationOffer: "Reembolso propuesto: {amount}.", cancellationRefundPending: "Reembolso pendiente: {amount}.", cancellationConfirmed: "Reserva {id} cancelada.", cancellationReview: "Se está verificando la cancelación de la reserva {id}.", cancellationEmailReview: "Queda por verificar el envío del correo.", cancellationHistoryTitle: "Historial de cancelaciones",
    stayGuideTitle: "Guía de bienvenida", stayGuideLoading: "Cargando la guía…", stayGuideUnavailable: "La guía no está disponible temporalmente.",
    stayGuideDownload: "Descarga tu guía de bienvenida personalizada.",
    stayWeatherTitle: "El tiempo en Cauterets",
    weatherPreviewLabel: "Estancia de demostración",
    stayWeatherLoading: "Cargando la previsión…",
    stayWeatherUnavailable: "La previsión no está disponible en esta página por el momento.",
    stayWeatherOutsideRange: "La previsión para tus fechas estará disponible cuando se acerque tu estancia.",
    stayWeatherLink: "Ver la previsión en Meteoblue",
    stayWeatherDay: "Día",
    stayWeatherTemperature: "Mín./máx. (°C)",
    stayWeatherPrecipitation: "Precipitación",
    stayWeatherPrecipitationShort: "Precip.",
    weatherIconSunny: "Soleado", weatherIconCloudy: "Nublado", weatherIconFog: "Niebla",
    weatherIconRain: "Lluvia o chubascos", weatherIconSnow: "Nieve", weatherIconMixed: "Lluvia y nieve",
    weatherIconStorm: "Probabilidad de tormentas", weatherIconPrecipitation: "Posibles precipitaciones",
    stayHours: "Entrada a partir de las 16:00 · Salida hasta las 10:00",
    arrivalAccessTitle: "Acceso al apartamento",
    arrivalSkiLockerTitle: "Taquilla de esquí",
    arrivalUnlockLink: "Ver las instrucciones para abrir la caja",
    keyLockboxCodeLabel: "Código de la caja de llaves",
    buildingEntranceCodeLabel: "Código del portal",
    wifiNetworkLabel: "Red Wi-Fi",
    wifiPasswordLabel: "Contraseña Wi-Fi",
    skiLockerNumberLabel: "Número de la taquilla de esquí",
    skiLockerCodeLabel: "Código de la taquilla de esquí",
    flatAddressLabel: "Dirección del apartamento",
    skiLockerAddressLabel: "Dirección de la taquilla de esquí",
    igloohomeInstructions: "Introduce el código y pulsa el icono del candado para abrir la caja de llaves.",
    airbnbReference: "Referencia de Airbnb", privateStayLinkRequired: "Abre el enlace privado de tu conversación de Airbnb. Si el enlace ha caducado, contacta con tu anfitrión a través de Airbnb.",
    airbnbContactIntro: "¿Alguna pregunta? Contáctanos a través de la",
    airbnbContactMessaging: "mensajería de Airbnb",
    airbnbContactOr: "o",
    stayGuideLivingAlt: "Ilustración del salón de Chez Nours en la guía.", stayGuideWinterAlt: "Ilustración de la guía con un oso con bufanda en un pueblo nevado.",
    "galleryTitle": "El dúplex en fotos",
    "tourTitle": "Una visita en vídeo",
    "tourDescription": "Visita completa del dúplex: salón, cocina, dormitorios y baño. Vídeo sin sonido, 3 min 17.",
    "tourLink": "Abrir el vídeo (MP4)",
    "living-room-alt": "El salón con sofá, sillones y mesas bajas de madera.",
    "salon-canape-alt": "Sofá y mesas bajas junto a las ventanas del salón.",
    "salon-canape-caption": "El rincón del sofá",
    "salon-decoration-alt": "Cojines del sofá bajo dos ilustraciones enmarcadas.",
    "salon-decoration-caption": "Detalles del salón",
    "cuisine-alt": "Cocina abierta y mesa puesta junto a la escalera blanca.",
    "cuisine-caption": "La cocina",
    "cuisine-repas-alt": "Mesa de comedor entre la encimera y la escalera.",
    "cuisine-repas-caption": "El comedor",
    "chambre-alt": "Cama doble y chimenea con marco de terracota.",
    "chambre-caption": "El dormitorio principal",
    "chambre-fenetres-alt": "Dos sillones junto a las ventanas al pie de la cama.",
    "chambre-fenetres-caption": "El dormitorio hacia las ventanas",
    "chambre-lit-alt": "Cama doble con toallas dobladas y dos luces de lectura.",
    "chambre-lit-caption": "La cama doble",
    "chambre-cheminee-alt": "Chimenea bajo un espejo redondo, junto a un sillón.",
    "chambre-cheminee-caption": "La chimenea del dormitorio",
    "enfants-lits-alt": "Literas con estructura de madera y soportes rojos.",
    "enfants-lits-caption": "El dormitorio infantil",
    "enfants-lit-haut-alt": "Litera superior bajo las vigas del techo.",
    "enfants-lit-haut-caption": "La litera superior",
    "salle-de-bains-alt": "Lavabo sobre un mueble de madera bajo un espejo redondo iluminado.",
    "salle-de-bains-caption": "El baño",
    "facade-alt": "Fachada vista desde la calle, con contraventanas azules y balcones de hierro forjado.",
    "facade-caption": "La fachada",
    "divers-echecs-alt": "Tablero de ajedrez sobre una mesa baja del salón.",
    "divers-echecs-caption": "El ajedrez",
    "divers-cafe-alt": "Cafetera y hervidor delante del salpicadero estampado.",
    "divers-cafe-caption": "El rincón del café",
    "divers-bibliotheque-alt": "Libros colocados en una estantería de madera.",
    "divers-bibliotheque-caption": "La biblioteca",
    evidenceMark: "Esta nueva etapa", evidenceTitle: "Explorar con más claridad", evidenceBody: "Esta demostración añade un calendario y una vista previa de presupuesto. Los datos, la disponibilidad y las tarifas reales aún están pendientes.",
    evidenceIdentity: "Identidad", evidenceIdentityValue: "Sin contraseña", evidenceLanguages: "Idiomas", evidenceData: "Datos", evidenceDataValue: "Sintéticos y locales",
    bookingDetailsAction: "Indicar los datos de la estancia", bookingStepMark: "Siguiente paso · ejemplo local", bookingTitle: "Datos de la estancia", bookingIntro: "Indique nombre, apellidos y correo electrónico, además del número de viajeros y su nacionalidad. El teléfono es opcional.", bookingDemoPrivacy: "Solo para la demo de Stripe: use una dirección ficticia @example.com. Se guarda localmente para vincular el pago verificado con el acceso a la estancia; el nombre, la nacionalidad y el teléfono permanecen en esta pestaña.", bookingPartyTitle: "Viajeros y nacionalidad", travellerCountLabel: "Número de viajeros", bookerNationalityLabel: "Nacionalidad de quien reserva", nationalityChoose: "Elija una nacionalidad", nationalityFrance: "Francia", nationalitySpain: "España", nationalityOther: "Otra nacionalidad…", nationalityOtherLabel: "Indique la nacionalidad", travellerNamesRule: "Si quien reserva no es francés, se solicita el nombre de cada viajero.", travellerNamesTitle: "Nombres de los viajeros", travellerNameLabel: "Nombre completo del viajero {number}", travellerCountNeed: "Indique el número total de viajeros.", travellerCountOne: "1 viajero en total", travellerCountOther: "{count} viajeros en total", capacityPending: "La capacidad exacta del alojamiento debe confirmarse antes de aceptar reservas reales.", termsTitle: "Condiciones que consultar", cancellationTitle: "Cancelación y reembolsos", cancellationPending: "La política aprobada se mostrará aquí antes del pago.", houseRulesTitle: "Normas de la casa", houseRulesPending: "Las normas aprobadas estarán disponibles aquí antes del pago.", paymentUnavailable: "El pago no está disponible en esta demostración", demoCheckoutAction: "Continuar a la simulación local", demoCheckoutMark: "Solo flujo local", demoCheckoutTitle: "Simulación de pago", demoCheckoutIntro: "Esta maqueta no crea una sesión de Stripe ni realiza ningún cobro.", demoOnlyLabel: "Simulación local · sin pago", demoCheckoutStateTitle: "Estado de la simulación", demoCheckoutOpen: "La simulación está lista. No se han enviado datos de contacto.", demoCheckoutReturnedPending: "Se ha recibido el retorno del navegador. El servidor sigue indicando pendiente; no se confirma ninguna reserva.", demoCheckoutSuccess: "El servidor registró un evento de éxito simulado. No existe ningún pago ni reserva real.", demoCheckoutFailure: "El servidor registró un fallo simulado. No se creó ninguna reserva.", demoCheckoutExpired: "El hold de demostración ha caducado. No se creó ninguna reserva.", demoCheckoutNoBooking: "No se crea ninguna reserva real, ni siquiera tras un éxito simulado.", demoReturnAction: "Volver sin evento de pago", demoSuccessAction: "Simular un evento correcto", demoFailureAction: "Simular un evento fallido", demoCheckStatus: "Consultar el estado en el servidor", demoBackToDetails: "Volver a los datos", demoHoldExpires: "El hold de demostración caduca a las", demoDatesUnavailable: "Estas fechas ya no están abiertas en el calendario de ejemplo. Elija otras fechas.", demoUnavailable: "La simulación local no está disponible. Inténtelo de nuevo.", backToDates: "Volver al calendario", bookingSummaryTitle: "Su selección",
    bookerDetailsTitle: "Información de quien reserva", bookerFirstNameLabel: "Nombre", bookerLastNameLabel: "Apellidos", bookerEmailLabel: "Correo electrónico", bookerPhoneLabel: "Teléfono · opcional", travellersSectionTitle: "Viajeros",
    accountMark: "Espacio del huésped", signinTitle: "Consultar su estancia", signinLead: "Reciba un código de un solo uso. No hay ninguna contraseña que recordar.",
    policeFormsMark: "Formalidades de la estancia", policeFormsTitle: "Preparación de los viajeros", policeFormsComplete: "Todas las formalidades necesarias están validadas.", policeFormsPending: "{validated} de {required} formalidades están validadas. La información de acceso sigue protegida.", policeFormItem: "Viajero {index} · {status}", policeFormValidated: "Validado", policeFormSubmitted: "Pendiente de revisión", policeFormMissing: "Por completar", financialDocumentsMark: "Documentos financieros", financialDocumentsTitle: "Estado de los documentos", financialDocumentAvailable: "Disponible", financialDocumentNotConfigured: "Pendiente de configuración", financialDocumentDisabled: "Desactivado hasta la validación fiscal", stayRequestsMark: "Solicitudes de estancia", stayRequestKindLabel: "Tipo de solicitud", stayRequestModification: "Modificación", stayRequestCancellation: "Cancelación", stayRequestMessageLabel: "Su solicitud", stayRequestSubmit: "Enviar solicitud", stayRequestSent: "Solicitud enviada.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "No hay solicitudes para esta estancia.",
    trustNote: "El código no confirma ni el pago ni la reserva. Solo abre los datos autorizados de esta cuenta sintética.",
    emailTitle: "Recibir un código", emailLabel: "Correo electrónico", emailAction: "Enviar el código", emailSending: "Enviando…",
    backEmail: "Cambiar la dirección", otpTitle: "Introducir el código", otpHelp: "Introduzca los seis dígitos recibidos. El mensaje sigue siendo genérico intencionadamente.", otpLabel: "Código de seis dígitos", otpAction: "Abrir mi estancia", otpChecking: "Verificando…", resend: "Enviar otro código",
    localDemoTitle: "Herramienta solo local", localDemoBody: "Revela el código sintético del buzón de pruebas. Esta función no existe en producción.", revealCode: "Revelar el código sintético",
    accountTitle: "Sus estancias", accountHistoryTitle: "Reservas asociadas a su cuenta", accountHistoryLoading: "Cargando sus estancias…", accountHistoryEmpty: "No hay ninguna reserva asociada a esta cuenta.", accountHistoryItem: "Estancia del {arrival} al {departure} · {total}", logout: "Cerrar sesión", accountLoading: "Cargando su reserva…", syntheticFixture: "Reserva sintética local", stayHeading: "Detalles de la estancia seleccionada",
    arrival: "Llegada", departure: "Salida", specimenTotal: "Total de muestra", boundaryTitle: "Acerca de este documento", boundaryBody: "Este documento no incluye facturas, instrucciones de acceso, disponibilidad ni acciones de pago.", stayResourcesTitle: "Preparar la estancia", welcomeGuideMark: "Guía de estancia", welcomeGuideTitle: "Los datos útiles, en un solo lugar", welcomeGuideBody: "Revise la confirmación y tenga a mano el portal. Aquí se añadirán los datos verificados del alojamiento.", arrivalDetailsMark: "Acceso protegido", arrivalDetailsTitle: "Información de llegada", arrivalDetailsStatus: "Protegida hasta la ventana de publicación", arrivalDetailsBody: "La dirección exacta y las instrucciones de acceso aparecerán aquí cuando se cumplan las condiciones de la estancia, normalmente 48 horas antes de la llegada. Esta demostración no incluye ningún código real.", welcomeDemoLabel: "Estados de demostración · sin contenido real", welcomeStateLabel: "Estado de la guía de demostración", welcomeStateLocked: "Protegido", welcomeStateReleased: "Disponible", welcomeStateOffline: "Copia sin conexión", welcomeReleasedStatus: "Estado disponible · simulación local", welcomeOfflineStatus: "Copia sin conexión · espécimen local", welcomeLockedNote: "La información de llegada no está en la página hasta que se alcance la ventana de publicación.", welcomeReleasedNote: "Solo es un estado de demostración. No se carga información real ni se muestra ningún secreto.", welcomeOfflineNote: "No se crea ni se guarda ningún archivo. Las copias reales sin conexión pueden quedar obsoletas.", documentMark: "Documentos", documentTitle: "Confirmación de estancia · espécimen", documentBody: "Espécimen sintético, no emitido. No es factura ni recibo, ni demuestra reserva o pago.", documentDetails: "Mostrar el contenido del espécimen", documentReference: "Referencia", documentDates: "Fechas de estancia", documentAmount: "Total ilustrativo", documentNotice: "Datos ficticios · espécimen no emitido · no demuestra reserva ni pago.", documentSpecimenAction: "Crear espécimen de estancia", documentSpecimenWorking: "Creando espécimen…", documentSpecimenSuccess: "Espécimen {sequence} listo. SHA-256: {sha256}.", documentSpecimenError: "No se pudo crear o recuperar el espécimen. Inténtelo de nuevo.", documentSpecimenAccessError: "Espécimen no disponible o acceso no autorizado.", documentSpecimenInvalidLocale: "El idioma del documento no es compatible.", documentSpecimenIdLabel: "Identificador del documento", documentSpecimenSequenceLabel: "Secuencia", documentSpecimenLocaleLabel: "Idioma del documento", documentSpecimenHashLabel: "Huella SHA-256", documentSpecimenCreatedLabel: "Creado", documentSpecimenDownload: "Descargar archivo HTML", documentSpecimenOpenPrint: "Abrir para leer o imprimir", documentSpecimenOpenHint: "El documento se abrirá en una pestaña aislada. Si lo necesita, use la opción de impresión del navegador.",
    cleaningAccommodation: "Alojamiento", cleaningFee: "Gastos de limpieza",
    touristTax: "Tasa turística",
    bookingTermsTitle: "Condiciones generales de venta",
    bookingTermsLoading: "Cargando las condiciones…",
    bookingTermsRead: "Desplázate hasta el final de las condiciones para habilitar la casilla.",
    bookingTermsEnd: "Ya puedes marcar la casilla.",
    bookingTermsUnavailable: "No se han podido cargar las condiciones generales de venta.",
    bookingTermsRetry: "Volver a intentar",
    bookingTermsAccept: "He leído y acepto las condiciones generales de venta.",
    bookingTermsRequired: "Acepta las condiciones generales de venta para continuar.",
    bookingTermsChanged: "Las condiciones generales han cambiado. Lee y acepta la nueva versión.",
    availabilityTitle: "Elegir las fechas", availabilityIntro: "Consulte un calendario de ejemplo y después la estructura de un presupuesto. Nada representa el inventario ni las tarifas reales.", datesLabel: "Llegada", departureLabel: "Salida", guestsLabel: "Viajeros", availabilityAction: "Consultar fechas de ejemplo", availabilityFixture: "Calendario sintético · no reservable", available: "Ejemplo abierto", unavailable: "Ejemplo cerrado", calendarPrevious: "Mes anterior", calendarNext: "Mes siguiente", calendarChooseArrival: "Seleccione la fecha de llegada y después la de salida.", calendarChooseDeparture: "Ahora elija la fecha de salida.", calendarSelected: "Fechas seleccionadas", calendarGridLabel: "Calendario de disponibilidad de ejemplo", selectedDatesUnavailable: "La selección incluye noches marcadas como cerradas en el calendario de ejemplo.", quoteTitle: "Vista previa del presupuesto", quoteStay: "Estancia seleccionada", quoteChooseDates: "Elija las fechas de llegada y salida para ver el precio de ejemplo.", quoteUpdating: "Actualizando el precio de ejemplo…", quoteUnavailable: "La estancia incluye noches marcadas como cerradas en el calendario de ejemplo. Pruebe otras fechas.", quoteStayDetails: "{nights} noches · del {arrival} al {departure}", quoteAccommodation: "Alojamiento · solo ejemplo", quoteFees: "Gastos obligatorios · solo ejemplo", quoteTotal: "Total ilustrativo", quoteWarning: "Importes de maqueta únicamente. No son tarifas, una oferta ni un presupuesto pagable.", bookingDisabled: "La reserva seguirá cerrada hasta configurar disponibilidad, tarifas y condiciones reales.", invalidDateRange: "Elija una salida posterior a la llegada.", invalidGuests: "Indique al menos un viajero.", noNights: "No hay noches para mostrar en este periodo.",
    errorMark: "Acceso a la estancia", errorTitle: "No se puede abrir esta página", genericError: "Revise el código o vuelva a empezar. No se ha revelado información de la cuenta.", retry: "Volver a empezar", footer: "Chez Nours · Cauterets",
    invalidEmail: "Introduzca una dirección de correo válida.", invalidOtp: "Introduzca exactamente seis dígitos.", genericOtpSent: "Si esta cuenta está disponible, se ha preparado un código.", genericVerifyError: "El código no es válido, ha caducado o ya se ha utilizado.", genericNetworkError: "La conexión local ha fallado. Inténtelo de nuevo.", demoUnavailable: "La herramienta local no está disponible.", demoCode: "Código sintético: {code}", signedOut: "La sesión se ha cerrado.", sessionExpired: "Su sesión ya no está activa. Solicite un nuevo código.", logoutUnconfirmed: "No se ha podido confirmar el cierre de sesión. Inténtelo de nuevo o cierre este navegador para proteger su estancia.",
  },
});

// The staging build accepts a real test recipient. Keep the copy aligned with
// that mode so the booking form does not instruct testers to use @example.com.
for (const [locale, message] of Object.entries({
  fr: "Test Stripe en staging : utilisez une adresse e-mail que vous contrôlez. Elle est conservée localement pour relier le paiement vérifié à l’accès au séjour; noms, nationalité et téléphone restent dans cet onglet.",
  en: "Staging Stripe test: use an email address you control. It is stored locally to link verified payment to stay access; names, nationality and phone stay in this tab.",
  es: "Prueba de Stripe en staging: use una dirección de correo que controle. Se guarda localmente para vincular el pago verificado con el acceso a la estancia; el nombre, la nacionalidad y el teléfono permanecen en esta pestaña.",
})) COPY[locale].bookingDemoPrivacy = message;

const CAPACITY_COPY = Object.freeze({
  fr: { property: "Capacité maximale : {count} voyageurs", limit: "Maximum : {count} voyageurs.", exceeded: "Le logement accueille au maximum {count} voyageurs." },
  en: { property: "Maximum occupancy: {count} guests", limit: "Maximum occupancy: {count} guests.", exceeded: "The flat accommodates a maximum of {count} guests." },
  es: { property: "Capacidad máxima: {count} viajeros", limit: "Capacidad máxima: {count} viajeros.", exceeded: "El alojamiento admite un máximo de {count} viajeros." },
});

export const CUSTOMER_WELCOME_COPY = Object.freeze({
  fr: Object.freeze({ loading: 'Vérification du message publié…', locked: 'Le message sera disponible à partir de 48 heures avant l’arrivée.', released: 'Message d’accueil publié · version {version}', expired: 'Le contenu d’arrivée n’est plus disponible après le départ.', offline: 'Aucune copie hors ligne n’est créée dans cette démonstration.', error: 'Impossible de vérifier le message d’accueil. Réessayez plus tard.' }),
  en: Object.freeze({ loading: 'Checking the published message…', locked: 'The message becomes available 48 hours before arrival.', released: 'Published welcome message · version {version}', expired: 'Arrival content is no longer available after departure.', offline: 'This demonstration does not create an offline copy.', error: 'The welcome message could not be checked. Try again later.' }),
  es: Object.freeze({ loading: 'Comprobando el mensaje publicado…', locked: 'El mensaje estará disponible 48 horas antes de la llegada.', released: 'Mensaje de bienvenida publicado · versión {version}', expired: 'El contenido de llegada deja de estar disponible después de la salida.', offline: 'Esta demostración no crea una copia sin conexión.', error: 'No se pudo comprobar el mensaje. Inténtelo de nuevo más tarde.' }),
});

// ISO 3166-1 codes that are exceptional, reserved, historic or statistical
// groupings. The remaining alpha-2 region codes are labelled by the browser's
// locale data so the selector works in French, English and Spanish.
const NON_M49_REGION_CODES = new Set("AC BU CP CQ CS DD DG DY EA EU EZ FX HV IC QO RH SU TA UK UN XA XB XK YD YU ZR VD TP".split(" "));
const PRIORITY_REGIONS = ["FR", "ES"];

export function nationalityOptions(locale) {
  const names = new Intl.DisplayNames([{ fr: "fr-FR", en: "en-GB", es: "es-ES" }[locale] || "en"], { type: "region" });
  const options = PRIORITY_REGIONS.map((code) => [code, names.of(code)]);
  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      const label = names.of(code);
      if (code.length !== 2 || NON_M49_REGION_CODES.has(code) || PRIORITY_REGIONS.includes(code) || label === code || label === "Unknown Region") continue;
      options.push([code, label]);
    }
  }
  return options.slice(0, 2).concat(options.slice(2).sort((a, b) => new Intl.Collator(locale).compare(a[1], b[1])));
}

export function translate(locale, key) {
  const catalog = COPY[locale];
  if (!catalog) throw new Error(`Unsupported locale: ${locale}`);
  if (!Object.hasOwn(catalog, key)) throw new Error(`Missing translation: ${locale}.${key}`);
  return catalog[key];
}

export function initialState() {
  return { locale: "fr", screen: "home", authStage: "email", workspace: "guest", ownerElevated: false, loading: false, email: "", csrfToken: null, reservation: null, ownerOperations: null, availability: null, quote: null, demoHold: null, demoReturnReceived: false, stripeAttempt: null, stripeReturnOutcome: null, demoEventIds: {}, calendarMonth: null, calendarNights: [], error: null };
}

export function transition(state, event) {
  const next = { ...state };
  switch (event.type) {
    case "SET_LOCALE": return { ...next, locale: COPY[event.locale] ? event.locale : state.locale };
    case "START_SIGNIN": return { ...next, screen: "signin", authStage: "email", error: null };
    case "OTP_SENT": return { ...next, screen: "signin", authStage: "otp", email: event.email, error: null };
    case "AUTHENTICATED": return { ...next, csrfToken: event.csrfToken, workspace: event.workspace || "guest", error: null };
    case "OWNER_MFA_REQUIRED": return { ...next, screen: "signin", authStage: "owner-mfa", workspace: "owner", ownerElevated: false, error: null };
    case "OWNER_AUTHENTICATED": return { ...next, csrfToken: event.csrfToken, workspace: "owner", authStage: "owner-complete", ownerElevated: true, error: null };
    case "ACCOUNT_LOADED": return { ...next, screen: "account", reservation: event.reservation, loading: false, error: null };
    case "OWNER_OPERATIONS_LOADED": return { ...next, screen: "owner", ownerOperations: event.operations, loading: false, error: null };
    case "DEMO_HOLD_STARTED": return { ...next, screen: "checkout", demoHold: event.hold, demoReturnReceived: false, error: null };
    case "DEMO_HOLD_UPDATED": return { ...next, demoHold: event.hold, demoReturnReceived: event.returnReceived ?? state.demoReturnReceived, error: null };
    case "ERROR": return { ...next, screen: event.inline ? state.screen : "error", loading: false, error: event.code || "GENERIC" };
    case "LOGOUT_FAILED": return { ...next, screen: "account", loading: false, error: "LOGOUT_UNCONFIRMED" };
    case "LOGOUT": return { ...initialState(), locale: state.locale };
    default: return next;
  }
}

export function normalizeOtp(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 6);
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function formatStayDate(value, locale) {
  const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[locale] || "fr-FR";
  return new Intl.DateTimeFormat(localeName, { dateStyle: "long", timeZone: "Europe/Paris" }).format(new Date(`${value}T12:00:00+01:00`));
}

export function formatReservation(reservation, locale) {
  const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[locale] || "fr-FR";
  const total = new Intl.NumberFormat(localeName, { style: "currency", currency: reservation.billing.currency }).format(reservation.billing.totalMinor / 100);
  return {
    id: reservation.id, total,
    checkIn: formatStayDate(reservation.itinerary.checkIn, locale),
    checkOut: formatStayDate(reservation.itinerary.checkOut, locale),
  };
}

export async function apiJson(route, options = {}, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(route, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
    headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.code || "REQUEST_FAILED");
    error.status = response.status;
    error.code = body.code || "REQUEST_FAILED";
    throw error;
  }
  return body;
}

function browserApp(documentRef, windowRef) {
  const hostname = windowRef.location.hostname.toLowerCase();
  const ownerHost = documentRef.documentElement.dataset.ownerHost === "true"
    || ["owner.chez-nours.localhost", "owner-staging.chez-nours.com"].includes(hostname);
  const smoobuConfigured = documentRef.documentElement.dataset.pricingSource === "smoobu";
  const smoobuPreview = smoobuConfigured && !windowRef.__CN_LOCAL_DEMO__?.syntheticOnly;
  const guestCheckoutEnabled = documentRef.documentElement.dataset.guestCheckout === "enabled";
  const bookingTermsCheckbox = documentRef.querySelector('[name="acceptBookingTerms"]');
  const bookingTermsScroll = documentRef.querySelector("[data-booking-terms-scroll]");
  let bookingTermsReview;
  const smoobuGuestAccessEnabled = documentRef.documentElement.dataset.smoobuGuestAccess === "enabled";
  const stayLinkPath = ["/airbnb/", "/mon-sejour/"].includes(windowRef.location.pathname) ? windowRef.location.pathname : null;
  const guestReturnPath = ["/payment/return", "/payment/cancel"].includes(windowRef.location.pathname);
  const stagingFamilyDefault = hostname === "staging.chez-nours.com"
    && Number(documentRef.documentElement.dataset.maxGuests) >= 4;
  let guestParty = stagingFamilyDefault ? { adults: 2, children: 2 } : { adults: 1, children: 0 };
  let guestCheckoutBusy = false;
  let guestReturn;
  let guestPaymentMessage = "guestPaymentPending";
  const smoobuTestEnabled = smoobuPreview && documentRef.documentElement.dataset.smoobuTestCheckout === "enabled";
  const smoobuStripeEnabled = smoobuTestEnabled && documentRef.documentElement.dataset.smoobuStripeTest === "enabled";
  const smoobuStripeReturn = smoobuStripeEnabled && ["/payment/return", "/payment/cancel"].includes(windowRef.location.pathname);
  let state = initialState();
  let linkedStay;
  let accountReservations = [];
  let pendingDemoCheckout = null;
  if (ownerHost) state = { ...state, screen: "signin", authStage: "owner-password", workspace: "owner" };
  documentRef.documentElement.classList.toggle("owner-host", ownerHost);
  if (ownerHost) {
    const brand = documentRef.querySelector(".brand");
    brand?.removeAttribute("href");
    brand?.removeAttribute("data-route");
    brand?.setAttribute("aria-disabled", "true");
    documentRef.querySelector("[data-screen=\"signin\"]")?.setAttribute("aria-labelledby", "owner-password-title");
  }
  let welcomePreviewState = "locked";
  const $ = (selector) => documentRef.querySelector(selector);
  const $$ = (selector) => [...documentRef.querySelectorAll(selector)];
  const emailForm = $("#email-form");
  const otpForm = $("#otp-form");
  let localOtpOutput;
  const ownerMfaForm = $("#owner-mfa-form");
  const ownerPasswordForm = $("#owner-password-form");
  const emailInput = $("#email");
  const otpInput = $("#otp");
  const ownerMfaInput = $("#owner-mfa-code");
  const ownerEmailInput = $("#owner-email");
  const ownerPasswordInput = $("#owner-password");
  const globalStatus = $("[data-global-status]");
  const snapshotWelcomeLocales = (locales) => Object.freeze(Object.fromEntries(
    Object.entries(locales).map(([locale, copy]) => [locale, Object.freeze({ title: copy.title, body: copy.body })]),
  ));
  let welcomeVersion = null;
  let welcomeHistory = [];
  let welcomeDraft = null;
  let welcomeCurrentVersion = 0;
  let welcomePreviewLocale = "fr";
  let welcomeMutationBusy = false;
  let documentSpecimen = null;
  let documentSpecimenHtml = null;
  let documentSpecimenBusy = false;
  let policeForms = null;
  let financialDocuments = null;
  let stayRequests = null;
  let accountCancellations = [];
  let stayRequestNotice = null;
  let documentSpecimenStatus = null;
  let documentSpecimenRequestToken = 0;
  let customerWelcome = null;
  let customerWelcomeError = false;
  let customerWelcomeRequestId = 0;
  let quoteRequestId = 0;
  let smoobuTestBooking = null;
  let smoobuTestRequest = null;
  let smoobuTestBusy = false;
  let smoobuTestMessage = smoobuStripeReturn ? "smoobuStripeReturn" : null;

  const smoobuCopy = {
    fr: {
      availabilityIntro: "Consultez les disponibilités et les tarifs de Smoobu.",
      availabilityFixture: "Disponibilités Smoobu", available: "Disponible", unavailable: "Indisponible",
      calendarGridLabel: "Calendrier des disponibilités", selectedDatesUnavailable: "Cette période comprend des nuits indisponibles.",
      quoteTitle: "Estimation Smoobu", quoteChooseDates: "Choisissez vos dates pour voir le tarif du séjour.",
      quoteUpdating: "Recherche du tarif Smoobu…", quoteUnavailable: "Smoobu ne propose pas de séjour pour ces dates.",
      quoteAccommodation: "Tarif du séjour", quoteTotal: "Total estimé",
      quoteWarning: "Tarif indicatif fourni par Smoobu.", bookingDisabled: "Réservation désactivée sur cet aperçu.",
      providerPriceMissing: "Smoobu ne fournit pas de tarif pour ce séjour.",
      providerPriceUnknown: "Impossible de vérifier le tarif Smoobu pour le moment.",
      providerMinimumStay: "Séjour minimum pour ces dates : {count} nuits.",
      providerGuestLimit: "Nombre maximum de voyageurs autorisé par Smoobu : {count}.",
      smoobuTestTitle: "Réservation de test", smoobuTestHint: "Smoobu enregistrera une réservation impayée au nom d’un voyageur fictif.",
      smoobuTestKey: "Code d’accès au test", smoobuTestCreate: "Créer la réservation de test",
      smoobuTestStatus: "Retrouver la réservation", smoobuTestCancel: "Annuler la réservation de test",
      smoobuTestReset: "Démarrer un nouveau test", smoobuTestReady: "Choisissez les dates de votre prochain test.",
      smoobuTestLink: "Ouvrir dans Smoobu", smoobuTestBusy: "Vérification auprès de Smoobu…",
      smoobuTestConfirmed: "Réservation de test {id} confirmée dans Smoobu.", smoobuTestCancelled: "Réservation de test {id} annulée.",
      smoobuTestDenied: "Vérifiez votre code d’accès.", smoobuTestNotFound: "Aucune réservation de test enregistrée.",
      smoobuTestQuoteChanged: "Le tarif ou les disponibilités ont changé. Sélectionnez à nouveau les dates.",
      smoobuTestPending: "Le résultat reste incertain. Utilisez « Retrouver la réservation » pour vérifier.",
      smoobuTestSlotUsed: "Une réservation existe déjà pour ce test. Utilisez « Retrouver la réservation ».",
      smoobuTestPay: "Continuer vers Stripe en mode test",
      smoobuStripeReturn: "De retour de Stripe, saisissez le code et retrouvez la réservation pour vérifier le paiement.",
      smoobuStripePaid: "Paiement de test vérifié. Réservation {id} marquée payée dans Smoobu.",
      smoobuStripePending: "Le paiement de test reste à vérifier. Retrouvez la réservation avant de réessayer.",
      smoobuStripeOpen: "La réservation {id} est en attente du paiement Stripe test.",
    },
    en: {
      availabilityIntro: "Check availability and rates from Smoobu.",
      availabilityFixture: "Smoobu availability", available: "Available", unavailable: "Unavailable",
      calendarGridLabel: "Availability calendar", selectedDatesUnavailable: "This stay includes unavailable nights.",
      quoteTitle: "Smoobu estimate", quoteChooseDates: "Choose your dates to see the stay price.",
      quoteUpdating: "Checking the Smoobu price…", quoteUnavailable: "Smoobu has no offer for these dates.",
      quoteAccommodation: "Stay price", quoteTotal: "Estimated total",
      quoteWarning: "Indicative price from Smoobu.", bookingDisabled: "Booking is disabled in this preview.",
      providerPriceMissing: "Smoobu has no price for this stay.",
      providerPriceUnknown: "The Smoobu price is temporarily unavailable.",
      providerMinimumStay: "Minimum stay for these dates: {count} nights.",
      providerGuestLimit: "Maximum number of guests allowed by Smoobu: {count}.",
      smoobuTestTitle: "Test booking", smoobuTestHint: "Smoobu will save an unpaid booking for a fictional guest.",
      smoobuTestKey: "Test access code", smoobuTestCreate: "Create test booking",
      smoobuTestStatus: "Find test booking", smoobuTestCancel: "Cancel test booking",
      smoobuTestReset: "Start another test", smoobuTestReady: "Choose the dates for your next test.",
      smoobuTestLink: "Open in Smoobu", smoobuTestBusy: "Checking with Smoobu…",
      smoobuTestConfirmed: "Test booking {id} confirmed in Smoobu.", smoobuTestCancelled: "Test booking {id} cancelled.",
      smoobuTestDenied: "Check your access code.", smoobuTestNotFound: "There is no test booking yet.",
      smoobuTestQuoteChanged: "The price or availability changed. Select the dates again.",
      smoobuTestPending: "The result is uncertain. Use Find test booking to check.",
      smoobuTestSlotUsed: "A booking already exists for this test. Use Find test booking to open it.",
      smoobuTestPay: "Continue to Stripe test checkout",
      smoobuStripeReturn: "Back from Stripe, enter the access code and find the test booking to check the payment.",
      smoobuStripePaid: "Test payment verified. Booking {id} is marked paid in Smoobu.",
      smoobuStripePending: "The test payment is still being verified. Find the test booking before trying again.",
      smoobuStripeOpen: "Booking {id} is awaiting a Stripe test payment.",
    },
    es: {
      availabilityIntro: "Consulte la disponibilidad y los precios de Smoobu.",
      availabilityFixture: "Disponibilidad de Smoobu", available: "Disponible", unavailable: "No disponible",
      calendarGridLabel: "Calendario de disponibilidad", selectedDatesUnavailable: "La estancia incluye noches no disponibles.",
      quoteTitle: "Estimación de Smoobu", quoteChooseDates: "Elija las fechas para ver el precio de la estancia.",
      quoteUpdating: "Consultando el precio de Smoobu…", quoteUnavailable: "Smoobu no ofrece una estancia para estas fechas.",
      quoteAccommodation: "Precio de la estancia", quoteTotal: "Total estimado",
      quoteWarning: "Precio orientativo de Smoobu.", bookingDisabled: "Las reservas están desactivadas en esta vista.",
      providerPriceMissing: "Smoobu no ofrece un precio para esta estancia.",
      providerPriceUnknown: "El precio de Smoobu no está disponible en este momento.",
      providerMinimumStay: "Estancia mínima para estas fechas: {count} noches.",
      providerGuestLimit: "Número máximo de huéspedes permitido por Smoobu: {count}.",
      smoobuTestTitle: "Reserva de prueba", smoobuTestHint: "Smoobu guardará una reserva sin pagar para un huésped ficticio.",
      smoobuTestKey: "Código de acceso de prueba", smoobuTestCreate: "Crear reserva de prueba",
      smoobuTestStatus: "Buscar reserva de prueba", smoobuTestCancel: "Cancelar reserva de prueba",
      smoobuTestReset: "Iniciar otra prueba", smoobuTestReady: "Elija las fechas de la próxima prueba.",
      smoobuTestLink: "Abrir en Smoobu", smoobuTestBusy: "Comprobando con Smoobu…",
      smoobuTestConfirmed: "Reserva de prueba {id} confirmada en Smoobu.", smoobuTestCancelled: "Reserva de prueba {id} cancelada.",
      smoobuTestDenied: "Compruebe el código de acceso.", smoobuTestNotFound: "Todavía no hay una reserva de prueba.",
      smoobuTestQuoteChanged: "El precio o la disponibilidad ha cambiado. Seleccione de nuevo las fechas.",
      smoobuTestPending: "El resultado no está confirmado. Use Buscar reserva de prueba.",
      smoobuTestSlotUsed: "Ya existe una reserva para esta prueba. Use Buscar reserva de prueba.",
      smoobuTestPay: "Continuar al pago de prueba en Stripe",
      smoobuStripeReturn: "Al volver de Stripe, introduzca el código y busque la reserva para verificar el pago.",
      smoobuStripePaid: "Pago de prueba verificado. La reserva {id} figura como pagada en Smoobu.",
      smoobuStripePending: "El pago de prueba sigue pendiente de verificación. Busque la reserva antes de volver a intentarlo.",
      smoobuStripeOpen: "La reserva {id} está pendiente del pago de prueba de Stripe.",
    },
  };
  function t(key) {
    const guestCopy = guestCheckoutEnabled ? GUEST_BOOKING_COPY[state.locale][key] : undefined;
    if (guestCopy) return guestCopy;
    if (smoobuTestEnabled && key === "bookingDisabled") {
      return { fr: "Réservations de test uniquement.", en: "Test bookings only.", es: "Solo reservas de prueba." }[state.locale];
    }
    // The test panel is present in the shell even when Smoobu is disabled.
    const providerCopy = smoobuPreview || key.startsWith("smoobu") ? smoobuCopy[state.locale]?.[key] : undefined;
    return providerCopy ?? translate(state.locale, key);
  }

  function renderWelcomePreview() {
    const demo = $("[data-welcome-demo]");
    if (!demo) return;
    demo.hidden = !windowRef.__CN_LOCAL_DEMO__?.syntheticOnly;
    const statusKey = { locked: "arrivalDetailsStatus", released: "welcomeReleasedStatus", offline: "welcomeOfflineStatus" }[welcomePreviewState];
    const noteKey = { locked: "welcomeLockedNote", released: "welcomeReleasedNote", offline: "welcomeOfflineNote" }[welcomePreviewState];
    $("[data-welcome-arrival-status]").textContent = t(statusKey);
    $("[data-welcome-demo-note]").textContent = t(noteKey);
    $$('[data-welcome-state]').forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.welcomeState === welcomePreviewState)));
  }

  function updateDocumentTitle() {
    if (state.screen === "checkout" && windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled) {
      documentRef.title = ({ fr: "Chez Nours — paiement Stripe", en: "Chez Nours — Stripe payment", es: "Chez Nours — pago de Stripe" })[state.locale];
      return;
    }
    const titleKey = state.screen === "signin" && ownerHost ? "titleOwner" : { home: "titleHome", signin: "titleSignin", account: "titleAccount", owner: "titleOwner", availability: "titleAvailability", booking: "titleBooking", checkout: "titleCheckout", error: "titleError" }[state.screen];
    documentRef.title = t(titleKey);
  }

  function applyCopy() {
    documentRef.documentElement.lang = state.locale;
    $$('[data-i18n]').forEach((element) => { element.textContent = t(element.dataset.i18n); });
    const termsFooter = $("[data-booking-terms-footer]");
    termsFooter.href = termsFooter.getAttribute("data-terms-" + state.locale);
    const travellerCountInput = $("[data-traveller-count-input]");
    const configuredMaxGuests = Number(windowRef.__CN_LOCAL_DEMO__?.maxGuests ?? documentRef.documentElement.dataset.maxGuests);
    if (Number.isSafeInteger(configuredMaxGuests) && configuredMaxGuests > 0) travellerCountInput.max = String(configuredMaxGuests);
    const maxGuests = smoobuPreview ? configuredMaxGuests : Number(travellerCountInput.max) || 99;
    $("[data-smoobu-party]").hidden = !smoobuPreview || guestCheckoutEnabled;
    $("[data-smoobu-checkout-form]").hidden = !smoobuTestEnabled;
    $("[data-smoobu-guests]").max = maxGuests ? String(maxGuests) : "";
    $("[data-smoobu-guests]").disabled = !maxGuests;
    if (guestCheckoutEnabled) {
      $("[data-direct-booking-terms]").hidden = false;
      bookingTermsCheckbox.required = true;
      renderBookingTermsReview();
      $(".booking-party-panel").hidden = true;
      travellerCountInput.disabled = true;
      $("[data-guest-party]").hidden = false;
      $("[data-guest-capacity]").textContent = maxGuests ? CAPACITY_COPY[state.locale].limit.replace("{count}", String(maxGuests)) : "";
      $$("[data-guest-copy]").forEach(element => { element.textContent = t(element.dataset.guestCopy); });
      renderGuestPartyOptions();
    }
    $("[data-traveller-capacity]").textContent = maxGuests ? CAPACITY_COPY[state.locale].limit.replace("{count}", String(maxGuests)) : "";
    $("[data-property-capacity]").textContent = maxGuests ? CAPACITY_COPY[state.locale].property.replace("{count}", String(maxGuests)) : "";
    if (windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled) {
      const demoNotice = {
        fr: "Disponibilités et tarifs synchronisés avec Beds24. Paiement Stripe sécurisé en mode test sur cette instance de staging.",
        en: "Availability and rates are synchronised with Beds24. Stripe payments run securely in test mode on this staging instance.",
        es: "Disponibilidad y tarifas sincronizadas con Beds24. Los pagos de Stripe funcionan de forma segura en modo test en esta instancia de staging.",
      }[state.locale];
      const demoNoticeElement = $(`[data-i18n="demoBody"]`);
      if (demoNoticeElement) demoNoticeElement.textContent = demoNotice;
      const stripeCopy = {
        fr: ["Continuer vers le paiement sécurisé Stripe", "Paiement sécurisé Stripe", "Paiement en mode test", "Stripe Checkout s’ouvre en mode test. Le paiement et la réservation sont confirmés uniquement après validation serveur.", "Stripe test · confirmation serveur", "État du paiement", "Le retour du navigateur est vérifié avec le webhook Stripe avant toute confirmation."],
        en: ["Continue to secure Stripe payment", "Secure Stripe payment", "Payment in test mode", "Stripe Checkout opens in test mode. Payment and booking are confirmed only after server validation.", "Stripe test · server confirmation", "Payment status", "The browser return is checked against the Stripe webhook before anything is confirmed."],
        es: ["Continuar al pago seguro de Stripe", "Pago seguro de Stripe", "Pago en modo test", "Stripe Checkout se abre en modo test. El pago y la reserva solo se confirman después de la validación del servidor.", "Stripe test · confirmación del servidor", "Estado del pago", "El retorno del navegador se comprueba con el webhook de Stripe antes de confirmar nada."],
      }[state.locale];
      stripeCopy[3] = {
        fr: "Stripe Checkout s’ouvre en mode test. Aucun paiement réel n’est effectué sur cette instance de staging.",
        en: "Stripe Checkout opens in test mode. No real payment is made on this staging instance.",
        es: "Stripe Checkout se abre en modo test. No se realiza ningún pago real en esta instancia de staging.",
      }[state.locale];
      stripeCopy[6] = {
        fr: "Le paiement de test vérifié et la réservation associée sont enregistrés après confirmation par Stripe et Beds24.",
        en: "The verified test payment and its reservation are recorded after confirmation by Stripe and Beds24.",
        es: "El pago de prueba verificado y su reserva asociada se registran después de la confirmación de Stripe y Beds24.",
      }[state.locale];
      ["[data-demo-checkout-submit]", ".checkout-heading [data-i18n=demoCheckoutMark]", "#demo-checkout-title", ".checkout-heading [data-i18n=demoCheckoutIntro]", ".checkout-panel .fixture-label", "#demo-checkout-status-title", "[data-i18n=demoCheckoutNoBooking]"].forEach((selector, index) => {
        const element = $(selector); if (element) element.textContent = stripeCopy[index];
      });
      const productionLabels = {
        fr: { availabilityFixture: "Disponibilités en temps réel", available: "Disponible", unavailable: "Indisponible", bookingStepMark: "Réserver votre séjour", bookingDemoPrivacy: "Vos informations servent à finaliser la réservation et à vous envoyer la confirmation du séjour.", syntheticFixture: "Réservation confirmée" },
        en: { availabilityFixture: "Live availability", available: "Available", unavailable: "Unavailable", bookingStepMark: "Book your stay", bookingDemoPrivacy: "Your details are used to complete the booking and send your stay confirmation.", syntheticFixture: "Confirmed booking" },
        es: { availabilityFixture: "Disponibilidad en tiempo real", available: "Disponible", unavailable: "No disponible", bookingStepMark: "Reserve su estancia", bookingDemoPrivacy: "Sus datos se utilizan para completar la reserva y enviar la confirmación de su estancia.", syntheticFixture: "Reserva confirmada" },
      }[state.locale];
      for (const [key, value] of Object.entries(productionLabels)) $$(`[data-i18n="${key}"]`).forEach((element) => { element.textContent = value; });
      const liveLabels = {
        fr: { evidenceTitle: "Votre séjour, simplement", evidenceBody: "Consultez les disponibilités réelles, réservez en ligne et retrouvez toutes les informations utiles dans votre espace voyageur.", availabilityTitle: "Choisir vos dates", availabilityIntro: "Les disponibilités et les tarifs sont synchronisés avec Beds24.", quoteTitle: "Votre estimation", quoteStay: "Séjour sélectionné", quoteChooseDates: "Choisissez une arrivée et un départ pour voir le tarif.", quoteAccommodation: "Hébergement", quoteFees: "Frais", quoteTotal: "Total", quoteWarning: "Le tarif affiché est celui fourni par Beds24 et sera confirmé avant le paiement.", bookingDisabled: "La réservation n’est pas disponible pour ces dates.", specimenTotal: "Total du séjour" },
        en: { evidenceTitle: "Your stay, made simple", evidenceBody: "Check live availability, book online and find every useful detail in your guest space.", availabilityTitle: "Choose your dates", availabilityIntro: "Availability and rates are synchronised with Beds24.", quoteTitle: "Your estimate", quoteStay: "Selected stay", quoteChooseDates: "Choose an arrival and departure date to see the rate.", quoteAccommodation: "Accommodation", quoteFees: "Fees", quoteTotal: "Total", quoteWarning: "The displayed rate is supplied by Beds24 and will be confirmed before payment.", bookingDisabled: "Booking is not available for these dates.", specimenTotal: "Stay total" },
        es: { evidenceTitle: "Su estancia, sin complicaciones", evidenceBody: "Consulte la disponibilidad real, reserve en línea y encuentre toda la información útil en su espacio de viajero.", availabilityTitle: "Elija sus fechas", availabilityIntro: "La disponibilidad y las tarifas están sincronizadas con Beds24.", quoteTitle: "Su estimación", quoteStay: "Estancia seleccionada", quoteChooseDates: "Elija la llegada y la salida para ver la tarifa.", quoteAccommodation: "Alojamiento", quoteFees: "Gastos", quoteTotal: "Total", quoteWarning: "La tarifa mostrada procede de Beds24 y se confirmará antes del pago.", bookingDisabled: "La reserva no está disponible para estas fechas.", specimenTotal: "Total de la estancia" },
      }[state.locale];
      for (const [key, value] of Object.entries(liveLabels)) $$(`[data-i18n="${key}"]`).forEach((element) => { element.textContent = value; });
      $$('[data-i18n="footer"]').forEach((element) => { element.textContent = "Chez Nours · Cauterets"; });
    }
    $$('[data-i18n-alt]').forEach((element) => { element.alt = t(element.dataset.i18nAlt); });
    $$('[data-i18n-aria-label]').forEach((element) => { element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel)); });
    $$('[data-locale]').forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.locale === state.locale)));
    const ownerDemoHint = $("[data-owner-demo-hint]");
    if (ownerDemoHint) ownerDemoHint.hidden = true;
    const nationalitySelect = $(`[data-booker-nationality]`);
    const selectedNationality = nationalitySelect.value;
    const placeholder = documentRef.createElement("option");
    placeholder.value = "";
    placeholder.textContent = t("nationalityChoose");
    nationalitySelect.replaceChildren(placeholder);
    for (const [code, label] of nationalityOptions(state.locale)) {
      const option = documentRef.createElement("option");
      option.value = code;
      option.textContent = label;
      nationalitySelect.append(option);
    }
    nationalitySelect.value = selectedNationality;
    renderWelcomePreview();
    if (state.screen === "account") {
      if (accountReservations.length) renderAccountHistory();
      renderAccountCancellations();
    }
    updateDocumentTitle();
    if (state.reservation) renderReservation(state.reservation);
    renderFinancialDocuments();
    renderStayRequests();
    renderDocumentSpecimen();
    if (state.ownerOperations) renderOwnerOperations(state.ownerOperations);
    renderOwnerWelcome();
    if (state.quote) renderQuote(state.quote);
    else renderQuotePlaceholder(state.availability?.nights?.some((night) => night.status !== "AVAILABLE") ? "quoteUnavailable" : "quoteChooseDates");
    if (state.screen === "booking") renderBookingSummary();
    renderSmoobuTest();
    if (state.demoHold) renderDemoCheckout();
    if (guestCheckoutEnabled) syncGuestCheckoutSubmit();
    else $("[data-demo-checkout-submit]").disabled = !windowRef.__CN_LOCAL_DEMO__?.syntheticOnly;
    if (guestCheckoutEnabled && state.screen === "checkout") renderGuestReturn();
    syncTravellerNames();
    renderCalendar();
    const from = $("[data-booking-dates] [name=from]")?.value;
    const to = $("[data-booking-dates] [name=to]")?.value;
    if (from && $("[data-calendar-instruction]")) $("[data-calendar-instruction]").textContent = t(to ? "calendarSelected" : "calendarChooseDeparture");
  }

  function setStatus(message, type = "success") {
    globalStatus.textContent = message;
    globalStatus.classList.toggle("error", type === "error");
    windowRef.clearTimeout(setStatus.timer);
    setStatus.timer = windowRef.setTimeout(() => { globalStatus.textContent = ""; }, 5000);
  }

  function localDemoHeaders() {
    const demoKey = windowRef.__CN_LOCAL_DEMO__?.mailKey;
    return demoKey ? { "X-Demo-Mail-Key": demoKey } : {};
  }

  function showScreen(name, { focus = true, updateHash = true } = {}) {
    if (ownerHost) {
      if (name === "owner" && state.ownerElevated) {
        // Only a TOTP-elevated owner may enter this screen.
      } else {
        name = "signin";
        if (state.authStage !== "owner-mfa") {
          state = { ...state, workspace: "owner", csrfToken: null, ownerElevated: false };
          setAuthStage("owner-password");
        }
      }
    }
    state = { ...state, screen: name };
    $$('[data-screen]').forEach((screen) => { screen.hidden = screen.dataset.screen !== name; });
    $$('[data-route]').forEach((link) => {
      if (link.dataset.route === name) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (updateHash && windowRef.location.hash !== `#${name}`) windowRef.history.pushState(null, "", `#${name}`);
    updateDocumentTitle();
    if (typeof windowRef.CustomEvent === "function") {
      windowRef.dispatchEvent(new windowRef.CustomEvent("chez-nours:page-view", { detail: { screen: name } }));
    }
    if (focus) {
      $("#main-content").focus({ preventScroll: true });
      windowRef.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  function setAuthStage(stage) {
    if (ownerHost && !["owner-password", "owner-mfa"].includes(stage)) stage = "owner-password";
    state = { ...state, authStage: stage };
    if (ownerHost) $("[data-screen=\"signin\"]").setAttribute("aria-labelledby", stage === "owner-mfa" ? "owner-mfa-title" : "owner-password-title");
    emailForm.hidden = stage !== "email";
    otpForm.hidden = stage !== "otp";
    ownerMfaForm.hidden = stage !== "owner-mfa";
    ownerPasswordForm.hidden = stage !== "owner-password";
    if (stage === "otp") windowRef.setTimeout(() => otpInput.focus(), 0);
    if (stage === "owner-mfa") windowRef.setTimeout(() => ownerMfaInput.focus(), 0);
    if (stage === "owner-password") windowRef.setTimeout(() => ownerEmailInput.focus(), 0);
  }

  function setBusy(button, busy, labelKey) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
    button.textContent = busy ? t(labelKey) : t(button.dataset.i18n);
  }

  function renderStayIdentity({ id, checkIn, checkOut }) {
    $("[data-reservation-id]").textContent = id;
    $("[data-check-in]").textContent = checkIn;
    $("[data-check-out]").textContent = checkOut;
  }

  function renderReservation(reservation) {
    const formatted = formatReservation(reservation, state.locale);
    renderStayIdentity(formatted);
    $("[data-total]").textContent = formatted.total;
    $("[data-reservation-document-id]").textContent = formatted.id;
    $("[data-reservation-document-dates]").textContent = `${formatted.checkIn} – ${formatted.checkOut}`;
    $("[data-reservation-document-total]").textContent = formatted.total;
    renderDocumentSpecimen();
    renderCustomerWelcome();
    renderPoliceForms();
  }

  function renderPoliceForms() {
    const resource = $("[data-police-forms-resource]");
    const status = $("[data-police-forms-status]");
    const list = $("[data-police-forms-list]");
    if (!resource || !status || !list) return;
    resource.hidden = !state.reservation || !policeForms || policeForms.requiredPoliceForms === 0;
    if (resource.hidden) return;
    const validated = Number(policeForms.validatedPoliceFormCount || 0);
    const required = Number(policeForms.requiredPoliceForms || 0);
    status.textContent = validated >= required
      ? t("policeFormsComplete")
      : t("policeFormsPending").replace("{validated}", String(validated)).replace("{required}", String(required));
    list.replaceChildren();
    const byIndex = new Map((policeForms.forms || []).map((form) => [Number(form.travellerIndex), form]));
    for (let index = 1; index <= required; index += 1) {
      const form = byIndex.get(index);
      const stateKey = form?.status === "VALIDATED" ? "policeFormValidated" : form?.status === "SUBMITTED" ? "policeFormSubmitted" : "policeFormMissing";
      const item = documentRef.createElement("li");
      item.textContent = t("policeFormItem").replace("{index}", String(index)).replace("{status}", t(stateKey));
      list.append(item);
    }
  }

  function renderFinancialDocuments() {
    const list = $("[data-financial-documents-list]");
    if (!list) return;
    list.replaceChildren();
    for (const document of financialDocuments?.documents || []) {
      const item = documentRef.createElement("li");
      const statusKey = document.status === "AVAILABLE" ? "financialDocumentAvailable" : document.status === "DISABLED" ? "financialDocumentDisabled" : "financialDocumentNotConfigured";
      item.textContent = `${document.label} · ${t(statusKey)}`;
      list.append(item);
    }
  }

  function renderStayRequests() {
    const list = $("[data-stay-requests-list]");
    const notice = $("[data-stay-request-notice]");
    const signin = $("[data-stay-request-signin]");
    notice.textContent = stayRequestNotice ? t(stayRequestNotice) : "";
    signin.hidden = stayRequestNotice !== "stayRequestSession";
    list.replaceChildren();
    const requests = stayRequests?.requests || [];
    if (!requests.length) {
      const empty = documentRef.createElement("li");
      empty.textContent = t(!stayRequests ? "stayRequestLoading" : stayRequests.unavailable ? "stayRequestUnavailable" : "stayRequestEmpty");
      list.append(empty);
      return;
    }
    const statuses = {
      REQUESTED: "stayRequestRequested", IN_REVIEW: "stayRequestInReview", APPROVED: "stayRequestApproved",
      REJECTED: "stayRequestRejected", COMPLETED: "stayRequestCompleted",
    };
    for (const request of requests) {
      const item = documentRef.createElement("li");
      const label = documentRef.createElement("strong");
      const kind = request.kind === "CANCELLATION" ? t("stayRequestCancellation") : t("stayRequestModification");
      label.textContent = statuses[request.status]
        ? t("stayRequestStatus").replace("{kind}", kind).replace("{status}", t(statuses[request.status]))
        : kind;
      item.append(label);
      if (request.message) {
        const description = documentRef.createElement("p");
        description.textContent = request.message;
        item.append(description);
      }
      if (request.smoobu_delivery) {
        const delivery = documentRef.createElement("p");
        delivery.textContent = t(request.smoobu_delivery === "ACCEPTED" ? "stayRequestSmoobuSent" : "stayRequestSmoobuReview");
        item.append(delivery);
      }
      if (request.cancellation_workflow && request.status === "APPROVED" && !request.cancellation_state) {
        const offer = documentRef.createElement("p");
        offer.textContent = t("cancellationOffer").replace("{amount}", formatMoney(request.refund_minor, "EUR"));
        const confirm = documentRef.createElement("button");
        confirm.type = "button";
        confirm.className = "secondary-action";
        confirm.textContent = t(stayLinkPath ? "stayRequestSignin" : "cancellationAccept");
        confirm.addEventListener("click", () => {
          if (stayLinkPath) windowRef.location.assign("/#account");
          else void acceptStayCancellation(request, offer.textContent, confirm);
        });
        item.append(offer, confirm);
      }
      list.append(item);
    }
  }

  async function acceptStayCancellation(request, offer, button) {
    const reservationId = state.reservation?.id;
    if (!reservationId || button.disabled) return;
    if (!state.csrfToken) {
      stayRequestNotice = "stayRequestSession";
      renderStayRequests();
      return;
    }
    if (!windowRef.confirm(t("cancellationPrompt") + " " + offer)) return;
    button.disabled = true;
    try {
      await apiJson(API_ROUTES.acceptCancellation(reservationId, request.id), {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ refundMinor: request.refund_minor, locale: state.locale }),
      });
      if (state.screen === "account") await loadAccount();
    } catch (error) {
      stayRequestNotice = [401, 403].includes(error.status) ? "stayRequestSession" : "genericNetworkError";
      await loadStayRequests(reservationId);
    } finally {
      button.disabled = false;
    }
  }

  function renderAccountCancellations() {
    const section = $("[data-account-cancellations]");
    const list = $("[data-account-cancellations-list]");
    section.hidden = !accountCancellations.length;
    list.replaceChildren();
    for (const cancellation of accountCancellations) {
      const row = documentRef.createElement("li");
      const confirmed = cancellation.cancellation_state === "CONFIRMED";
      const label = documentRef.createElement("strong");
      label.textContent = t(confirmed ? "cancellationConfirmed" : "cancellationReview").replace("{id}", cancellation.reservation_id);
      row.append(label);
      if (confirmed && cancellation.refund_minor > 0) {
        const refund = documentRef.createElement("p");
        refund.textContent = t("cancellationRefundPending").replace("{amount}", formatMoney(cancellation.refund_minor, "EUR"));
        row.append(refund);
      }
      if (confirmed && cancellation.cancellation_confirmation && cancellation.cancellation_confirmation !== "ACCEPTED") {
        const email = documentRef.createElement("p");
        email.textContent = t("cancellationEmailReview");
        row.append(email);
      }
      list.append(row);
    }
  }

  function stayRequestReservation() {
    return stayLinkPath ? linkedStay?.reference : state.reservation?.id;
  }

  function stayRequestEndpoint(reservationId) {
    return stayLinkPath ? stayLinkPath + "requests" : API_ROUTES.stayRequests(reservationId);
  }

  async function loadStayRequests(reservationId) {
    const requests = await apiJson(stayRequestEndpoint(reservationId)).catch(() => ({ unavailable: true }));
    if (stayRequestReservation() !== reservationId) return;
    stayRequests = requests;
    renderStayRequests();
  }

  async function loadStayResources() {
    financialDocuments = null;
    renderFinancialDocuments();
    const reservationId = state.reservation?.id;
    if (!reservationId) return;
    const documents = await apiJson(API_ROUTES.financialDocuments(reservationId)).catch(() => null);
    if (state.reservation?.id !== reservationId) return;
    financialDocuments = documents;
    renderFinancialDocuments();
  }

  async function submitStayRequest(event) {
    event.preventDefault();
    const reservationId = stayRequestReservation();
    if (!reservationId) return;
    const form = event.currentTarget;
    const submit = form.querySelector("[data-stay-request-submit]");
    if (submit.disabled) return;
    const field = form.querySelector("[data-stay-request-message]");
    const kind = form.querySelector("[data-stay-request-kind]").value;
    const message = field.value.trim();
    if (!message || (!stayLinkPath && !state.csrfToken)) {
      stayRequestNotice = !message ? "stayRequestRequired" : "stayRequestSession";
      renderStayRequests();
      if (!message) field.focus();
      return;
    }
    stayRequestNotice = null;
    renderStayRequests();
    submit.disabled = true;
    try {
      const result = await apiJson(stayRequestEndpoint(reservationId), {
        method: "POST",
        headers: stayLinkPath ? {} : { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ kind, message }),
      });
      if (stayRequestReservation() !== reservationId) return;
      field.value = "";
      stayRequestNotice = result.alreadyOpen ? "stayRequestAlreadyOpen" : {
        ACCEPTED: "stayRequestSmoobuSent", REVIEW: "stayRequestSmoobuReview",
      }[result.smoobu_delivery] ?? "stayRequestSent";
      renderStayRequests();
      await loadStayRequests(reservationId);
    } catch (error) {
      if (stayRequestReservation() !== reservationId) return;
      stayRequestNotice = stayLinkPath && [401, 403, 404].includes(error.status)
        ? "privateStayLinkRequired"
        : [401, 403].includes(error.status) ? "stayRequestSession" : "genericNetworkError";
      renderStayRequests();
    } finally {
      submit.disabled = false;
    }
  }

  function renderAccountHistory() {
    const list = $("[data-reservation-history]");
    if (!list) return;
    list.replaceChildren();
    for (const reservation of accountReservations) {
      const formatted = formatReservation(reservation, state.locale);
      const item = documentRef.createElement("li");
      const button = documentRef.createElement("button");
      button.type = "button";
      button.setAttribute("aria-pressed", String(reservation.id === state.reservation?.id));
      button.textContent = t("accountHistoryItem")
        .replace("{arrival}", formatted.checkIn)
        .replace("{departure}", formatted.checkOut)
        .replace("{total}", formatted.total);
      button.addEventListener("click", () => selectAccountReservation(reservation));
      item.append(button);
      list.append(item);
    }
    $("[data-account-history-empty]").hidden = accountReservations.length > 0;
  }

  let stayGuideRequest;
  const arrivalUnlockInstructions = $("#arrival-unlock-instructions");
  $("[data-arrival-note-link]").addEventListener("click", event => {
    event.preventDefault();
    arrivalUnlockInstructions.focus({ preventScroll: true });
    arrivalUnlockInstructions.scrollIntoView({ block: "nearest" });
  });

  function renderGuideArrival(details = {}) {
    const section = $("[data-guide-arrival]");
    let hasDetails = false;
    for (const group of section.querySelectorAll("[data-arrival-group]")) {
      let hasValues = false;
      for (const field of group.querySelectorAll("[data-arrival-detail]")) {
        const value = details[field.dataset.arrivalDetail] ?? "";
        field.textContent = value;
        field.closest("div").hidden = !value;
        hasValues ||= Boolean(value);
      }
      group.hidden = !hasValues;
      hasDetails ||= hasValues;
    }
    section.hidden = !hasDetails;
    arrivalUnlockInstructions.hidden = !details.igloohomeCode;
  }

  async function loadStayWeather(locale, signal) {
    const section = $("[data-stay-weather]");
    const status = $("[data-stay-weather-status]");
    const table = $("[data-stay-weather-table]");
    const rows = table.tBodies[0];
    const from = linkedStay?.arrival ?? state.reservation?.itinerary.checkIn;
    const to = linkedStay?.departure ?? state.reservation?.itinerary.checkOut;
    for (const link of section.querySelectorAll("a[hreflang]")) link.hidden = link.hreflang !== locale;
    table.hidden = true;
    rows.replaceChildren();
    status.textContent = t("stayWeatherLoading");
    section.hidden = false;
    try {
      const route = stayLinkPath ? `${stayLinkPath}weather` : API_ROUTES.stayWeather(state.reservation.id);
      const { days } = await apiJson(route, { signal });
      if (signal.aborted) return;
      const stayDays = days?.filter(({ date }) => date >= from && date <= to) ?? [];
      if (!stayDays.length) {
        status.textContent = days ? t(days.length ? "stayWeatherOutsideRange" : "stayWeatherUnavailable") : "";
        return;
      }
      const dateFormat = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
        weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
      });
      const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
      for (const { date, low, high, precipitationChance, pictocode } of stayDays) {
        const row = rows.insertRow();
        const day = documentRef.createElement("th");
        const dayContent = documentRef.createElement("span");
        const icon = documentRef.createElement("span");
        const time = documentRef.createElement("time");
        day.scope = "row";
        dayContent.className = "stay-weather-day";
        icon.className = "stay-weather-icon";
        const condition = DAILY_WEATHER_ICONS[pictocode] ?? (precipitationChance >= 50 ? "Precipitation" : null);
        if (condition) {
          icon.dataset.condition = condition;
          icon.setAttribute("role", "img");
          icon.setAttribute("aria-label", t(`weatherIcon${condition}`));
        } else {
          icon.setAttribute("aria-hidden", "true");
        }
        time.dateTime = date;
        time.textContent = dateFormat.format(new Date(`${date}T12:00:00Z`));
        dayContent.append(icon, time);
        day.append(dayContent);
        row.append(day);
        row.insertCell().textContent = `${Math.round(low)}° / ${Math.round(high)}°`;
        row.insertCell().textContent = precipitationChance === null ? "—" : percent.format(precipitationChance / 100);
      }
      status.textContent = "";
      table.hidden = false;
    } catch {
      if (!signal.aborted) status.textContent = t("stayWeatherUnavailable");
    }
  }

  async function loadStayGuide() {
    stayGuideRequest?.abort();
    const request = new AbortController();
    stayGuideRequest = request;
    const guide = $('[data-stay-guide]');
    const status = $('[data-stay-guide-status]');
    const content = $('[data-stay-guide-sections]');
    const downloads = $('[data-stay-guide-downloads]');
    const locale = state.locale;
    guide.hidden = false;
    void loadStayWeather(locale, request.signal);
    const expanded = [...content.querySelectorAll("details[open]")].map(section => section.dataset.guideSection);
    content.replaceChildren();
    renderGuideArrival();
    downloads.hidden = true;
    status.textContent = t("stayGuideLoading");
    try {
      const guideRoute = stayLinkPath
        ? `${stayLinkPath}guide?locale=${locale}`
        : API_ROUTES.stayGuide(state.reservation.id, locale);
      const { sections, pdfLocales = [], ...arrivalDetails } = await apiJson(guideRoute, { signal: request.signal });
      if (request.signal.aborted) return;
      renderGuideArrival(arrivalDetails);
      if (pdfLocales.includes(locale)) {
        const link = downloads.querySelector('a');
        link.href = stayLinkPath
          ? `${stayLinkPath}guide/${locale}.pdf`
          : `/api/v1/me/reservations/${encodeURIComponent(state.reservation.id)}/guide/${locale}.pdf`;
        link.lang = locale;
        downloads.hidden = false;
      }
      for (const { id, title, groups } of sections) {
        const section = documentRef.createElement("details");
        section.dataset.guideSection = id;
        section.open = expanded.includes(id);
        const summary = documentRef.createElement("summary");
        summary.textContent = title;
        section.append(summary);
        if (id === "ski") {
          const image = documentRef.createElement("img");
          image.className = "stay-guide-illustration";
          image.src = "/assets/stay-guide/winter.webp";
          image.alt = t("stayGuideWinterAlt");
          image.width = 1000;
          image.height = 315;
          image.loading = "lazy";
          image.decoding = "async";
          section.append(image);
        }
        for (const [label, ...items] of groups) {
          const heading = documentRef.createElement("h4");
          heading.textContent = label;
          section.append(heading);
          if (items.length === 1) {
            const paragraph = documentRef.createElement("p");
            paragraph.textContent = items[0];
            section.append(paragraph);
            continue;
          }
          const list = documentRef.createElement("ul");
          for (const item of items) {
            const bullet = documentRef.createElement("li");
            bullet.textContent = item;
            list.append(bullet);
          }
          section.append(list);
        }
        content.append(section);
      }
      status.textContent = "";
    } catch {
      if (!request.signal.aborted) status.textContent = t("stayGuideUnavailable");
    }
  }

  function selectAccountReservation(reservation) {
    if (state.reservation?.id !== reservation.id) {
      clearDocumentSpecimen();
      customerWelcome = null;
      policeForms = null;
      financialDocuments = null;
      stayRequests = null;
      stayRequestNotice = null;
      $("[data-stay-request-form]").reset();
    }
    state = transition(state, { type: "ACCOUNT_LOADED", reservation });
    renderStayRequests();
    void loadStayRequests(reservation.id);
    renderReservation(reservation);
    renderAccountHistory();
    if (smoobuGuestAccessEnabled) {
      void loadStayGuide();
    } else {
      void loadCustomerWelcome();
      void loadPoliceForms();
      void loadStayResources();
    }
    $("[data-account-history]").hidden = false;
    $("[data-reservation]").hidden = false;
  }

  async function loadPoliceForms() {
    policeForms = null;
    renderPoliceForms();
    if (!state.reservation?.id) return;
    try {
      policeForms = await apiJson(API_ROUTES.customerPoliceForms(state.reservation.id));
    } catch {
      policeForms = null;
    }
    renderPoliceForms();
  }

  function renderCustomerWelcome() {
    const section = $('[data-customer-welcome]');
    const content = $('[data-customer-welcome-content]');
    const status = $('[data-customer-welcome-status]');
    const isCurrent = customerWelcome?.releaseStatus === 'RELEASED'
      && customerWelcome.locale === state.locale
      && customerWelcome.reservationId === state.reservation?.id
      && welcomePreviewState !== 'offline';
    section.hidden = !state.reservation;
    content.hidden = !isCurrent;
    const copy = CUSTOMER_WELCOME_COPY[state.locale];
    let statusText = customerWelcomeError ? copy.error : copy.loading;
    if (welcomePreviewState === 'offline') statusText = copy.offline;
    else if (customerWelcome?.releaseStatus === 'LOCKED') statusText = copy.locked;
    else if (customerWelcome?.releaseStatus === 'EXPIRED') statusText = copy.expired;
    else if (isCurrent) statusText = copy.released.replace('{version}', String(customerWelcome.version));
    status.textContent = statusText;
    status.hidden = !state.reservation;
    if (isCurrent) {
      $('[data-customer-welcome-title]').textContent = customerWelcome.content.title;
      $('[data-customer-welcome-body]').textContent = customerWelcome.content.body;
    }
  }

  async function loadCustomerWelcome({ demoRelease = false } = {}) {
    const reservationId = state.reservation?.id;
    const locale = state.locale;
    if (!reservationId || ownerHost || smoobuGuestAccessEnabled) return;
    const requestId = ++customerWelcomeRequestId;
    customerWelcome = null;
    customerWelcomeError = false;
    renderCustomerWelcome();
    try {
      const demoKey = demoRelease ? windowRef.__CN_LOCAL_DEMO__?.mailKey : null;
      const result = await apiJson(API_ROUTES.customerWelcome(reservationId, locale, Boolean(demoKey)), {
        headers: demoKey ? { 'X-Demo-Mail-Key': demoKey } : {},
      });
      if (requestId !== customerWelcomeRequestId || state.reservation?.id !== reservationId || state.locale !== locale) return;
      if (result.environment !== "SYNTHETIC_REVIEW_FIXTURE" || result.reservationId !== reservationId
        || result.locale !== locale || !['LOCKED', 'RELEASED', 'EXPIRED'].includes(result.releaseStatus)) {
        throw new Error("INVALID_CUSTOMER_WELCOME");
      }
      if (result.releaseStatus === 'RELEASED') {
        if (!Number.isSafeInteger(result.version) || result.protectedContentIncluded !== true
          || !result.content?.title || !result.content?.body) throw new Error("INVALID_RELEASED_WELCOME");
      } else if (Object.hasOwn(result, 'content') || Object.hasOwn(result, 'version') || Object.hasOwn(result, 'sha256')) {
        throw new Error("UNRELEASED_WELCOME_CONTENT");
      }
      customerWelcome = result;
      renderCustomerWelcome();
    } catch {
      if (requestId !== customerWelcomeRequestId || state.reservation?.id !== reservationId || state.locale !== locale) return;
      customerWelcome = null;
      customerWelcomeError = true;
      renderCustomerWelcome();
    }
  }

  function renderDocumentSpecimenStatus() {
    const node = $("[data-document-specimen-status]");
    if (!documentSpecimenStatus) {
      node.textContent = "";
      node.hidden = true;
      node.classList.remove("is-error");
      return;
    }
    let message = "";
    if (documentSpecimenStatus.kind === "working") message = t("documentSpecimenWorking");
    else if (documentSpecimenStatus.kind === "success") {
      message = t("documentSpecimenSuccess")
        .replace("{sequence}", String(documentSpecimenStatus.sequence))
        .replace("{sha256}", String(documentSpecimenStatus.sha256));
    } else if (documentSpecimenStatus.kind === "access") message = t("documentSpecimenAccessError");
    else if (documentSpecimenStatus.kind === "locale") message = t("documentSpecimenInvalidLocale");
    else message = t("documentSpecimenError");
    node.textContent = message;
    node.hidden = false;
    node.classList.toggle("is-error", ["error", "access", "locale"].includes(documentSpecimenStatus.kind));
  }

  function renderDocumentSpecimen() {
    const createButton = $("[data-document-specimen-create]");
    const metadata = $("[data-document-specimen-metadata]");
    const actions = $("[data-document-specimen-actions]");
    createButton.disabled = documentSpecimenBusy || !state.reservation || ownerHost;
    createButton.setAttribute("aria-busy", String(documentSpecimenBusy));
    if (documentSpecimen) {
      const localeLabels = { fr: "Français", en: "English", es: "Español" };
      const displayLocale = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
      const timestamp = new Date(documentSpecimen.createdAt);
      const created = Number.isNaN(timestamp.getTime())
        ? String(documentSpecimen.createdAt)
        : new Intl.DateTimeFormat(displayLocale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(timestamp);
      $("[data-document-specimen-id]").textContent = documentSpecimen.documentId;
      $("[data-document-specimen-sequence]").textContent = String(documentSpecimen.sequence);
      $("[data-document-specimen-locale]").textContent = localeLabels[documentSpecimen.locale] || documentSpecimen.locale;
      $("[data-document-specimen-created]").textContent = created;
      $("[data-document-specimen-hash]").textContent = documentSpecimen.sha256;
    }
    metadata.hidden = !documentSpecimen;
    actions.hidden = !documentSpecimenHtml;
    renderDocumentSpecimenStatus();
  }

  function setDocumentSpecimenStatus(status, { focus = false } = {}) {
    documentSpecimenStatus = status;
    renderDocumentSpecimenStatus();
    if (focus) $("[data-document-specimen-status]").focus();
  }

  function clearDocumentSpecimen() {
    documentSpecimenRequestToken += 1;
    documentSpecimen = null;
    documentSpecimenHtml = null;
    documentSpecimenBusy = false;
    documentSpecimenStatus = null;
    renderDocumentSpecimen();
  }

  async function fetchDocumentSpecimenHtml(downloadPath, reservationId, documentId) {
    let target;
    try { target = new URL(downloadPath, windowRef.location.origin); }
    catch { throw Object.assign(new Error("INVALID_DOWNLOAD_PATH"), { code: "INVALID_DOWNLOAD_PATH" }); }
    const prefix = `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/documents/`;
    const expectedPath = `${prefix}${encodeURIComponent(documentId)}`;
    if (target.origin !== windowRef.location.origin || target.pathname !== expectedPath || target.search || target.hash) {
      throw Object.assign(new Error("INVALID_DOWNLOAD_PATH"), { code: "INVALID_DOWNLOAD_PATH" });
    }
    const response = await windowRef.fetch(target.pathname, {
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "text/html" },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw Object.assign(new Error(body.code || "DOCUMENT_REQUEST_FAILED"), {
        status: response.status,
        code: body.code || "DOCUMENT_REQUEST_FAILED",
      });
    }
    const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (contentType !== "text/html") throw Object.assign(new Error("INVALID_DOCUMENT_CONTENT_TYPE"), { code: "INVALID_DOCUMENT_CONTENT_TYPE" });
    const html = await response.text();
    if (!html.trim()) throw Object.assign(new Error("EMPTY_DOCUMENT"), { code: "EMPTY_DOCUMENT" });
    return html;
  }

  async function createDocumentSpecimen() {
    if (ownerHost || !state.reservation || documentSpecimenBusy) return;
    const reservationId = state.reservation.id;
    const requestToken = ++documentSpecimenRequestToken;
    const isCurrentRequest = () => requestToken === documentSpecimenRequestToken
      && state.reservation?.id === reservationId;
    documentSpecimenBusy = true;
    documentSpecimen = null;
    documentSpecimenHtml = null;
    setDocumentSpecimenStatus({ kind: "working" });
    renderDocumentSpecimen();
    try {
      const locale = state.locale;
      const metadata = await apiJson(API_ROUTES.documentSpecimen(reservationId), {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ locale }),
      });
      if (!isCurrentRequest()) return;
      if (!metadata.documentId || !Number.isInteger(Number(metadata.sequence))
        || metadata.locale !== locale || !/^[a-f0-9]{64}$/i.test(String(metadata.sha256 ?? ""))
        || !metadata.createdAt || !metadata.downloadPath) {
        throw Object.assign(new Error("INVALID_DOCUMENT_METADATA"), { code: "INVALID_DOCUMENT_METADATA" });
      }
      documentSpecimen = metadata;
      renderDocumentSpecimen();
      const html = await fetchDocumentSpecimenHtml(metadata.downloadPath, reservationId, metadata.documentId);
      if (!isCurrentRequest()) return;
      documentSpecimenHtml = html;
      setDocumentSpecimenStatus({ kind: "success", sequence: metadata.sequence, sha256: metadata.sha256 }, { focus: true });
    } catch (error) {
      if (!isCurrentRequest()) return;
      if (error.status === 401) {
        clearDocumentSpecimen();
        state = transition(state, { type: "START_SIGNIN" });
        setAuthStage("email");
        showScreen("signin");
        emailInput.focus();
        setStatus(t("sessionExpired"), "error");
      } else {
        setDocumentSpecimenStatus({
          kind: error.status === 404 ? "access" : error.code === "INVALID_LOCALE" ? "locale" : "error",
        }, { focus: true });
      }
    } finally {
      if (isCurrentRequest()) {
        documentSpecimenBusy = false;
        renderDocumentSpecimen();
      }
    }
  }

  function downloadDocumentSpecimen() {
    if (!documentSpecimen || !documentSpecimenHtml) return;
    const blobUrl = URL.createObjectURL(new Blob([documentSpecimenHtml], { type: "text/html;charset=utf-8" }));
    const anchor = documentRef.createElement("a");
    anchor.href = blobUrl;
    anchor.download = `stay-confirmation-specimen-${documentSpecimen.locale}-${documentSpecimen.sequence}.html`;
    anchor.hidden = true;
    documentRef.body.append(anchor);
    anchor.click();
    anchor.remove();
    windowRef.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  }

  function openDocumentSpecimen() {
    if (!documentSpecimen || !documentSpecimenHtml) return;
    const blobUrl = URL.createObjectURL(new Blob([documentSpecimenHtml], { type: "text/html;charset=utf-8" }));
    const anchor = documentRef.createElement("a");
    anchor.href = blobUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.hidden = true;
    documentRef.body.append(anchor);
    anchor.click();
    anchor.remove();
    windowRef.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  }

  function formatMoney(amountMinor, currency = "EUR") {
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    return new Intl.NumberFormat(localeName, { style: "currency", currency }).format(amountMinor / 100);
  }

  function renderCalendar() {
    const monthNode = $("[data-calendar-month]");
    const daysNode = $("[data-calendar-days]");
    const weekdaysNode = $("[data-calendar-weekdays]");
    if (!monthNode || !daysNode || !state.calendarMonth) return;
    const [year, month] = state.calendarMonth.split("-").map(Number);
    const locale = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const first = new Date(Date.UTC(year, month - 1, 1));
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    monthNode.textContent = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
    weekdaysNode.replaceChildren();
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date(Date.UTC(2024, 0, 1 + offset));
      const day = documentRef.createElement("span");
      day.textContent = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(date);
      weekdaysNode.append(day);
    }
    daysNode.replaceChildren();
    const offset = (first.getUTCDay() + 6) % 7;
    const checkIn = $("[data-booking-dates] [name=from]").value;
    const checkOut = $("[data-booking-dates] [name=to]").value;
    const today = new Date().toISOString().slice(0, 10);
    const statusByDate = new Map((state.calendarNights || []).map((night) => [night.date, night]));
    for (let index = 0; index < 42; index += 1) {
      const dayNumber = index - offset + 1;
      const cell = documentRef.createElement(dayNumber < 1 || dayNumber > count ? "span" : "button");
      if (dayNumber < 1 || dayNumber > count) {
        cell.className = "calendar-empty";
      } else {
        const day = String(dayNumber).padStart(2, "0");
        const dateValue = `${year}-${String(month).padStart(2, "0")}-${day}`;
        const night = statusByDate.get(dateValue);
        const status = night?.status;
        const past = dateValue < today;
        cell.type = "button";
        cell.className = "calendar-day";
        cell.dataset.calendarDate = dateValue;
        const dayNumberLabel = documentRef.createElement("span");
        dayNumberLabel.textContent = String(dayNumber);
        cell.append(dayNumberLabel);
        if (night?.priceMinor !== undefined) {
          const price = documentRef.createElement("small");
          price.className = "calendar-day-price";
          price.textContent = formatMoney(night.priceMinor, night.priceCurrency || "EUR");
          cell.append(price);
        }
        const longDate = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${dateValue}T12:00:00Z`));
        cell.setAttribute("aria-label", `${longDate}${status ? ` · ${t(status === "AVAILABLE" ? "available" : "unavailable")}` : ""}`);
        if (status === "AVAILABLE") cell.classList.add("calendar-open");
        if (status === "UNAVAILABLE") cell.classList.add("calendar-closed");
        if (past) {
          cell.classList.add("calendar-past");
          cell.disabled = true;
        }
        if (dateValue === checkIn || dateValue === checkOut) {
          cell.classList.add("calendar-selected");
          cell.setAttribute("aria-pressed", "true");
        }
        if (checkIn && checkOut && dateValue > checkIn && dateValue < checkOut) cell.classList.add("calendar-in-range");
      }
      daysNode.append(cell);
    }
  }

  async function loadCalendarMonth(monthValue) {
    state.calendarMonth = monthValue;
    state.calendarNights = [];
    renderCalendar();
    const [year, month] = monthValue.split("-").map(Number);
    const from = `${year}-${String(month).padStart(2, "0")}-01`;
    const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
    try {
      const projection = await apiJson(`${API_ROUTES.availability}?from=${from}&to=${next}&view=month`, { headers: smoobuConfigured ? localDemoHeaders() : {} });
      if (state.calendarMonth !== monthValue) return;
      state.calendarNights = projection.nights;
      renderCalendar();
    } catch {
      if (state.calendarMonth === monthValue) setStatus(t("genericNetworkError"), "error");
    }
  }

  function monthForDate(value) {
    return value ? value.slice(0, 7) : new Date().toISOString().slice(0, 7);
  }

  async function openAvailability() {
    if (ownerHost) { showScreen("signin"); return; }
    showScreen("availability");
    const from = $("[data-booking-dates] [name=from]").value;
    await loadCalendarMonth(monthForDate(from));
    const to = $("[data-booking-dates] [name=to]").value;
    if (from && to) await checkDates();
  }

  async function selectCalendarDate(value) {
    const from = $("[data-booking-dates] [name=from]");
    const to = $("[data-booking-dates] [name=to]");
    const instruction = $("[data-calendar-instruction]");
    if (!from.value || (to.value && value > from.value) || value <= from.value) {
      from.value = value;
      to.value = "";
      state.quote = null;
      state.bookingInput = null;
      state.availability = null;
      renderQuotePlaceholder("quoteChooseDates");
      $("[data-unavailable-stay]").hidden = true;
      instruction.textContent = t("calendarChooseDeparture");
    } else {
      to.value = value;
      instruction.textContent = t("calendarSelected");
      await checkDates();
    }
    const selectedMonth = monthForDate(from.value);
    if (state.calendarMonth !== selectedMonth) await loadCalendarMonth(selectedMonth);
    renderCalendar();
  }

  function renderQuotePlaceholder(key, count) {
    const empty = $("[data-quote-empty]");
    if (!empty) return;
    empty.textContent = count === undefined ? t(key) : t(key).replace("{count}", String(count));
    empty.hidden = false;
    $("[data-quote-details]").hidden = true;
    const bookingEntry = $("[data-booking-entry]");
    bookingEntry.disabled = true;
    bookingEntry.setAttribute("aria-disabled", "true");
    state.quote = null;
    if (guestCheckoutEnabled) syncGuestCheckoutSubmit();
    renderSmoobuTest();
  }

  function renderRefundableDeposit(section, depositMinor, currency = "EUR") {
    const row = $(`[data-guest-deposit="${section}"]`);
    row.hidden = !guestCheckoutEnabled || !depositMinor;
    if (row.hidden) return;
    row.querySelector("[data-deposit-label]").textContent = t("refundableDeposit");
    row.querySelector("[data-deposit-amount]").textContent = formatMoney(depositMinor, currency);
  }

  function renderCleaningFee(section, { cleaningFeeMinor, touristTaxMinor = 0, totalMinor, currency = "EUR" }) {
    const row = $(`[data-guest-cleaning="${section}"]`);
    row.hidden = !cleaningFeeMinor;
    if (row.hidden) return;
    row.querySelector("[data-cleaning-amount]").textContent = formatMoney(cleaningFeeMinor, currency);
    const accommodation = row.querySelector("[data-cleaning-accommodation]");
    if (accommodation) accommodation.textContent = formatMoney(totalMinor - cleaningFeeMinor - touristTaxMinor, currency);
  }

  function renderTouristTax(section, { touristTaxMinor, currency = "EUR" }) {
    const row = $(`[data-guest-tourist-tax="${section}"]`);
    row.hidden = !touristTaxMinor;
    if (!row.hidden) row.querySelector("[data-tourist-tax-amount]").textContent = formatMoney(touristTaxMinor, currency);
  }

  function renderQuote(quote) {
    const smoobu = quote.environment === "SMOOBU_READ_ONLY";
    if (smoobu && quote.totalMinor === null) {
      const message = {
        PROVIDER_PRICE_NOT_CONFIGURED: "providerPriceMissing",
        PROVIDER_OBSERVATION_UNKNOWN: "providerPriceUnknown",
        PROVIDER_MINIMUM_STAY: "providerMinimumStay",
        PROVIDER_GUEST_LIMIT: "providerGuestLimit",
      }[quote.warningCode] ?? "quoteUnavailable";
      renderQuotePlaceholder(message, quote.minimumNights ?? quote.maxGuests);
      state.quote = quote;
      return;
    }
    const lineItems = Array.isArray(quote.lineItems) ? quote.lineItems : [];
    const accommodation = lineItems[0] || { amountMinor: 0, currency: "EUR" };
    const fees = lineItems.slice(1).reduce((total, item) => ({
      amountMinor: total.amountMinor + Number(item?.amountMinor || 0),
      currency: item?.currency || total.currency,
    }), { amountMinor: 0, currency: accommodation.currency || "EUR" });
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = (value) => new Intl.DateTimeFormat(localeName, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
    const details = t("quoteStayDetails")
      .replace("{arrival}", formatDate(quote.stay.checkIn))
      .replace("{departure}", formatDate(quote.stay.checkOut))
      .replace("{nights}", String(quote.stay.nights));
    $("[data-quote-period]").textContent = details;
    $("[data-quote-accommodation]").textContent = formatMoney(accommodation.amountMinor, accommodation.currency);
    if (smoobu) {
      $("[data-quote-accommodation]").previousElementSibling.textContent = t(quote.cleaningFeeMinor || quote.touristTaxMinor ? "cleaningAccommodation" : "quoteAccommodation");
    }
    $("[data-quote-fees]").parentElement.hidden = smoobu;
    $("[data-quote-fees]").textContent = formatMoney(fees.amountMinor, fees.currency);
    renderCleaningFee("quote", { ...quote, currency: accommodation.currency });
    renderTouristTax("quote", { ...quote, currency: accommodation.currency });
    renderRefundableDeposit("quote", quote.depositMinor, accommodation.currency);
    $("[data-quote-total]").textContent = formatMoney(quote.paymentTotalMinor ?? quote.totalMinor, accommodation.currency);
    $("[data-quote-empty]").hidden = true;
    $("[data-quote-details]").hidden = false;
    const bookingEntry = $("[data-booking-entry]");
    const closed = smoobu && (!guestCheckoutEnabled || !quote.bookable);
    bookingEntry.hidden = closed;
    bookingEntry.disabled = closed;
    bookingEntry.setAttribute("aria-disabled", String(closed));
    renderSmoobuTest();
  }

  function renderSmoobuTest() {
    if (!smoobuTestEnabled) return;
    const form = $("[data-smoobu-checkout-form]");
    const message = smoobuTestBusy ? "smoobuTestBusy" : smoobuTestMessage
      ?? (smoobuTestBooking?.state === "confirmed" ? ({ paid: "smoobuStripePaid", verified: "smoobuStripePending", open: "smoobuStripeOpen" }[smoobuTestBooking.stripeState] ?? "smoobuTestConfirmed")
        : smoobuTestBooking?.state === "cancelled" ? "smoobuTestCancelled" : null);
    form.setAttribute("aria-busy", String(smoobuTestBusy));
    $("[data-smoobu-test-result]").textContent = message
      ? t(message).replace("{id}", String(smoobuTestBooking?.bookingId ?? "")) : "";
    $("[data-smoobu-test-create]").disabled = smoobuTestBusy || Boolean(smoobuTestBooking)
      || state.quote?.environment !== "SMOOBU_READ_ONLY" || !state.quote.totalMinor;
    $("[data-smoobu-test-status]").disabled = smoobuTestBusy;
    const pay = $("[data-smoobu-test-pay]");
    pay.hidden = !smoobuStripeEnabled || smoobuTestBooking?.state !== "confirmed"
      || ![null, "creating", "open"].includes(smoobuTestBooking.stripeState);
    pay.disabled = smoobuTestBusy;
    const cancel = $("[data-smoobu-test-cancel]");
    cancel.hidden = smoobuTestBooking?.state !== "confirmed";
    cancel.disabled = smoobuTestBusy;
    const reset = $("[data-smoobu-test-reset]");
    reset.hidden = smoobuTestBooking?.state !== "cancelled";
    reset.disabled = smoobuTestBusy;
    const link = $("[data-smoobu-test-link]");
    link.hidden = !smoobuTestBooking;
    if (smoobuTestBooking) link.href = "https://login.smoobu.com/fr/booking/detail/" + encodeURIComponent(smoobuTestBooking.bookingId);
  }

  async function submitSmoobuTest(action, body) {
    if (!smoobuTestEnabled || smoobuTestBusy || !$("[data-smoobu-checkout-form]").reportValidity()) return;
    smoobuTestBusy = true;
    smoobuTestMessage = null;
    renderSmoobuTest();
    try {
      const result = await apiJson("/__test/smoobu/" + action, {
        method: "POST",
        headers: { "X-Smoobu-Test-Key": $("[data-smoobu-test-key]").value.trim() },
        body: JSON.stringify(body),
      });
      if (action === "stripe-session") {
        windowRef.location.assign(result.checkoutUrl);
        return;
      }
      if (action === "reset") {
        smoobuTestBooking = null;
        smoobuTestRequest = null;
        smoobuTestMessage = "smoobuTestReady";
        const month = state.calendarMonth;
        if (month) void loadCalendarMonth(month);
        void checkDates();
        return;
      }
      smoobuTestBooking = result;
    } catch (error) {
      smoobuTestMessage = {
        SMOOBU_TEST_ACCESS_DENIED: "smoobuTestDenied",
        SMOOBU_TEST_BOOKING_NOT_FOUND: "smoobuTestNotFound",
        SMOOBU_TEST_QUOTE_CHANGED: "smoobuTestQuoteChanged",
        SMOOBU_TEST_SLOT_ALREADY_USED: "smoobuTestSlotUsed",
        SMOOBU_TEST_STRIPE_PENDING: "smoobuStripePending",
        SMOOBU_TEST_STRIPE_UNAVAILABLE: "smoobuStripePending",
      }[error.code] ?? "smoobuTestPending";
    } finally {
      smoobuTestBusy = false;
      renderSmoobuTest();
    }
  }

  function renderBookingSummary() {
    if (!state.quote) return;
    if (guestCheckoutEnabled) void loadBookingTerms();
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = (value) => new Intl.DateTimeFormat(localeName, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
    $("[data-booking-summary-period]").textContent = t("quoteStayDetails")
      .replace("{arrival}", formatDate(state.quote.stay.checkIn))
      .replace("{departure}", formatDate(state.quote.stay.checkOut))
      .replace("{nights}", String(state.quote.stay.nights));
    renderCleaningFee("summary", state.quote);
    renderTouristTax("summary", state.quote);
    renderRefundableDeposit("summary", state.quote.depositMinor);
    const amount = state.quote.paymentTotalMinor ?? state.quote.totalMinor;
    $("[data-booking-summary-total]").textContent = amount === null ? "—" : formatMoney(amount, "EUR");
  }

  function renderGuestPartyOptions() {
    const capacity = Number($("[data-smoobu-guests]").max);
    const adultSelect = $("[data-guest-adults]");
    const childSelect = $("[data-guest-children]");
    adultSelect.disabled = childSelect.disabled = !capacity;
    if (!capacity) return;
    const { adults, children } = guestParty;
    function renderOptions(select, min, max, selected) {
      const options = [];
      for (let count = min; count <= max; count++) {
        const option = documentRef.createElement("option");
        option.value = String(count);
        option.textContent = String(count);
        options.push(option);
      }
      select.replaceChildren(...options);
      select.value = String(selected);
    }
    renderOptions(adultSelect, 1, capacity - children, adults);
    renderOptions(childSelect, 0, capacity - adults, children);
  }

  function formatGuestParty({ adults, children }) {
    const adultLabel = t(adults === 1 ? "adultOne" : "adultOther").replace("{count}", String(adults));
    if (children === 0) return adultLabel;
    const childLabel = t(children === 1 ? "childOne" : "childOther").replace("{count}", String(children));
    return adultLabel + " · " + childLabel;
  }

  function renderDemoCheckout() {
    if (!state.demoHold) return;
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = (value) => new Intl.DateTimeFormat(localeName, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
    const hold = state.demoHold;
    $("[data-demo-checkout-period]").textContent = `${formatDate(hold.checkIn)} – ${formatDate(hold.checkOut)}`;
    $("[data-demo-checkout-party]").textContent = hold.guestCount === 1 ? t("travellerCountOne") : t("travellerCountOther").replace("{count}", String(hold.guestCount));
    $("[data-demo-checkout-total]").textContent = formatMoney(hold.totalMinor, hold.currency);
    $("[data-demo-checkout-expiry]").textContent = new Intl.DateTimeFormat(localeName, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(hold.expiresAt));
    const statusKey = state.stripeAttempt ? ({ OPEN: "demoCheckoutOpen", CREATING: "demoCheckoutReturnedPending", VERIFYING: "demoCheckoutReturnedPending", PAYMENT_VERIFIED: "demoCheckoutSuccess", EXPIRED: "demoCheckoutExpired", MANUAL_REVIEW: "demoCheckoutReturnedPending" }[state.stripeAttempt.status] || "demoCheckoutReturnedPending") : ({
      ACTIVE: state.demoReturnReceived ? "demoCheckoutReturnedPending" : "demoCheckoutOpen",
      SIMULATED_SUCCEEDED: "demoCheckoutSuccess",
      SIMULATED_FAILED: "demoCheckoutFailure",
      EXPIRED: "demoCheckoutExpired",
    }[hold.status] || "demoUnavailable");
    $("[data-demo-checkout-state]").textContent = t(statusKey);
    if (state.stripeReturnOutcome === "cancelled") {
      $("[data-demo-checkout-state]").textContent = ({
        fr: "Le paiement a été annulé. Aucune réservation n’est confirmée.",
        en: "Payment was cancelled. No booking has been confirmed.",
        es: "El pago se canceló. No se ha confirmado ninguna reserva.",
      })[state.locale];
    }
    const hideHoldExpiry = state.stripeAttempt?.status === "PAYMENT_VERIFIED";
    $(`[data-i18n="demoHoldExpires"]`).hidden = hideHoldExpiry;
    $(`[data-demo-checkout-expiry]`).hidden = hideHoldExpiry;
    if (windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled && state.stripeAttempt) {
      $(`[data-demo-checkout-state]`).textContent = stripeAttemptMessage(state.stripeAttempt.status);
    }
    const accountEntry = $(`[data-paid-account-entry]`);
    if (accountEntry) {
      accountEntry.hidden = state.stripeAttempt?.status !== "PAYMENT_VERIFIED";
      accountEntry.textContent = ({ fr: "Accéder à mon compte voyageur", en: "Open my guest account", es: "Acceder a mi cuenta de viajero" })[state.locale];
    }
  }

  function stripeAttemptMessage(status) {
    const messages = {
      fr: { OPEN: "Session Stripe de test prête. Le paiement reste en attente du webhook.", VERIFYING: "Événement reçu; vérification côté serveur en cours.", PAYMENT_VERIFIED: "Paiement de test vérifié par le serveur et enregistré dans la démonstration locale.", EXPIRED: "Session Stripe de test expirée; paiement non confirmé.", MANUAL_REVIEW: "Événement reçu mais nécessite une vérification du propriétaire." },
      en: { OPEN: "Stripe test session is ready. Payment remains pending until the webhook arrives.", VERIFYING: "Event received; server verification is in progress.", PAYMENT_VERIFIED: "Test payment verified by the server and recorded in this local demo.", EXPIRED: "Stripe test session expired; payment is not confirmed.", MANUAL_REVIEW: "Event received and requires owner review." },
      es: { OPEN: "La sesión de prueba de Stripe está lista. El pago queda pendiente hasta recibir el webhook.", VERIFYING: "Evento recibido; el servidor está verificándolo.", PAYMENT_VERIFIED: "Pago de prueba verificado por el servidor y registrado en esta demostración local.", EXPIRED: "La sesión de prueba de Stripe ha caducado; el pago no está confirmado.", MANUAL_REVIEW: "Evento recibido; requiere revisión del propietario." },
    }[state.locale];
    return messages[status] || t("demoCheckoutReturnedPending");
  }

  async function refreshStripeAttempt(attemptId) {
    const demoKey = windowRef.__CN_LOCAL_DEMO__?.mailKey;
    if (!demoKey || !attemptId) return;
    state.stripeAttempt = await apiJson(`/__test/stripe/attempts/${encodeURIComponent(attemptId)}`, { headers: { "X-Demo-Mail-Key": demoKey } });
    state.demoHold = await apiJson(`/__test/checkout/flows/${encodeURIComponent(state.stripeAttempt.flowId)}/holds/${encodeURIComponent(state.stripeAttempt.holdId)}`, { headers: { "X-Demo-Mail-Key": demoKey } });
    const status = $(`[data-demo-checkout-state]`);
    if (status) status.textContent = stripeAttemptMessage(state.stripeAttempt.status);
    renderDemoCheckout();
    showScreen("checkout", { focus: false, updateHash: false });
    return state.stripeAttempt;
  }

  function guestCheckoutRequest(path, body) {
    return apiJson("/api/v1/checkout" + path, { method: "POST", body: JSON.stringify(body) });
  }

  function selectedBookingTerms() {
    return state.quote?.termsByLanguage?.[state.locale] ?? state.quote?.terms;
  }

  function hasReachedBookingTermsEnd() {
    return bookingTermsReview?.sha256 === selectedBookingTerms()?.sha256 && bookingTermsReview?.reachedEnd === true;
  }

  function renderBookingTermsReview() {
    const status = bookingTermsReview?.status;
    const reachedEnd = hasReachedBookingTermsEnd();
    bookingTermsCheckbox.disabled = !reachedEnd;
    if (!reachedEnd) bookingTermsCheckbox.checked = false;
    const instruction = status === "error" ? "bookingTermsUnavailable"
      : reachedEnd ? "bookingTermsEnd" : status === "ready" ? "bookingTermsRead" : "bookingTermsLoading";
    $("[data-booking-terms-instruction]").textContent = t(instruction);
    $("[data-booking-terms-retry]").hidden = status !== "error";
    syncGuestCheckoutSubmit();
  }

  async function loadBookingTerms() {
    const terms = selectedBookingTerms();
    if (!terms || (bookingTermsReview?.sha256 === terms.sha256 && bookingTermsReview.status !== "error")) return;
    const review = { sha256: terms.sha256, status: "loading", reachedEnd: false };
    bookingTermsReview = review;
    bookingTermsScroll.hidden = true;
    bookingTermsScroll.replaceChildren();
    renderBookingTermsReview();
    try {
      const response = await windowRef.fetch(terms.url, { mode: "same-origin" });
      if (!response.ok) throw new Error("Booking terms unavailable");
      const bytes = await response.arrayBuffer();
      const digest = new Uint8Array(await windowRef.crypto.subtle.digest("SHA-256", bytes));
      const sha256 = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
      if (sha256 !== terms.sha256) throw new Error("Booking terms do not match the quote");
      const legalDocument = new windowRef.DOMParser().parseFromString(new TextDecoder().decode(bytes), "text/html");
      const content = legalDocument.querySelectorAll("main > header > .version, main > section");
      if (content.length < 2) throw new Error("Booking terms are missing");
      if (bookingTermsReview !== review) return;
      bookingTermsScroll.lang = legalDocument.documentElement.lang;
      bookingTermsScroll.replaceChildren(...content);
      bookingTermsScroll.hidden = false;
      bookingTermsScroll.scrollTop = 0;
      review.status = "ready";
    } catch {
      review.status = "error";
    }
    if (bookingTermsReview === review) renderBookingTermsReview();
  }

  function reviewBookingTermsScroll() {
    if (bookingTermsReview?.status !== "ready" || bookingTermsReview.reachedEnd) return;
    const { clientHeight, scrollHeight, scrollTop } = bookingTermsScroll;
    if (!clientHeight || scrollHeight - clientHeight - scrollTop > 2) return;
    bookingTermsReview.reachedEnd = true;
    renderBookingTermsReview();
  }

  function syncGuestCheckoutSubmit() {
    $("[data-demo-checkout-submit]").disabled = guestCheckoutBusy || !state.quote?.bookable
      || !hasReachedBookingTermsEnd() || !bookingTermsCheckbox.checked;
  }

  async function startGuestCheckout(form) {
    const quote = state.quote;
    if (guestCheckoutBusy || !quote?.bookable
        || quote.adults !== guestParty.adults || quote.children !== guestParty.children) return;
    if (!hasReachedBookingTermsEnd() || !bookingTermsCheckbox.checked) {
      setStatus(t("bookingTermsRequired"), "error");
      return;
    }
    const { adults, children } = quote;
    const stay = {
      checkIn: quote.stay.checkIn, checkOut: quote.stay.checkOut,
      guestCount: quote.guestCount, expectedMinor: quote.totalMinor,
      ...(quote.depositMinor ? { expectedDepositMinor: quote.depositMinor } : {}),
    };
    const input = { ...stay, adults, children };
    const storage = windowRef.sessionStorage;
    // Keep an existing adults-only checkout reusable across deployments.
    const fingerprint = JSON.stringify(children === 0 ? stay : input);
    let requestId;
    guestCheckoutBusy = true;
    syncGuestCheckoutSubmit();
    setStatus(t("guestPaymentLoading"));
    try {
      const previous = JSON.parse(storage.getItem("cn-guest-checkout") || "null");
      requestId = previous?.fingerprint === fingerprint ? previous.requestId : windowRef.crypto.randomUUID();
      storage.setItem("cn-guest-checkout", JSON.stringify({ requestId, fingerprint }));
      storage.setItem("cn-checkout-locale", state.locale);
      const guestEmail = form.elements.bookerEmail.value.trim();
      const guestFirstName = form.elements.bookerFirstName.value.trim();
      const guestLastName = form.elements.bookerLastName.value.trim();
      const { version, sha256 } = selectedBookingTerms();
      const result = await guestCheckoutRequest("", {
        requestId, ...input, guestEmail, guestFirstName, guestLastName, language: state.locale,
        termsAcceptance: { accepted: bookingTermsCheckbox.checked, scrolledToEnd: hasReachedBookingTermsEnd(), version, sha256 },
      });
      if (result.checkoutUrl) {
        windowRef.location.assign(result.checkoutUrl);
        return;
      }
      windowRef.location.assign("/payment/return?attempt=" + encodeURIComponent(requestId));
    } catch (error) {
      if (error.code === "SMOOBU_TEST_QUOTE_CHANGED") {
        await previewQuote();
        setStatus(t("smoobuTestQuoteChanged"), "error");
      } else if (error.code === "CHECKOUT_TERMS_CHANGED" || error.code === "CHECKOUT_TERMS_REQUIRED") {
        bookingTermsCheckbox.checked = false;
        if (error.code === "CHECKOUT_TERMS_CHANGED") await previewQuote();
        setStatus(t(error.code === "CHECKOUT_TERMS_CHANGED" ? "bookingTermsChanged" : "bookingTermsRequired"), "error");
        if (bookingTermsCheckbox.disabled) bookingTermsScroll.focus();
        else bookingTermsCheckbox.focus();
      } else if (error.code === "CHECKOUT_TERMS_SCROLL_REQUIRED") {
        bookingTermsReview.reachedEnd = false;
        bookingTermsScroll.scrollTop = 0;
        renderBookingTermsReview();
        bookingTermsScroll.focus();
      } else if (error.code === "CHECKOUT_EMAIL_CHANGED") {
        setStatus(t("guestEmailChanged"), "error");
      } else if (error.code === "INVALID_GUEST_NAME") {
        setStatus(t("guestNameRequired"), "error");
      } else {
        setStatus(t("guestPaymentError"), "error");
      }
    } finally {
      guestCheckoutBusy = false;
      syncGuestCheckoutSubmit();
    }
  }

  function renderGuestReturn() {
    const status = $("[data-demo-checkout-state]");
    status.textContent = t(guestPaymentMessage).replace("{id}", String(guestReturn?.bookingId ?? ""));
    const summary = $(".checkout-summary");
    summary.hidden = !guestReturn;
    const refresh = $("[data-guest-payment-refresh]");
    refresh.hidden = guestPaymentMessage !== "guestPaymentUnconfirmed";
    refresh.textContent = t("guestPaymentRefresh");
    if (!guestReturn) return;
    const locale = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = value => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" })
      .format(new Date(value + "T12:00:00Z"));
    $("[data-demo-checkout-period]").textContent = formatDate(guestReturn.checkIn) + " – " + formatDate(guestReturn.checkOut);
    $("[data-demo-checkout-party]").textContent = formatGuestParty(guestReturn);
    renderCleaningFee("return", guestReturn);
    renderTouristTax("return", guestReturn);
    renderRefundableDeposit("return", guestReturn.depositMinor, guestReturn.currency);
    $("[data-demo-checkout-total]").textContent = formatMoney(guestReturn.paymentTotalMinor ?? guestReturn.totalMinor, guestReturn.currency);
  }

  async function refreshGuestReturn() {
    guestPaymentMessage = "guestPaymentPending";
    renderGuestReturn();
    const requestId = new URLSearchParams(windowRef.location.search).get("attempt");
    const action = windowRef.location.pathname === "/payment/cancel" ? "/cancel" : "/status";
    if (requestId) {
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          guestReturn = await guestCheckoutRequest(action, { requestId });
          if (guestReturn.state === "cancelled" || guestReturn.stripeState === "paid") {
            guestPaymentMessage = guestReturn.state === "cancelled" ? "guestPaymentCancelled" : "guestPaymentConfirmed";
            if (guestReturn.state === "cancelled") {
              const storage = windowRef.sessionStorage;
              const active = JSON.parse(storage.getItem("cn-guest-checkout") || "null");
              if (active?.requestId === requestId) storage.removeItem("cn-guest-checkout");
            }
            renderGuestReturn();
            return;
          }
          renderGuestReturn();
        } catch (error) {
          if (error.status === 400 || error.status === 404) break;
        }
        if (attempt < 7) await new Promise(resolve => windowRef.setTimeout(resolve, 1500));
      }
    }
    guestPaymentMessage = "guestPaymentUnconfirmed";
    renderGuestReturn();
  }

  async function startDemoCheckout(event) {
    event.preventDefault();
    if (ownerHost) { showScreen("signin"); return; }
    if (state.quote?.environment === "BEDS24_READ_ONLY" && (state.quote.bookable === false || state.quote.validForPayment === false)) {
      setStatus(t("bookingDisabled"), "error");
      return;
    }
    const form = event.currentTarget;
    if (guestCheckoutEnabled) {
      if (form.reportValidity()) await startGuestCheckout(form);
      return;
    }
    const demoKey = windowRef.__CN_LOCAL_DEMO__?.mailKey;
    if (!demoKey || !form.reportValidity()) return;
    const stripeTestEnabled = Boolean(windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled);
    const bookerEmail = String(form.elements.bookerEmail.value || "").trim().toLowerCase();
    if (stripeTestEnabled && !windowRef.__CN_LOCAL_DEMO__?.stripeTestAllowRealEmail && !/^[^\s@]+@example\.com$/i.test(bookerEmail)) {
      form.elements.bookerEmail.setCustomValidity(({ fr: "Utilisez une adresse fictive en @example.com pour cette démonstration locale.", en: "Use a fictional @example.com address for this local demonstration.", es: "Use una dirección ficticia @example.com para esta demostración local." })[state.locale]);
      form.elements.bookerEmail.reportValidity();
      form.elements.bookerEmail.setCustomValidity("");
      return;
    }
    const input = {
      checkIn: state.quote?.stay?.checkIn,
      checkOut: state.quote?.stay?.checkOut,
      guestCount: Number(form.elements.travellerCount.value),
      pricing: state.quote?.lineItems ? { lineItems: state.quote.lineItems, totalMinor: state.quote.totalMinor } : undefined,
      bookerFirstName: String(form.elements.bookerFirstName.value || '').trim(),
      bookerLastName: String(form.elements.bookerLastName.value || '').trim(),
      bookerPhone: String(form.elements.bookerPhone.value || '').trim() || null,
      bookerNationality: String(form.elements.bookerNationality.value || '').trim(),
      travellerNames: [...form.querySelectorAll('.traveller-row input')].map((field) => String(field.value || '').trim()),
      ...(stripeTestEnabled ? { bookerEmail } : {}),
    };
    try {
      if (!pendingDemoCheckout || JSON.stringify(pendingDemoCheckout.input) !== JSON.stringify(input)) {
        const flow = await apiJson(API_ROUTES.demoFlows, {
          method: "POST",
          headers: { "X-Demo-Mail-Key": demoKey },
          body: JSON.stringify(stripeTestEnabled ? {
            bookerEmail, bookerFirstName: input.bookerFirstName, bookerLastName: input.bookerLastName,
            bookerPhone: input.bookerPhone, bookerNationality: input.bookerNationality, travellerNames: input.travellerNames,
          } : {}),
        });
        const flowRoute = `${API_ROUTES.demoFlows}/${encodeURIComponent(flow.flowId)}`;
        const quote = await apiJson(`${flowRoute}/quotes`, {
          method: "POST",
          headers: { "X-Demo-Mail-Key": demoKey },
          body: JSON.stringify(input),
        });
        pendingDemoCheckout = {
          input,
          flowId: flow.flowId,
          quoteId: quote.quoteId,
          idempotencyKey: windowRef.crypto.randomUUID(),
        };
      }
      const { flowId, quoteId, idempotencyKey } = pendingDemoCheckout;
      const flowRoute = `${API_ROUTES.demoFlows}/${encodeURIComponent(flowId)}`;
      const hold = await apiJson(`${flowRoute}/holds`, {
        method: "POST",
        headers: { "X-Demo-Mail-Key": demoKey, "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ quoteId }),
      });
      pendingDemoCheckout = null;
      if (windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled) {
        try { windowRef.sessionStorage.setItem("cn-demo-booker-email", bookerEmail); } catch { /* Email can be entered again after returning from Stripe. */ }
        const session = await apiJson(`${flowRoute}/holds/${encodeURIComponent(hold.holdId)}/stripe-session`, { method: "POST", headers: { "X-Demo-Mail-Key": demoKey } });
        windowRef.location.assign(session.checkoutUrl);
        return;
      }
      state = transition(state, { type: "DEMO_HOLD_STARTED", hold });
      showScreen("checkout");
      renderDemoCheckout();
    } catch (error) {
      const status = error.code === "DEMO_STAY_UNAVAILABLE" ? t("demoDatesUnavailable")
        : error.code === "GUEST_COUNT_EXCEEDS_CAPACITY"
          ? CAPACITY_COPY[state.locale].exceeded.replace("{count}", String(Number($("[data-traveller-count-input]").max) || 99))
          : t("demoUnavailable");
      setStatus(status, "error");
    }
  }

  async function refreshDemoCheckout({ outcome, returned = false } = {}) {
    const hold = state.demoHold;
    const demoKey = windowRef.__CN_LOCAL_DEMO__?.mailKey;
    if (!hold || !demoKey) return;
    try {
      const route = `${API_ROUTES.demoFlows}/${encodeURIComponent(hold.flowId)}/holds/${encodeURIComponent(hold.holdId)}`;
      let eventId;
      if (outcome) {
        state.demoEventIds[outcome] ||= windowRef.crypto.randomUUID();
        eventId = state.demoEventIds[outcome];
      }
      const updated = outcome
        ? await apiJson(`${route}/payment-events`, { method: "POST", headers: { "X-Demo-Mail-Key": demoKey }, body: JSON.stringify({ eventId, outcome }) })
        : await apiJson(route, { headers: { "X-Demo-Mail-Key": demoKey } });
      state = transition(state, { type: "DEMO_HOLD_UPDATED", hold: updated, returnReceived: returned });
      renderDemoCheckout();
    } catch (error) {
      if (error.status === 409) {
        try {
          const updated = await apiJson(`${API_ROUTES.demoFlows}/${encodeURIComponent(hold.flowId)}/holds/${encodeURIComponent(hold.holdId)}`, { headers: { "X-Demo-Mail-Key": demoKey } });
          state = transition(state, { type: "DEMO_HOLD_UPDATED", hold: updated });
          renderDemoCheckout();
          return;
        } catch { /* Preserve the generic local error below. */ }
      }
      setStatus(t("demoUnavailable"), "error");
    }
  }

  function syncTravellerNames() {
    if (guestCheckoutEnabled) return;
    const countInput = $("[data-traveller-count-input]");
    const nationality = $("[data-booker-nationality]").value;
    const list = $("[data-traveller-list]");
    const countLabel = $("[data-traveller-count]");
    const count = Number(countInput.value);
    const maxGuests = Number(countInput.max) || 99;
    const countIsInteger = Number.isInteger(count);
    const validCount = countIsInteger && count > 0 && count <= maxGuests;
    countInput.setCustomValidity(countIsInteger && count > maxGuests
      ? CAPACITY_COPY[state.locale].exceeded.replace("{count}", String(maxGuests)) : "");
    const requiresNames = nationality !== "" && nationality !== "FR";

    if (!requiresNames) list.replaceChildren(list.querySelector("h3"));
    list.hidden = !requiresNames || !validCount;
    if (countIsInteger && count > maxGuests) countLabel.textContent = CAPACITY_COPY[state.locale].exceeded.replace("{count}", String(maxGuests));
    else if (!validCount) countLabel.textContent = t("travellerCountNeed");
    else countLabel.textContent = count === 1 ? t("travellerCountOne") : t("travellerCountOther").replace("{count}", String(count));
    if (!requiresNames || !validCount) return;

    const rows = [...list.querySelectorAll(".traveller-row")];
    while (rows.length > count) rows.pop().remove();
    while (rows.length < count) {
      const row = documentRef.createElement("div");
      row.className = "traveller-row";
      const label = documentRef.createElement("label");
      const labelText = documentRef.createElement("span");
      const input = documentRef.createElement("input");
      input.type = "text";
      input.required = true;
      input.autocomplete = "off";
      label.append(labelText, input);
      row.append(label);
      list.append(row);
      rows.push(row);
    }
    rows.forEach((row, index) => {
      row.querySelector("label span").textContent = t("travellerNameLabel").replace("{number}", String(index + 1));
      row.querySelector("input").required = requiresNames;
    });
  }

  function openBookingDetails() {
    if (ownerHost) { showScreen("signin"); return; }
    if (!state.quote || (state.quote.environment === "SMOOBU_READ_ONLY" && !state.quote.bookable)) return;
    if (guestCheckoutEnabled) {
      bookingTermsCheckbox.checked = false;
      syncGuestCheckoutSubmit();
    }
    showScreen("booking");
    renderBookingSummary();
    syncTravellerNames();
  }

  async function checkDates() {
    const fromInput = $("[data-booking-dates] [name=from]");
    const toInput = $("[data-booking-dates] [name=to]");
    const { value: from } = fromInput;
    const { value: to } = toInput;
    $("[data-unavailable-stay]").hidden = true;
    if (!from || !to || from >= to) return;
    const panel = $("[data-quote-panel]");
    state.bookingInput = null;
    renderQuotePlaceholder("quoteUpdating");
    panel.setAttribute("aria-busy", "true");
    try {
      const availability = await apiJson(`${API_ROUTES.availability}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { headers: smoobuConfigured ? localDemoHeaders() : {} });
      if (from !== fromInput.value || to !== toInput.value) return;
      state.availability = availability;
      state.bookingInput = { checkIn: from, checkOut: to };
      const hasClosedNight = state.availability.nights.some((night) => night.status !== "AVAILABLE");
      $("[data-unavailable-stay]").hidden = !hasClosedNight;
      renderCalendar();
      if (hasClosedNight && !smoobuPreview) renderQuotePlaceholder("quoteUnavailable");
      else await previewQuote();
    } catch {
      setStatus(t("genericNetworkError"), "error");
    } finally {
      panel.removeAttribute("aria-busy");
    }
  }

  async function previewQuote() {
    const input = state.bookingInput;
    if (!input) return;
    const requestId = ++quoteRequestId;
    try {
      const travellerCount = Number($(smoobuPreview ? "[data-smoobu-guests]" : "[data-traveller-count-input]")?.value);
      const guestCount = Number.isInteger(travellerCount) && travellerCount > 0 ? travellerCount : 1;
      const party = guestCheckoutEnabled ? guestParty : { guestCount };
      const quote = await apiJson(API_ROUTES.quote, { method: "POST", headers: localDemoHeaders(), body: JSON.stringify({ ...input, ...party }) });
      if (requestId !== quoteRequestId || input !== state.bookingInput) return;
      state.quote = quote;
      renderQuote(state.quote);
      if (guestCheckoutEnabled && state.screen === "booking") {
        bookingTermsCheckbox.checked = false;
        syncGuestCheckoutSubmit();
        renderBookingSummary();
        setStatus(quote.bookable ? "" : $("[data-quote-empty]").textContent, quote.bookable ? undefined : "error");
      }
    } catch (error) {
      if (requestId !== quoteRequestId || input !== state.bookingInput) return;
      if (smoobuPreview) renderQuotePlaceholder("providerPriceUnknown");
      const message = error.code === "GUEST_COUNT_EXCEEDS_CAPACITY"
        ? CAPACITY_COPY[state.locale].exceeded.replace("{count}", $("[data-smoobu-guests]").max)
        : t("genericNetworkError");
      setStatus(message, "error");
    }
  }

  async function loadAccount() {
    if (ownerHost) { showScreen("signin"); return; }
    if (smoobuGuestAccessEnabled && !state.csrfToken) {
      try { state = { ...state, csrfToken: windowRef.sessionStorage.getItem("cn-guest-csrf") }; } catch { /* Optional tab storage. */ }
    }
    welcomePreviewState = "locked";
    renderWelcomePreview();
    showScreen("account");
    $("[data-account-loading]").hidden = false;
    $("[data-reservation]").hidden = true;
    $("[data-account-history]").hidden = true;
    $("[data-account-cancellations]").hidden = true;
    try {
      const result = await apiJson(API_ROUTES.reservationHistory);
      accountReservations = result.reservations;
      accountCancellations = result.cancellations ?? [];
      renderAccountCancellations();
      $("[data-account-loading]").hidden = true;
      $("[data-account-history]").hidden = false;
      if (accountReservations.length) selectAccountReservation(accountReservations[0]);
      else {
        clearDocumentSpecimen();
        customerWelcome = null;
        state = transition(state, { type: "ACCOUNT_LOADED", reservation: null });
        $("[data-reservation-history]").replaceChildren();
        $("[data-account-history-empty]").hidden = false;
      }
    } catch (error) {
      $("[data-account-loading]").hidden = true;
      if (error.status === 401) {
        clearDocumentSpecimen();
        state = transition(state, { type: "START_SIGNIN" });
        showScreen("signin");
        setAuthStage("email");
        emailInput.focus();
      } else {
        state = transition(state, { type: "ERROR", code: error.code });
        showScreen("error");
      }
    }
  }

  function renderOwnerOperations(operations) {
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = (value) => new Intl.DateTimeFormat(localeName, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
    const populate = (selector, records) => {
      const container = $(selector);
      container.replaceChildren();
      records.forEach((record) => {
        const article = documentRef.createElement("article");
        article.className = "owner-record";
        const status = documentRef.createElement("span");
        status.className = `owner-record-status owner-${record.status.toLowerCase()}`;
        status.textContent = t({ CONFIRMED: "ownerStateConfirmed", ACTIVE: "ownerStateActive", EXPIRED: "ownerStateExpired" }[record.status] || "ownerSource");
        const title = documentRef.createElement("h3");
        title.textContent = record.id;
        const dates = documentRef.createElement("p");
        dates.textContent = t("ownerStayDates").replace("{arrival}", formatDate(record.checkIn)).replace("{departure}", formatDate(record.checkOut));
        const party = documentRef.createElement("p");
        party.textContent = record.guestCount === null ? "—" : record.guestCount === 1 ? t("ownerGuestCountOne") : t("ownerGuestCountOther").replace("{count}", String(record.guestCount));
        const source = documentRef.createElement("p");
        const sourceLabel = ({ DIRECT: "Réservation directe", EXTERNAL: "Canal externe" })[record.source] || "Source à vérifier";
        const readinessLabel = ({ READY_FOR_REVIEW: "prête pour revue", NEEDS_REVIEW: "à revoir" })[record.readiness] || "état à vérifier";
        source.textContent = `${sourceLabel} · ${readinessLabel}`;
        article.append(status, title, dates, party, source);
        container.append(article);
      });
    };
    populate("[data-owner-reservations]", operations.reservations);
    populate("[data-owner-holds]", operations.holds);
    const calendarPanel = $("[data-owner-calendar]");
    if (calendarPanel) {
      calendarPanel.replaceChildren();
      const calendar = operations.calendar;
      const state = documentRef.createElement("p");
      state.className = calendar?.salesState === "OPEN" ? "owner-channel-status owner-channel-status-ok" : "owner-channel-status owner-channel-status-warning";
      state.textContent = calendar
        ? `État commercial : ${calendar.salesState === "OPEN" ? "ouvert" : "fermé · revue manuelle requise"} · source prioritaire : Beds24${calendar.conflicts?.length ? ` · ${calendar.conflicts.length} conflit(s)` : ""}`
        : "Calendrier unifié indisponible · revue manuelle requise";
      calendarPanel.append(state);
      for (const item of (calendar?.items || []).slice(0, 12)) {
        const row = documentRef.createElement("p");
        row.textContent = `${item.arrival} → ${item.departure} · ${item.source}${item.conflict ? " · conflit" : ""}`;
        calendarPanel.append(row);
      }
      if (!calendar?.items?.length) {
        const empty = documentRef.createElement("p");
        empty.textContent = "Aucune occupation à afficher.";
        calendarPanel.append(empty);
      }
    }
    const dailyBrief = operations.dailyBrief || {};
    const briefSource = $("[data-owner-brief-source]");
    const briefAlerts = $("[data-owner-brief-alerts]");
    const briefRequests = $("[data-owner-brief-requests]");
    const briefPolice = $("[data-owner-brief-police]");
    const briefArrival = $("[data-owner-brief-arrival]");
    const briefDeparture = $("[data-owner-brief-departure]");
    if (briefSource) briefSource.textContent = dailyBrief.source === "SYNTHETIC_REVIEW_FIXTURE" ? "Jeu de données local uniquement" : "Source à vérifier";
    if (briefAlerts) briefAlerts.textContent = Number.isFinite(Number(dailyBrief.openAlerts)) ? String(Number(dailyBrief.openAlerts)) : "—";
    if (briefRequests) briefRequests.textContent = Number.isFinite(Number(dailyBrief.openStayRequests)) ? String(Number(dailyBrief.openStayRequests)) : "—";
    if (briefPolice) briefPolice.textContent = Number.isFinite(Number(dailyBrief.policeFormsPending)) ? String(Number(dailyBrief.policeFormsPending)) : "—";
    if (briefArrival) briefArrival.textContent = dailyBrief.nextArrival ? formatDate(dailyBrief.nextArrival) : "—";
    if (briefDeparture) briefDeparture.textContent = dailyBrief.nextDeparture ? formatDate(dailyBrief.nextDeparture) : "—";
    const currentAlert = (operations.alerts || []).find((alert) => alert.status === "OPEN") || (operations.alerts || [])[0];
    const alertSeverity = $("[data-owner-alert-severity]");
    const alertMessage = $("[data-owner-alert-message]");
    if (currentAlert && alertSeverity && alertMessage) {
      alertSeverity.textContent = `${currentAlert.severity} · ${currentAlert.code}`;
      alertMessage.textContent = currentAlert.message;
    }
    const beds24Panel = $("[data-owner-beds24]");
    if (beds24Panel) {
      beds24Panel.replaceChildren();
      const beds24 = operations.beds24;
      if (!beds24?.status || beds24.status.configured === false) {
        beds24Panel.textContent = "Beds24 n’est pas configuré dans cet environnement.";
      } else if (beds24.status.state === "unknown" || beds24.status.state === "stale") {
        beds24Panel.textContent = `Observation Beds24 indisponible · ${beds24.status.reason || beds24.status.state}`;
      } else {
        const status = documentRef.createElement("p");
        status.className = "owner-channel-status owner-channel-status-ok";
        status.textContent = beds24.status.identityMatched ? "Beds24 connecté · propriété et logement correspondants" : "Beds24 connecté · correspondance à vérifier";
        const observations = documentRef.createElement("p");
        observations.textContent = `Disponibilité : ${beds24.status.availability?.state || "inconnue"} · offres : ${beds24.status.offers?.count ?? 0} · réservations lues : ${beds24.status.bookings?.count ?? 0}`;
        const content = documentRef.createElement("p");
        content.textContent = `Contenu : ${beds24.status.content?.state || "inconnu"}${beds24.status.content?.available ? " · prêt pour revue" : " · à vérifier"}`;
        beds24Panel.append(status, observations, content);
        if (beds24.sync) {
          const sync = documentRef.createElement("p");
          const conflicts = beds24.sync.conflicts?.count ?? 0;
          sync.textContent = beds24.sync.cursor
            ? `Dernière synchronisation : ${beds24.sync.cursor.updatedAt} · réservations importées : ${beds24.sync.reservations ?? 0} · conflits : ${conflicts}`
            : `Synchronisation pas encore exécutée · conflits : ${conflicts}`;
          if (conflicts && beds24.sync.conflicts?.lastReason) sync.textContent += ` · ${beds24.sync.conflicts.lastReason}`;
          sync.className = conflicts ? "owner-channel-status owner-channel-status-warning" : "";
          beds24Panel.append(sync);
        }
      }
    }
    const workContainer = $("[data-owner-work-items]");
    workContainer.replaceChildren();
    for (const item of operations.workItems || []) {
      const article = documentRef.createElement("article");
      article.className = "owner-record";
      const status = documentRef.createElement("span");
      status.className = `owner-record-status owner-${item.status.toLowerCase()}`;
      status.textContent = ({
        PENDING: "En attente",
        RUNNING: "En cours",
        RETRY_WAIT: "Nouvel essai planifié",
        COMPLETED: "Terminé · simulation locale",
        DEAD_LETTER: "À examiner manuellement",
      })[item.status] || "État local";
      const title = documentRef.createElement("h3");
      title.textContent = "Événement de paiement simulé";
      const details = documentRef.createElement("p");
      details.textContent = `Identifiant ${item.workItemId} · tentative ${item.attemptCount}/${item.maxAttempts}`;
      const correlation = documentRef.createElement("p");
      correlation.textContent = `Corrélation ${item.correlationId}${item.lastErrorCode ? ` · ${item.lastErrorCode}` : ""}`;
      article.append(status, title, details, correlation);
      workContainer.append(article);
    }
    for (const attempt of operations.stripeTestAttempts || []) {
      const article = documentRef.createElement("article");
      article.className = "owner-record";
      const status = documentRef.createElement("span");
      status.className = `owner-record-status owner-${attempt.status.toLowerCase()}`;
      status.textContent = ({
        CREATING: "Création de la session Stripe",
        OPEN: "Paiement Stripe en attente",
        VERIFYING: "Vérification du paiement",
        MANUAL_REVIEW: "À examiner manuellement",
      })[attempt.status] || "État Stripe test";
      const title = documentRef.createElement("h3");
      title.textContent = "Checkout Stripe · test";
      const details = documentRef.createElement("p");
      details.textContent = `Tentative ${attempt.attemptId}${attempt.reasonCode ? ` · ${attempt.reasonCode}` : ""}`;
      const expiry = documentRef.createElement("p");
      expiry.textContent = attempt.checkoutExpiresAt
        ? `Expiration Checkout : ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(attempt.checkoutExpiresAt))}`
        : "Expiration Checkout inconnue; réconciliation requise.";
      article.append(status, title, details, expiry);
      workContainer.append(article);
    }
    for (const exception of operations.stripeTestExceptions || []) {
      const article = documentRef.createElement("article");
      article.className = "owner-record";
      const status = documentRef.createElement("span");
      status.className = "owner-record-status owner-manual_review";
      status.textContent = "À examiner manuellement";
      const title = documentRef.createElement("h3");
      title.textContent = "Exception Stripe · test";
      const details = documentRef.createElement("p");
      details.textContent = `${exception.exceptionCode} · ${exception.exceptionId}`;
      const correlation = documentRef.createElement("p");
      correlation.textContent = `Corrélation ${exception.correlationId}`;
      article.append(status, title, details, correlation);
      if (exception.exceptionCode === "STRIPE_EVENT_UNLINKED") {
        const form = documentRef.createElement("form");
        form.className = "owner-exception-review";
        const label = documentRef.createElement("label");
        label.textContent = "Note de revue (12 à 500 caractères) · ne saisissez aucune donnée de voyageur ou de carte";
        const input = documentRef.createElement("textarea");
        input.name = "reviewNote";
        input.required = true;
        input.minLength = 12;
        input.maxLength = 500;
        input.rows = 3;
        label.append(input);
        const button = documentRef.createElement("button");
        button.type = "submit";
        button.className = "secondary-action";
        button.textContent = "Enregistrer la revue et fermer l’exception";
        const notice = documentRef.createElement("p");
        notice.setAttribute("role", "status");
        notice.className = "owner-exception-review-notice";
        form.append(label, button, notice);
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (!state.ownerElevated || !state.csrfToken || button.disabled) return;
          button.disabled = true;
          notice.textContent = "Enregistrement…";
          try {
            await apiJson(`/api/v1/owner/stripe-exceptions/${encodeURIComponent(exception.exceptionId)}/review`, {
              method: "POST",
              headers: { "X-CSRF-Token": state.csrfToken },
              body: JSON.stringify({ note: input.value }),
            });
            await loadOwnerOperations();
          } catch (error) {
            notice.textContent = error.code === "FRESH_AAL2_REQUIRED"
              ? "Vérification propriétaire récente requise. Reconnectez-vous puis réessayez."
              : "Revue non enregistrée. Vérifiez les champs et réessayez.";
            button.disabled = false;
          }
        });
        article.append(form);
      }
      workContainer.append(article);
    }
    for (const exception of operations.reviewedStripeTestExceptions || []) {
      const article = documentRef.createElement("article");
      article.className = "owner-record owner-record-reviewed";
      const status = documentRef.createElement("span");
      status.className = "owner-record-status";
      status.textContent = "Revue enregistrée · aucun paiement ni inventaire modifié";
      const details = documentRef.createElement("p");
      details.textContent = `${exception.exceptionCode} · ${exception.exceptionId}`;
      const note = documentRef.createElement("p");
      note.textContent = exception.reviewNote;
      const date = documentRef.createElement("time");
      date.dateTime = exception.reviewedAt;
      date.textContent = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(exception.reviewedAt));
      article.append(status, details, note, date);
      workContainer.append(article);
    }
    if (!workContainer.childElementCount) {
      const empty = documentRef.createElement("p");
      empty.textContent = "Aucun traitement local en attente.";
      workContainer.append(empty);
    }
    $(`[data-owner-channel-age]`).textContent = t("ownerChannelAge")
      .replace("{minutes}", String(operations.channel.minutesSinceSync))
      .replace("{interval}", String(operations.channel.expectedIntervalMinutes));
    $("[data-owner-content]").hidden = false;
    renderOwnerWelcome();
  }

  function welcomeDraftIsDirty() {
    return Boolean(welcomeVersion && welcomeDraft && JSON.stringify(welcomeDraft) !== JSON.stringify(welcomeVersion.locales));
  }

  function applyWelcomeSnapshot(snapshot, { preserveDraft = false } = {}) {
    if (!snapshot || !Array.isArray(snapshot.versions) || snapshot.versions.length === 0) throw new Error("INVALID_WELCOME_SNAPSHOT");
    const versions = snapshot.versions.map((entry) => Object.freeze({
      version: Number(entry.version),
      sourceVersion: entry.sourceVersion ?? null,
      publishedAt: String(entry.publishedAt ?? ""),
      sha256: String(entry.sha256 ?? ""),
      locales: snapshotWelcomeLocales(entry.content),
    })).sort((left, right) => left.version - right.version);
    const currentVersion = Number(snapshot.currentVersion);
    const current = versions.find((entry) => entry.version === currentVersion);
    if (!current) throw new Error("WELCOME_CURRENT_VERSION_MISSING");
    welcomeHistory = Object.freeze(versions);
    welcomeCurrentVersion = currentVersion;
    welcomeVersion = current;
    if (!preserveDraft || !welcomeDraft) {
      welcomeDraft = Object.fromEntries(Object.entries(current.locales).map(([locale, copy]) => [locale, { ...copy }]));
    }
    renderOwnerWelcome({ syncFields: !preserveDraft });
  }

  function renderOwnerWelcome({ syncFields = false } = {}) {
    const form = $("[data-owner-welcome-form]");
    if (!form || !welcomeVersion || !welcomeDraft) return;
    if (syncFields) {
      $$('[data-owner-welcome-field]').forEach((field) => {
        const [locale, key] = field.dataset.ownerWelcomeField.split(".");
        field.value = welcomeDraft[locale][key];
      });
    }
    const changed = welcomeDraftIsDirty();
    const status = `${t("ownerWelcomePublished")}${changed ? t("ownerWelcomeEdited") : ""}`;
    $("[data-owner-welcome-version]").textContent = t("ownerWelcomeVersionLabel")
      .replace("{version}", String(welcomeCurrentVersion))
      .replace("{status}", status)
      .replace("{draft}", "");
    const selectedLocale = welcomePreviewLocale;
    const preview = welcomeDraft[selectedLocale];
    $("[data-owner-welcome-preview-locale]").value = selectedLocale;
    $("[data-owner-welcome-preview-title]").textContent = preview.title;
    $("[data-owner-welcome-preview-body]").textContent = preview.body;
    const historyList = $("[data-owner-welcome-history]");
    historyList.replaceChildren();
    [...welcomeHistory].reverse().forEach((entry) => {
      const item = documentRef.createElement("li");
      const source = entry.sourceVersion === null ? "" : t("ownerWelcomeHistorySource").replace("{version}", String(entry.sourceVersion));
      const timestamp = new Date(entry.publishedAt);
      const dateLabel = Number.isNaN(timestamp.getTime()) ? entry.publishedAt : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(timestamp);
      const label = documentRef.createElement("span");
      label.textContent = t("ownerWelcomeHistoryItem")
        .replace("{version}", String(entry.version))
        .replace("{date}", dateLabel)
        .replace("{source}", source);
      const hash = documentRef.createElement("code");
      hash.textContent = `${t("ownerWelcomeHashLabel")}: ${entry.sha256}`;
      item.append(label, hash);
      historyList.append(item);
    });
    const rollbackTarget = welcomeHistory.filter((entry) => entry.version < welcomeCurrentVersion).at(-1);
    const rollbackButton = $("[data-owner-welcome-rollback]");
    rollbackButton.disabled = welcomeMutationBusy || !rollbackTarget || !state.ownerElevated;
    $("[data-owner-welcome-rollback-help]").hidden = Boolean(rollbackTarget);
    form.setAttribute("aria-busy", String(welcomeMutationBusy));
    $$('[data-owner-welcome-field]').forEach((field) => { field.disabled = welcomeMutationBusy || !state.ownerElevated; });
    form.querySelector('button[type="submit"]').disabled = welcomeMutationBusy || !state.ownerElevated;
  }

  function setWelcomeNotice(message) {
    const notice = $("[data-owner-welcome-notice]");
    notice.textContent = message;
    notice.hidden = !message;
  }

  async function mutateOwnerWelcome(route, payload, { preserveDraftOnSuccess = false, successMessage } = {}) {
    if (!state.ownerElevated || welcomeMutationBusy) return;
    welcomeMutationBusy = true;
    $("[data-owner-welcome-error]").textContent = "";
    setWelcomeNotice("");
    $("[data-owner-welcome-reauth]").hidden = true;
    renderOwnerWelcome();
    try {
      const snapshot = await apiJson(route, {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify(payload),
      });
      applyWelcomeSnapshot(snapshot, { preserveDraft: preserveDraftOnSuccess });
      setStatus(successMessage.replace("{version}", String(welcomeCurrentVersion)));
    } catch (error) {
      if (error.code === "VERSION_CONFLICT") {
        try {
          const latest = await apiJson(API_ROUTES.ownerWelcome);
          applyWelcomeSnapshot(latest, { preserveDraft: true });
          setWelcomeNotice(t("ownerWelcomeVersionConflict"));
        } catch {
          setWelcomeNotice(t("ownerWelcomeVersionConflictRefreshFailed"));
        }
      } else if (error.code === "FRESH_AAL2_REQUIRED") {
        setWelcomeNotice(t("ownerWelcomeFreshAuthRequired"));
        $("[data-owner-welcome-reauth]").hidden = false;
      } else if (["INVALID_CONTENT", "INVALID_TARGET_VERSION"].includes(error.code)) {
        $("[data-owner-welcome-error]").textContent = t("ownerWelcomeValidationError");
      } else {
        $("[data-owner-welcome-error]").textContent = t("ownerWelcomeSaveFailed");
      }
    } finally {
      welcomeMutationBusy = false;
      renderOwnerWelcome();
    }
  }

  async function publishWelcomeContent(event) {
    event.preventDefault();
    if (!state.ownerElevated || welcomeMutationBusy || !welcomeVersion) return;
    const fields = $$('[data-owner-welcome-field]');
    const missing = fields.find((field) => !field.value.trim());
    if (missing) {
      $("[data-owner-welcome-error]").textContent = t("ownerWelcomeValidationError");
      fields.forEach((field) => field.setAttribute("aria-invalid", String(!field.value.trim())));
      missing.focus();
      return;
    }
    $("[data-owner-welcome-error]").textContent = "";
    fields.forEach((field) => field.removeAttribute("aria-invalid"));
    fields.forEach((field) => {
      const [locale, key] = field.dataset.ownerWelcomeField.split(".");
      welcomeDraft[locale][key] = field.value;
    });
    const content = Object.fromEntries(Object.entries(welcomeDraft).map(([locale, copy]) => [locale, { ...copy }]));
    await mutateOwnerWelcome(API_ROUTES.ownerWelcomePublish, { expectedVersion: welcomeCurrentVersion, content }, {
      successMessage: t("ownerWelcomePublishSuccess"),
    });
  }

  async function rollbackWelcomeContent() {
    if (!state.ownerElevated || welcomeMutationBusy || !welcomeVersion) return;
    const target = welcomeHistory.filter((entry) => entry.version < welcomeCurrentVersion).at(-1);
    if (!target) return;
    const preserveDraft = welcomeDraftIsDirty();
    await mutateOwnerWelcome(API_ROUTES.ownerWelcomeRollback, {
      expectedVersion: welcomeCurrentVersion,
      targetVersion: target.version,
    }, {
      preserveDraftOnSuccess: preserveDraft,
      successMessage: t("ownerWelcomeRollbackSuccess").replace("{source}", String(target.version)),
    });
  }

  function beginWelcomeReauthentication() {
    if (!ownerHost) return;
    state = { ...state, workspace: "owner", csrfToken: null, ownerElevated: false, authStage: "owner-password" };
    setWelcomeNotice("");
    $("[data-owner-welcome-reauth]").hidden = true;
    showScreen("signin");
    setAuthStage("owner-password");
    ownerEmailInput.focus();
  }

  async function loadOwnerCancellationRequests() {
    const section = $("[data-owner-cancellations]");
    const list = $("[data-owner-cancellation-list]");
    const notice = $("[data-owner-cancellation-notice]");
    section.hidden = false;
    try {
      const result = await apiJson(API_ROUTES.ownerStayRequests);
      list.replaceChildren();
      const requests = result.requests.filter(request => request.cancellation_workflow);
      if (!requests.length) list.textContent = "Aucune demande d’annulation.";
      for (const request of requests) {
        const card = documentRef.createElement("div");
        card.className = "owner-cancellation";
        const title = documentRef.createElement("h3");
        title.textContent = "Réservation " + request.reservation_id;
        const message = documentRef.createElement("p");
        message.textContent = request.message;
        card.append(title, message);
        if (!request.cancellation_state && ["REQUESTED", "IN_REVIEW", "APPROVED"].includes(request.status)) {
          const label = documentRef.createElement("label");
          label.textContent = "Remboursement proposé en euros";
          const amount = documentRef.createElement("input");
          amount.type = "number";
          amount.min = "0";
          amount.step = "0.01";
          amount.required = true;
          if (request.refund_minor !== null) amount.value = (request.refund_minor / 100).toFixed(2);
          label.append(amount);
          const controls = documentRef.createElement("div");
          for (const [decision, text] of [["APPROVED", "Proposer au voyageur"], ["REJECTED", "Refuser la demande"]]) {
            const button = documentRef.createElement("button");
            button.type = "button";
            button.className = "secondary-action";
            button.textContent = text;
            button.addEventListener("click", async () => {
              if (decision === "APPROVED" && !amount.reportValidity()) return;
              const refundMinor = decision === "APPROVED" ? Math.round(amount.valueAsNumber * 100) : null;
              const buttons = [...controls.querySelectorAll("button")];
              buttons.forEach(control => { control.disabled = true; });
              try {
                await apiJson(API_ROUTES.ownerCancellation(request.id), {
                  method: "POST",
                  headers: { "X-CSRF-Token": state.csrfToken },
                  body: JSON.stringify({ decision, refundMinor }),
                });
                notice.textContent = decision === "APPROVED" ? "Proposition disponible dans Mon séjour." : "Demande refusée.";
                await loadOwnerCancellationRequests();
              } catch (error) {
                notice.textContent = error.status === 403 ? "Reconnectez-vous pour valider cette décision."
                  : error.code === "INVALID_CANCELLATION_REFUND" ? "Le remboursement doit être compris entre zéro et le total du séjour."
                  : "La décision n’a pas pu être enregistrée.";
              } finally {
                buttons.forEach(control => { control.disabled = false; });
              }
            });
            controls.append(button);
          }
          card.append(label, controls);
        }
        const status = documentRef.createElement("p");
        if (request.cancellation_state === "CONFIRMED") {
          status.textContent = "Annulation confirmée dans Smoobu.";
          if (request.refund_minor > 0) status.textContent += " Remboursement à traiter dans Stripe : " + formatMoney(request.refund_minor, "EUR") + ".";
        } else if (request.cancellation_state) status.textContent = "Annulation à vérifier dans Smoobu.";
        else status.textContent = {
          APPROVED: "En attente de la confirmation du voyageur.", REJECTED: "Demande refusée.",
          REQUESTED: "Demande reçue.", IN_REVIEW: "En cours d’examen.",
        }[request.status] || "";
        card.append(status);
        list.append(card);
      }
    } catch {
      notice.textContent = "Les demandes d’annulation sont temporairement indisponibles.";
    }
  }

  async function loadOwnerOperations() {
    if (ownerHost && !state.ownerElevated) { showScreen("signin"); return; }
    showScreen("owner");
    $("[data-owner-loading]").hidden = false;
    $("[data-owner-content]").hidden = true;
    try {
      const [operations, welcomeSnapshot, beds24Status, beds24Sync, calendar] = await Promise.all([
        apiJson(API_ROUTES.ownerOperations),
        apiJson(API_ROUTES.ownerWelcome).catch((error) => {
          error.ownerWelcomeHistoryFailure = true;
          throw error;
        }),
        apiJson(API_ROUTES.ownerBeds24Status).catch(() => null),
        apiJson(API_ROUTES.ownerBeds24Sync).catch(() => null),
        apiJson(API_ROUTES.ownerCalendar).catch(() => null),
      ]);
      operations.beds24 = { status: beds24Status, sync: beds24Sync };
      operations.calendar = calendar;
      applyWelcomeSnapshot(welcomeSnapshot, { preserveDraft: welcomeDraftIsDirty() });
      state = transition(state, { type: "OWNER_OPERATIONS_LOADED", operations });
      renderOwnerOperations(operations);
      const depositSection = $("[data-owner-booking-deposit]");
      const managedInSmoobu = operations.depositSource === "smoobu";
      const hasDeposit = Number.isSafeInteger(operations.depositMinor);
      depositSection.hidden = !managedInSmoobu && !hasDeposit;
      $("[data-owner-deposit-smoobu]").hidden = !managedInSmoobu;
      $("[data-owner-deposit-form]").hidden = managedInSmoobu;
      $("[data-owner-deposit-smoobu-amount]").textContent = managedInSmoobu && hasDeposit ? formatMoney(operations.depositMinor, "EUR") : "";
      if (!managedInSmoobu && hasDeposit) {
        $("#owner-booking-deposit-amount").value = String(operations.depositMinor / 100);
        $("[data-owner-deposit-status]").textContent = "";
      }
      if (ownerHost) void loadOwnerCancellationRequests();
      $("[data-owner-loading]").hidden = true;
    } catch (error) {
      $("[data-owner-loading]").hidden = true;
      if (error.status === 401) {
        state = transition(state, { type: "START_SIGNIN" });
        showScreen("signin");
        setAuthStage(ownerHost ? "owner-password" : "email");
        (ownerHost ? ownerEmailInput : emailInput).focus();
      } else if (error.ownerWelcomeHistoryFailure && ownerHost) {
        $("[data-owner-loading] .spinner").hidden = true;
        $("[data-owner-loading] [data-i18n]").textContent = t("ownerWelcomeHistoryLoadFailed");
        $("[data-owner-loading]").hidden = false;
        showScreen("owner");
      } else {
        state = transition(state, { type: "ERROR", code: "GENERIC" });
        showScreen("error");
      }
    }
  }

  async function syncOwnerBeds24() {
    const button = $("[data-owner-beds24-sync]");
    const notice = $("[data-owner-beds24-sync-notice]");
    if (!button || !notice || !state.ownerElevated || !state.csrfToken || button.disabled) return;
    button.disabled = true;
    notice.textContent = "Synchronisation en cours…";
    try {
      const result = await apiJson(API_ROUTES.ownerBeds24Sync, {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
      });
      notice.textContent = result.state === "ready"
        ? `Synchronisation terminée · ${result.decisions ?? 0} décision(s) · ${result.conflicts ?? 0} conflit(s)`
        : `Synchronisation arrêtée · ${result.reason || result.state || "état inconnu"}`;
      await loadOwnerOperations();
    } catch (error) {
      notice.textContent = error.code === "FRESH_AAL2_REQUIRED"
        ? "Une reconnexion propriétaire récente est nécessaire."
        : "La synchronisation n’a pas pu être terminée.";
    } finally {
      button.disabled = false;
    }
  }

  async function saveOwnerBookingDeposit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    if (!state.ownerElevated || !state.csrfToken || submit.disabled) return;
    const input = form.elements.amount;
    const notice = $("[data-owner-deposit-status]");
    const depositMinor = Math.round(input.valueAsNumber * 100);
    if (!Number.isSafeInteger(depositMinor) || depositMinor < 0) {
      notice.textContent = t("ownerDepositError");
      return;
    }
    input.disabled = true;
    setBusy(submit, true, "ownerDepositSaving");
    try {
      const saved = await apiJson(API_ROUTES.ownerBookingDeposit, {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ depositMinor }),
      });
      input.value = String(saved.depositMinor / 100);
      notice.textContent = t("ownerDepositSaved");
    } catch (error) {
      notice.textContent = t(error.code === "FRESH_AAL2_REQUIRED" || error.status === 401
        ? "ownerDepositReauth" : "ownerDepositError");
    } finally {
      input.disabled = false;
      setBusy(submit, false, "ownerDepositSaving");
    }
  }

  async function requestOtp() {
    if (ownerHost) { setAuthStage("owner-password"); return; }
    const email = emailInput.value.trim();
    const error = $("#email-error");
    error.textContent = "";
    emailInput.removeAttribute("aria-invalid");
    if (!isValidEmail(email)) {
      error.textContent = t("invalidEmail");
      emailInput.setAttribute("aria-invalid", "true");
      emailInput.focus();
      return;
    }
    const button = emailForm.querySelector('button[type="submit"]');
    setBusy(button, true, "emailSending");
    try {
      await apiJson(API_ROUTES.startOtp, { method: "POST", body: JSON.stringify({ email, locale: state.locale }) });
      if (localOtpOutput) localOtpOutput.textContent = "";
      state = transition(state, { type: "OTP_SENT", email });
      setAuthStage("otp");
      setStatus(t("genericOtpSent"));
    } catch {
      setStatus(t("genericNetworkError"), "error");
    } finally {
      setBusy(button, false, "emailSending");
    }
  }

  async function verifyOtp() {
    if (ownerHost) { setAuthStage("owner-password"); return; }
    const code = normalizeOtp(otpInput.value);
    otpInput.value = code;
    const error = $("#otp-error");
    error.textContent = "";
    otpInput.removeAttribute("aria-invalid");
    if (code.length !== 6) {
      error.textContent = t("invalidOtp");
      otpInput.setAttribute("aria-invalid", "true");
      otpInput.focus();
      return;
    }
    const button = otpForm.querySelector('button[type="submit"]');
    setBusy(button, true, "otpChecking");
    try {
      if (!state.email) {
        try {
          const storedEmail = windowRef.sessionStorage.getItem("cn-demo-booker-email") || "";
          if (/^[^\s@]+@example\.com$/i.test(storedEmail)) state = { ...state, email: storedEmail.trim().toLowerCase() };
        } catch { /* Storage may be unavailable. */ }
      }
      const result = await apiJson(API_ROUTES.verifyOtp, {
        method: "POST",
        body: JSON.stringify({ email: state.email, code, deviceLabel: "Chez Nours browser" }),
      });
      state = transition(state, { type: "AUTHENTICATED", csrfToken: result.csrfToken, workspace: result.workspace });
      if (smoobuGuestAccessEnabled && result.workspace === "guest") {
        try { windowRef.sessionStorage.setItem("cn-guest-csrf", result.csrfToken); } catch { /* Optional tab storage. */ }
      }
      if (result.workspace === "owner") {
        state = transition(state, { type: "OWNER_MFA_REQUIRED" });
        setAuthStage("owner-mfa");
      } else {
        await loadAccount();
      }
    } catch (requestError) {
      error.textContent = requestError.status === 401 ? t("genericVerifyError") : t("genericNetworkError");
      otpInput.setAttribute("aria-invalid", "true");
      otpInput.select();
    } finally {
      setBusy(button, false, "otpChecking");
    }
  }

  async function requestOwnerPassword(event) {
    event.preventDefault();
    if (!ownerPasswordForm.reportValidity()) return;
    const error = $("#owner-password-error");
    error.textContent = "";
    ownerEmailInput.removeAttribute("aria-invalid");
    ownerPasswordInput.removeAttribute("aria-invalid");
    const button = ownerPasswordForm.querySelector('button[type="submit"]');
    setBusy(button, true, "ownerPasswordChecking");
    try {
      const result = await apiJson(API_ROUTES.ownerPassword, {
        method: "POST",
        body: JSON.stringify({ email: ownerEmailInput.value, password: ownerPasswordInput.value }),
      });
      state = transition(state, { type: "AUTHENTICATED", csrfToken: result.csrfToken, workspace: "owner" });
      state = transition(state, { type: "OWNER_MFA_REQUIRED" });
      ownerPasswordInput.value = "";
      setAuthStage("owner-mfa");
    } catch {
      error.textContent = t("ownerPasswordError");
      ownerPasswordInput.value = "";
      ownerPasswordInput.setAttribute("aria-invalid", "true");
      ownerPasswordInput.focus();
    } finally {
      setBusy(button, false, "ownerPasswordChecking");
    }
  }

  async function verifyOwnerMfa(event) {
    event.preventDefault();
    const code = normalizeOtp(ownerMfaInput.value);
    ownerMfaInput.value = code;
    const error = $("#owner-mfa-error");
    error.textContent = "";
    ownerMfaInput.removeAttribute("aria-invalid");
    if (code.length !== 6) {
      error.textContent = t("invalidOtp");
      ownerMfaInput.setAttribute("aria-invalid", "true");
      ownerMfaInput.focus();
      return;
    }
    const button = ownerMfaForm.querySelector('button[type="submit"]');
    setBusy(button, true, "ownerMfaChecking");
    try {
      const result = await apiJson(API_ROUTES.ownerMfa, {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ code }),
      });
      state = transition(state, { type: "OWNER_AUTHENTICATED", csrfToken: result.csrfToken });
      await loadOwnerOperations();
    } catch {
      error.textContent = t("ownerMfaError");
      ownerMfaInput.setAttribute("aria-invalid", "true");
      ownerMfaInput.select();
    } finally {
      setBusy(button, false, "ownerMfaChecking");
    }
  }

  async function logout() {
    const button = $("[data-logout]");
    let restoreLogoutFocus = false;
    button.disabled = true;
    try {
      if (!state.csrfToken) throw Object.assign(new Error("UNAUTHENTICATED"), { status: 401 });
      await apiJson(API_ROUTES.logout, { method: "POST", headers: { "X-CSRF-Token": state.csrfToken } });
      if (smoobuGuestAccessEnabled) {
        try { windowRef.sessionStorage.removeItem("cn-guest-csrf"); } catch { /* Optional tab storage. */ }
      }
      clearDocumentSpecimen();
      accountReservations = [];
      accountCancellations = [];
      customerWelcome = null;
      stayGuideRequest?.abort();
      renderGuideArrival();
      state = transition(state, { type: "LOGOUT" });
      setAuthStage("email");
      showScreen("home");
      setStatus(t("signedOut"));
    } catch (requestError) {
      if (requestError.status === 401) {
        clearDocumentSpecimen();
        accountReservations = [];
        accountCancellations = [];
        customerWelcome = null;
        stayGuideRequest?.abort();
        renderGuideArrival();
        state = transition(state, { type: "LOGOUT" });
        setAuthStage("email");
        showScreen("signin");
        setStatus(t("sessionExpired"), "error");
      } else {
        state = transition(state, { type: "LOGOUT_FAILED" });
        showScreen("account", { focus: false });
        setStatus(t("logoutUnconfirmed"), "error");
        restoreLogoutFocus = true;
      }
    } finally {
      button.disabled = false;
      if (restoreLogoutFocus) button.focus();
    }
  }

  async function openPrivateStay() {
    const loading = $("[data-account-loading]");
    const message = $("[data-private-stay-status]");
    const logoutButton = $("[data-logout]");
    let messageKey;

    function render() {
      message.textContent = messageKey ? t(messageKey) : "";
      message.hidden = !messageKey;
      logoutButton.hidden = !linkedStay;
      $("[data-reservation]").hidden = !linkedStay;
      if (!linkedStay) return;
      if (linkedStay.preview) $("[data-reservation] .fixture-label").textContent = t("weatherPreviewLabel");
      $("[data-reservation-reference]").textContent = t(linkedStay.channel === "direct" ? "reservationReference" : "airbnbReference");
      renderStayIdentity({
        id: linkedStay.reference,
        checkIn: formatStayDate(linkedStay.arrival, state.locale),
        checkOut: formatStayDate(linkedStay.departure, state.locale),
      });
      $("[data-reservation-total]").hidden = !linkedStay.totalMinor;
      $("[data-total]").textContent = linkedStay.totalMinor ? formatMoney(linkedStay.totalMinor, "EUR") : "";
      const directRequests = linkedStay.channel === "direct" && smoobuGuestAccessEnabled;
      $("[data-stay-requests-resource]").hidden = linkedStay.preview || (linkedStay.channel === "direct" && !directRequests);
      $("[data-stay-request-intro]").hidden = !directRequests;
      $("[data-stay-request-form]").hidden = !directRequests;
      $("[data-stay-requests-list]").hidden = !directRequests;
      $("[data-airbnb-stay-requests]").hidden = linkedStay.channel === "direct";
    }

    const browserLocale = windowRef.navigator.language.split("-")[0];
    if (Object.hasOwn(COPY, browserLocale)) state = transition(state, { type: "SET_LOCALE", locale: browserLocale });
    applyCopy();
    showScreen("account", { focus: false, updateHash: false });
    loading.hidden = false;
    $("[data-reservation-total]").hidden = true;
    $("[data-account-resources]").hidden = true;
    $("[data-stay-requests-resource]").hidden = true;
    $("[data-stay-request-form]").addEventListener("submit", submitStayRequest);
    $$("a[data-route]").forEach(link => { link.href = "/" + link.hash; });
    $$("[data-account-entry]").forEach(button => button.addEventListener("click", () => {
      if (linkedStay) $("#main-content").focus();
      else windowRef.location.assign("/#account");
    }));
    $$("[data-locale]").forEach(button => button.addEventListener("click", () => {
      state = transition(state, { type: "SET_LOCALE", locale: button.dataset.locale });
      applyCopy();
      render();
      if (linkedStay) void loadStayGuide();
    }));
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        await apiJson(stayLinkPath + "logout", { method: "POST" });
        windowRef.location.replace("/#home");
      } catch {
        messageKey = "logoutUnconfirmed";
        render();
        logoutButton.disabled = false;
      }
    });
    render();

    const token = windowRef.location.hash.slice(1);
    try {
      linkedStay = token
        ? await apiJson(stayLinkPath + "session", { method: "POST", body: JSON.stringify({ token }) })
        : await apiJson(stayLinkPath + "reservation");
    } catch (error) {
      messageKey = error.status === 404 ? "privateStayLinkRequired" : "genericNetworkError";
    } finally {
      if (token && (linkedStay || messageKey === "privateStayLinkRequired")) {
        windowRef.history.replaceState(null, "", stayLinkPath);
      }
      loading.hidden = true;
      render();
    }
    if (!linkedStay) return;
    void loadStayGuide();
    if (linkedStay.channel === "direct" && smoobuGuestAccessEnabled) void loadStayRequests(linkedStay.reference);
  }

  if (!ownerHost && stayLinkPath) {
    void openPrivateStay();
    return;
  }

  emailForm.addEventListener("submit", (event) => { event.preventDefault(); requestOtp(); });
  otpForm.addEventListener("submit", (event) => { event.preventDefault(); verifyOtp(); });
  ownerPasswordForm.addEventListener("submit", requestOwnerPassword);
  ownerMfaForm.addEventListener("submit", verifyOwnerMfa);
  $("[data-document-specimen-create]").addEventListener("click", createDocumentSpecimen);
  $("[data-document-specimen-download]").addEventListener("click", downloadDocumentSpecimen);
  $("[data-stay-request-form]").addEventListener("submit", submitStayRequest);
  $("[data-document-specimen-open]").addEventListener("click", openDocumentSpecimen);
  $("[data-owner-welcome-form]").addEventListener("submit", publishWelcomeContent);
  $$('[data-owner-welcome-field]').forEach((field) => field.addEventListener("input", () => {
    if (!state.ownerElevated) return;
    const [locale, key] = field.dataset.ownerWelcomeField.split(".");
    welcomeDraft[locale][key] = field.value;
    field.toggleAttribute("aria-invalid", !field.value.trim());
    $("[data-owner-welcome-error]").textContent = "";
    renderOwnerWelcome();
  }));
  $("[data-owner-welcome-preview-locale]").addEventListener("change", (event) => {
    welcomePreviewLocale = event.currentTarget.value;
    renderOwnerWelcome();
  });
  $("[data-owner-welcome-rollback]").addEventListener("click", rollbackWelcomeContent);
  $("[data-owner-beds24-sync]").addEventListener("click", syncOwnerBeds24);
  $("[data-owner-deposit-form]").addEventListener("submit", saveOwnerBookingDeposit);
  $("[data-owner-welcome-reauth]").addEventListener("click", beginWelcomeReauthentication);
  $("[data-booking-form]").addEventListener("submit", startDemoCheckout);
  if (guestCheckoutEnabled) {
    bookingTermsCheckbox.addEventListener("change", syncGuestCheckoutSubmit);
    bookingTermsScroll.addEventListener("scroll", reviewBookingTermsScroll);
    $("[data-booking-terms-retry]").addEventListener("click", loadBookingTerms);
  }
  $("[data-smoobu-checkout-form]").addEventListener("submit", event => {
    event.preventDefault();
    const quote = state.quote;
    if (quote?.environment !== "SMOOBU_READ_ONLY" || !quote.totalMinor || smoobuTestBooking) return;
    const input = { ...quote.stay, guestCount: quote.guestCount, expectedMinor: quote.totalMinor };
    const fingerprint = JSON.stringify(input);
    if (smoobuTestRequest?.fingerprint !== fingerprint) {
      smoobuTestRequest = { fingerprint, id: windowRef.crypto.randomUUID() };
    }
    void submitSmoobuTest("checkout", { ...input, requestId: smoobuTestRequest.id });
  });
  $("[data-smoobu-test-status]").addEventListener("click", () => { void submitSmoobuTest("status", {}); });
  $("[data-smoobu-test-pay]").addEventListener("click", () => {
    if (smoobuStripeEnabled && smoobuTestBooking?.state === "confirmed") {
      void submitSmoobuTest("stripe-session", { bookingId: smoobuTestBooking.bookingId });
    }
  });
  $("[data-smoobu-test-cancel]").addEventListener("click", () => {
    if (smoobuTestBooking?.state === "confirmed") void submitSmoobuTest("cancel", { bookingId: smoobuTestBooking.bookingId });
  });
  $("[data-smoobu-test-reset]").addEventListener("click", () => {
    if (smoobuTestBooking?.state === "cancelled") void submitSmoobuTest("reset", { bookingId: smoobuTestBooking.bookingId });
  });
  $("[data-smoobu-guests]").addEventListener("change", () => { if (state.bookingInput) void previewQuote(); });
  $("[data-guest-party]").addEventListener("change", () => {
    guestParty = { adults: Number($("[data-guest-adults]").value), children: Number($("[data-guest-children]").value) };
    renderGuestPartyOptions();
    if (state.bookingInput) {
      renderQuotePlaceholder("quoteUpdating");
      void previewQuote();
    }
  });
  otpInput.addEventListener("input", () => { otpInput.value = normalizeOtp(otpInput.value); });
  ownerMfaInput.addEventListener("input", () => { ownerMfaInput.value = normalizeOtp(ownerMfaInput.value); });
  $$('[data-locale]').forEach((button) => button.addEventListener("click", () => {
    if (ownerHost) return;
    state = transition(state, { type: "SET_LOCALE", locale: button.dataset.locale });
    applyCopy();
    if (state.screen === "account" && smoobuGuestAccessEnabled && state.reservation) void loadStayGuide();
    else if (state.screen === "account") void loadCustomerWelcome({ demoRelease: welcomePreviewState === 'released' });
  }));
  $$('[data-welcome-state]').forEach((button) => button.addEventListener("click", () => {
    if (!windowRef.__CN_LOCAL_DEMO__?.syntheticOnly) return;
    welcomePreviewState = button.dataset.welcomeState;
    renderWelcomePreview();
    if (welcomePreviewState === 'released') void loadCustomerWelcome({ demoRelease: true });
    else if (welcomePreviewState === 'locked') void loadCustomerWelcome();
    else renderCustomerWelcome();
  }));
  $("[data-stay-request-signin]").addEventListener("click", () => {
    state = transition(state, { type: "START_SIGNIN" });
    showScreen("signin");
    setAuthStage("email");
  });
  $("[data-guest-payment-refresh]").addEventListener("click", refreshGuestReturn);
  $("[data-demo-back-booking]").addEventListener("click", () => {
    if (guestCheckoutEnabled) windowRef.location.assign("/#availability");
    else showScreen("booking");
  });
  $$('[data-account-entry]').forEach((button) => button.addEventListener("click", loadAccount));
  $$('[data-availability-entry]').forEach((button) => button.addEventListener("click", openAvailability));
  $$('[data-route="availability"]').forEach((link) => link.addEventListener("click", (event) => { event.preventDefault(); openAvailability(); }));
  $$('[data-booking-entry]').forEach((button) => button.addEventListener("click", openBookingDetails));
  $("[data-traveller-count-input]").addEventListener("input", () => {
    syncTravellerNames();
    if (state.bookingInput) void previewQuote();
  });
  $("[data-booker-nationality]").addEventListener("change", syncTravellerNames);
  $("[data-back-availability]").addEventListener("click", () => showScreen("availability"));
  $("[data-calendar-days]").addEventListener("click", (event) => {
    const day = event.target.closest("[data-calendar-date]");
    if (day) selectCalendarDate(day.dataset.calendarDate);
  });
  $("[data-calendar-previous]").addEventListener("click", () => {
    const [year, month] = state.calendarMonth.split("-").map(Number);
    const prior = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
    loadCalendarMonth(prior);
  });
  $("[data-calendar-next]").addEventListener("click", () => {
    const [year, month] = state.calendarMonth.split("-").map(Number);
    const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
    loadCalendarMonth(next);
  });
  $$('[data-route="home"]').forEach((link) => link.addEventListener("click", (event) => { event.preventDefault(); showScreen("home"); }));
  $("[data-back-email]").addEventListener("click", () => { setAuthStage("email"); emailInput.focus(); });
  $("[data-paid-account-entry]").addEventListener("click", () => {
    if (state.stripeAttempt?.status !== "PAYMENT_VERIFIED") return;
    try {
      const email = windowRef.sessionStorage.getItem("cn-demo-booker-email");
      if (email && /^[^\s@]+@example\.com$/i.test(email)) emailInput.value = email;
    } catch { /* The guest can still enter the synthetic address manually. */ }
    showScreen("signin");
    setAuthStage("email");
    emailInput.focus();
  });
  $("[data-resend]").addEventListener("click", requestOtp);
  if (windowRef.__CN_LOCAL_DEMO__?.mailKey && ["127.0.0.1", "[::1]"].includes(windowRef.location.hostname)) {
    const tool = documentRef.createElement("div");
    tool.className = "local-demo";
    tool.innerHTML = '<strong data-i18n="localDemoTitle"></strong><p data-i18n="localDemoBody"></p>'
      + '<button type="button" data-i18n="revealCode"></button><output data-demo-code aria-live="polite"></output>';
    otpForm.append(tool);
    localOtpOutput = tool.querySelector("output");
    tool.querySelector("button").addEventListener("click", async () => {
      const email = state.email;
      try {
        const message = await apiJson(API_ROUTES.latestDemoMail + "?email=" + encodeURIComponent(email), { headers: localDemoHeaders() });
        if (state.email === email && state.authStage === "otp") {
          localOtpOutput.textContent = t("demoCode").replace("{code}", message.code);
        }
      } catch {
        if (state.email === email && state.authStage === "otp") localOtpOutput.textContent = t("demoUnavailable");
      }
    });
  }
  $("[data-logout]").addEventListener("click", logout);
  $("[data-retry-signin]").addEventListener("click", () => { state = transition(state, { type: "START_SIGNIN" }); showScreen("signin"); setAuthStage("email"); });

  windowRef.addEventListener("popstate", () => {
    const requested = windowRef.location.hash.slice(1);
    if (requested === "account") loadAccount();
    else if (requested === "signin") { showScreen("signin", { updateHash: false }); setAuthStage(state.authStage); }
    else if (requested === "availability") openAvailability();
    else if (requested === "booking" && state.quote) openBookingDetails();
    else if (requested === "booking") openAvailability();
    else if (requested === "checkout" && state.demoHold) { showScreen("checkout", { updateHash: false }); renderDemoCheckout(); }
    else if (requested === "owner" && state.workspace === "owner" && state.csrfToken) loadOwnerOperations();
    else showScreen("home", { updateHash: false });
  });

  if (guestCheckoutEnabled && guestReturnPath) {
    try {
      const locale = windowRef.sessionStorage.getItem("cn-checkout-locale");
      if (Object.hasOwn(GUEST_BOOKING_COPY, locale)) state = transition(state, { type: "SET_LOCALE", locale });
    } catch { /* The return page can still open in the default language. */ }
  }
  applyCopy();
  const initialRoute = windowRef.location.hash.slice(1);
  if (ownerHost) {
    showScreen("signin", { focus: false, updateHash: false });
    setAuthStage("owner-password");
  } else if (guestCheckoutEnabled && guestReturnPath) {
    showScreen("checkout", { focus: false, updateHash: false });
    void refreshGuestReturn();
  } else if (smoobuStripeReturn) {
    void openAvailability();
  } else if (windowRef.__CN_LOCAL_DEMO__?.stripeTestEnabled && ["/payment/return", "/payment/cancel"].includes(windowRef.location.pathname)) {
    const attemptId = new URLSearchParams(windowRef.location.search).get("attempt");
    state.stripeReturnOutcome = windowRef.location.pathname === "/payment/cancel" ? "cancelled" : "returned";
    showScreen("checkout", { focus: false, updateHash: false });
    const status = $("[data-demo-checkout-state]");
    if (status) status.textContent = t("demoCheckoutReturnedPending");
    if (attemptId) {
      void (async () => {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          try {
            const current = await refreshStripeAttempt(attemptId);
            if (["PAYMENT_VERIFIED", "EXPIRED", "MANUAL_REVIEW"].includes(current?.status)) break;
          } catch { /* Keep the return page calm while the webhook arrives. */ }
          await new Promise((resolve) => windowRef.setTimeout(resolve, 1500));
        }
      })();
    }
  } else if (initialRoute === "account") loadAccount();
  else if (initialRoute === "signin") { showScreen("signin", { focus: false, updateHash: false }); setAuthStage("email"); }
  else if (initialRoute === "availability") {
    showScreen("availability", { focus: false, updateHash: false });
    state.calendarMonth = monthForDate($("[data-booking-dates] [name=from]").value);
    renderCalendar();
    loadCalendarMonth(state.calendarMonth);
    if ($("[data-booking-dates] [name=from]").value && $("[data-booking-dates] [name=to]").value) checkDates();
  }
  else if (initialRoute === "booking") openAvailability();
  else showScreen("home", { focus: false, updateHash: false });
}

if (typeof document !== "undefined" && typeof window !== "undefined") browserApp(document, window);
