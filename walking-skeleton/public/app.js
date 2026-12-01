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
  ownerCalendar: "/api/v1/owner/calendar",
  ownerContinuityExport: "/api/v1/owner/continuity/export",
  ownerBeds24Status: "/api/v1/owner/beds24/status",
  ownerBeds24Sync: "/api/v1/owner/beds24/sync",
  reservationHistory: "/api/v1/me/reservations",
  customerPoliceForms: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/police-forms`,
  financialDocuments: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/financial-documents`,
  stayRequests: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/requests`,
  ownerWelcome: "/api/v1/owner/content/welcome",
  ownerWelcomePublish: "/api/v1/owner/content/welcome/publish",
  ownerWelcomeRollback: "/api/v1/owner/content/welcome/rollback",
  documentSpecimen: (reservationId) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/documents/specimen`,
  customerWelcome: (reservationId, locale, demoRelease = false) => `/api/v1/me/reservations/${encodeURIComponent(reservationId)}/welcome?locale=${encodeURIComponent(locale)}${demoRelease ? '&demoState=released' : ''}`,
});

export const COPY = Object.freeze({
  fr: {
    skip: "Aller au contenu", demoTitle: "Walking skeleton local", demoBody: "Données synthétiques uniquement. Aucune disponibilité, aucun paiement et aucun envoi réel.",
    brandHomeLabel: "Chez Nours — accueil", titleHome: "Chez Nours — accueil", titleSignin: "Chez Nours — accès au séjour", titleAccount: "Chez Nours — mon séjour", titleAvailability: "Chez Nours — disponibilités exemple", titleBooking: "Chez Nours — informations du séjour", titleCheckout: "Chez Nours — simulation de paiement", titleError: "Chez Nours — erreur d’accès",
    primaryNav: "Navigation principale", language: "Langue", navHome: "Accueil", navAvailability: "Disponibilités", navAccount: "Mon séjour", titleOwner: "Chez Nours — espace propriétaire", ownerDemoHint: "Démo locale : ouvrez owner.chez-nours.localhost, utilisez owner.chez-nours@example.com, puis lancez npm run demo:owner-password et npm run demo:owner-totp dans le terminal.", ownerPasswordTitle: "Connexion propriétaire", ownerPasswordHelp: "Connectez-vous avec votre mot de passe, puis confirmez avec votre code TOTP.", ownerPasswordLabel: "Mot de passe", ownerPasswordAction: "Continuer vers le code TOTP", ownerPasswordChecking: "Vérification…", ownerPasswordError: "Identifiants incorrects ou connexion indisponible.", ownerMfaTitle: "Vérification propriétaire", ownerMfaHelp: "Saisissez le code TOTP de l’outil local. Il s’agit d’un compte de démonstration.", ownerMfaLabel: "Code TOTP à six chiffres", ownerMfaAction: "Vérifier et ouvrir les opérations", ownerMfaChecking: "Vérification…", ownerMfaError: "Code invalide ou vérification indisponible.", ownerMark: "Espace propriétaire · revue", ownerTitle: "Vue des opérations", ownerDescription: "Données synthétiques en lecture seule. Aucun inventaire ni état de canal ne sera modifié.", ownerAlertTitle: "Alerte à traiter", ownerAlertSeverity: "Prioritaire", ownerAlertBody: "Les données de canal d’exemple sont périmées. Réconciliez les disponibilités avant toute réservation.", ownerChannelTitle: "Santé des canaux", ownerChannelStale: "Synchronisation en retard", ownerChannelAge: "Dernière synchronisation : {minutes} min · intervalle attendu : {interval} min", ownerReservationsTitle: "Réservations confirmées", ownerHoldsTitle: "Holds de démonstration", ownerNoGuestData: "Aucun nom, e-mail ou détail de paiement n’est inclus dans cet écran.", ownerSource: "Jeu de données local uniquement", ownerStateConfirmed: "Confirmée", ownerStateActive: "Active", ownerStateExpired: "Expirée", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 voyageur", ownerGuestCountOther: "{count} voyageurs", ownerBackHome: "Retour à l’accueil", ownerWelcomeSectionTitle: "Message d’accueil", ownerWelcomeDescription: "Contenu destiné aux voyageurs. Le brouillon reste dans cet onglet; les versions publiées sont conservées sur le serveur local. Rien n’est publié sur le site public.", ownerWelcomeVersionLabel: "Version {version} · {status}{draft}", ownerWelcomePublished: "publiée en simulation locale", ownerWelcomeEdited: " · modifications non publiées", ownerWelcomeDemoMark: "Aperçu fictif · non publié", ownerWelcomeLocaleFr: "Français", ownerWelcomeLocaleEn: "Anglais", ownerWelcomeLocaleEs: "Espagnol", ownerWelcomeTitleLabel: "Titre", ownerWelcomeBodyLabel: "Message", ownerWelcomePreviewTitle: "Aperçu", ownerWelcomePreviewLocale: "Langue de l’aperçu", ownerWelcomePublish: "Simuler la publication", ownerWelcomeRollback: "Simuler le retour à la version précédente", ownerWelcomeRollbackUnavailable: "Aucune version antérieure disponible.", ownerWelcomeValidationError: "Renseignez un titre et un message dans les trois langues avant de publier.", ownerWelcomePublishSuccess: "La version {version} a été enregistrée sur le serveur local; elle n’est pas publique.", ownerWelcomeRollbackSuccess: "Nouvelle version {version} créée à partir de la version {source}.", ownerWelcomeHistoryTitle: "Historique des versions", ownerWelcomeHistoryItem: "Version {version} · {date}{source}", ownerWelcomeHistorySource: " · copie de la version {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Une autre modification a été enregistrée. L’historique a été actualisé; votre brouillon est conservé. Vérifiez les versions avant de réessayer.", ownerWelcomeSaveFailed: "Impossible d’enregistrer cette version. Votre brouillon est conservé dans cet onglet.", ownerWelcomeHistoryLoadFailed: "Impossible de charger l’historique des versions.", ownerWelcomeVersionConflictRefreshFailed: "Une autre modification existe, mais l’historique n’a pas pu être actualisé. Votre brouillon est conservé.", ownerWelcomeFreshAuthRequired: "La vérification récente a expiré. Reconnectez-vous pour publier ou restaurer une version.", ownerWelcomeReauthAction: "Se reconnecter",
    heroLead: "Une maison de montagne à découvrir avec clarté, puis un séjour à retrouver en toute simplicité.", heroAction: "Accéder à mon séjour", datesAction: "Voir les dates exemples",
    photoRequired: "Photographie réelle requise", photoBrief: "Scène neutre de démonstration — aucun intérieur n’est représenté.",
    evidenceMark: "Cette première tranche", evidenceTitle: "L’accueil avant les promesses", evidenceBody: "Cette démonstration valide l’accès au compte et l’exploration du calendrier. Photos, faits, disponibilités et tarifs réels restent à fournir.",
    evidenceIdentity: "Identité", evidenceIdentityValue: "Mot de passe inutile", evidenceLanguages: "Langues", evidenceData: "Données", evidenceDataValue: "Synthétiques et locales",
    bookingDetailsAction: "Saisir les informations du séjour", bookingStepMark: "Étape suivante · exemple local", bookingTitle: "Informations du séjour", bookingIntro: "Indiquez votre prénom, votre nom et votre adresse e-mail, puis le nombre de voyageurs et votre nationalité. Le téléphone est facultatif.", bookingDemoPrivacy: "Démo Stripe uniquement : utilisez une adresse fictive @example.com. Elle est conservée localement pour relier le paiement vérifié à l’accès au séjour; noms, nationalité et téléphone restent dans cet onglet.", bookingPartyTitle: "Voyageurs et nationalité", travellerCountLabel: "Nombre de voyageurs", bookerNationalityLabel: "Nationalité de la personne qui réserve", nationalityChoose: "Choisir une nationalité", nationalityFrance: "France", nationalitySpain: "Espagne", nationalityOther: "Autre nationalité…", nationalityOtherLabel: "Préciser la nationalité", travellerNamesRule: "Si la personne qui réserve n’est pas française, le nom de chaque voyageur est demandé.", travellerNamesTitle: "Nom des voyageurs", travellerNameLabel: "Nom complet du voyageur {number}", travellerCountNeed: "Indiquez le nombre total de voyageurs.", travellerCountOne: "1 voyageur au total", travellerCountOther: "{count} voyageurs au total", capacityPending: "La capacité exacte du logement reste à confirmer avant toute réservation réelle.", termsTitle: "Conditions à consulter", cancellationTitle: "Annulation et remboursement", cancellationPending: "La politique approuvée sera affichée ici avant le paiement.", houseRulesTitle: "Règles de la maison", houseRulesPending: "Les règles validées seront consultables ici avant le paiement.", paymentUnavailable: "Paiement indisponible dans cette démonstration", demoCheckoutAction: "Continuer vers la simulation locale", demoCheckoutMark: "Parcours local uniquement", demoCheckoutTitle: "Simulation de paiement", demoCheckoutIntro: "Cette maquette ne crée aucune session Stripe et ne débite aucun paiement.", demoOnlyLabel: "Simulation locale · aucun paiement", demoCheckoutStateTitle: "État de la simulation", demoCheckoutOpen: "Le checkout simulé est prêt. Aucune donnée de contact n’a été envoyée.", demoCheckoutReturnedPending: "Retour navigateur reçu. Le serveur signale toujours « en attente »; aucune réservation n’est confirmée.", demoCheckoutSuccess: "Le serveur a enregistré un événement de réussite simulé. Aucune réservation ni aucun paiement réel n’existent.", demoCheckoutFailure: "Le serveur a enregistré un échec simulé. Aucune réservation n’a été créée.", demoCheckoutExpired: "Le hold de démonstration a expiré. Aucune réservation n’a été créée.", demoCheckoutNoBooking: "Aucune réservation réelle n’est créée, même après un succès simulé.", demoReturnAction: "Revenir sans événement de paiement", demoSuccessAction: "Simuler un événement de réussite", demoFailureAction: "Simuler un événement d’échec", demoCheckStatus: "Vérifier l’état côté serveur", demoBackToDetails: "Revenir aux informations", demoHoldExpires: "Le hold de démonstration expire à", demoDatesUnavailable: "Ces dates ne sont plus ouvertes dans le calendrier de démonstration. Choisissez une autre période.", demoUnavailable: "La simulation locale n’est pas disponible. Réessayez.", backToDates: "Retour au calendrier", bookingSummaryTitle: "Votre sélection",
    bookerDetailsTitle: "Informations du réservant", bookerFirstNameLabel: "Prénom", bookerLastNameLabel: "Nom", bookerEmailLabel: "Adresse e-mail", bookerPhoneLabel: "Téléphone · facultatif", travellersSectionTitle: "Voyageurs",
    accountMark: "Espace voyageur", signinTitle: "Retrouver votre séjour", signinLead: "Recevez un code à usage unique. Aucun mot de passe à mémoriser.",
    policeFormsMark: "Formalités du séjour", policeFormsTitle: "État des voyageurs", policeFormsComplete: "Toutes les formalités requises sont validées.", policeFormsPending: "{validated} sur {required} formalités sont validées. Les informations d’accès restent protégées.", policeFormItem: "Voyageur {index} · {status}", policeFormValidated: "Validé", policeFormSubmitted: "À vérifier", policeFormMissing: "À renseigner", financialDocumentsMark: "Documents financiers", financialDocumentsTitle: "État des documents", financialDocumentAvailable: "Disponible", financialDocumentNotConfigured: "En attente de configuration", financialDocumentDisabled: "Désactivé jusqu’à validation fiscale", stayRequestsMark: "Demandes liées au séjour", stayRequestsTitle: "Besoin d’une modification ?", stayRequestKindLabel: "Type de demande", stayRequestModification: "Modification", stayRequestCancellation: "Annulation", stayRequestMessageLabel: "Votre demande", stayRequestSubmit: "Envoyer la demande", stayRequestSent: "Demande envoyée.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "Aucune demande pour ce séjour.",
    trustNote: "Le code ne confirme ni paiement ni réservation. Il ouvre uniquement les données autorisées de ce compte synthétique.",
    emailTitle: "Recevoir un code", emailHelp: "Pour cette démonstration locale, utilisez l’adresse synthétique préremplie.", emailLabel: "Adresse e-mail", emailAction: "Envoyer le code", emailSending: "Envoi en cours…",
    backEmail: "Modifier l’adresse", otpTitle: "Saisir le code", otpHelp: "Saisissez les six chiffres reçus. Le message reste volontairement générique.", otpLabel: "Code à six chiffres", otpAction: "Ouvrir mon séjour", otpChecking: "Vérification…", resend: "Renvoyer un code",
    localDemoTitle: "Outil local uniquement", localDemoBody: "Révèle le code synthétique du puits de test. Cette fonction n’existe pas en production.", revealCode: "Révéler le code synthétique",
    accountTitle: "Vos séjours", accountHistoryTitle: "Réservations associées à votre compte", accountHistoryLoading: "Chargement de vos séjours…", accountHistoryEmpty: "Aucune réservation n’est associée à ce compte.", accountHistoryItem: "Séjour du {arrival} au {departure} · {total}", logout: "Se déconnecter", accountLoading: "Chargement de votre réservation…", syntheticFixture: "Réservation synthétique locale", reservationStatus: "Accès autorisé", stayHeading: "Détails du séjour sélectionné",
    arrival: "Arrivée", departure: "Départ", specimenTotal: "Total de spécimen", boundaryTitle: "Limite de cette tranche", boundaryBody: "Aucune facture, instruction d’accès, disponibilité ou action de paiement n’est disponible dans ce walking skeleton.", stayResourcesTitle: "Préparer le séjour", welcomeGuideMark: "Guide de séjour", welcomeGuideTitle: "Les repères utiles, au même endroit", welcomeGuideBody: "Relisez votre confirmation et gardez le portail à portée de main. Les informations vérifiées sur le logement seront ajoutées ici.", arrivalDetailsMark: "Accès protégé", arrivalDetailsTitle: "Informations d’arrivée", arrivalDetailsStatus: "Protégées jusqu’à la fenêtre de mise à disposition", arrivalDetailsBody: "L’adresse précise et les instructions d’accès apparaîtront ici lorsque les conditions seront réunies, normalement 48 heures avant l’arrivée. Aucun code réel n’est inclus dans cette démonstration.", welcomeDemoLabel: "États de démonstration · aucun contenu réel", welcomeStateLabel: "État du guide de démonstration", welcomeStateLocked: "Protégé", welcomeStateReleased: "Disponible", welcomeStateOffline: "Copie hors ligne", welcomeReleasedStatus: "État disponible · simulation locale", welcomeOfflineStatus: "Copie hors ligne · spécimen local", welcomeLockedNote: "Les informations d’arrivée ne sont pas présentes dans la page tant que leur fenêtre de mise à disposition n’est pas atteinte.", welcomeReleasedNote: "État de démonstration uniquement. Les informations réelles ne sont pas chargées et aucun secret ne s’affiche.", welcomeOfflineNote: "Aucun fichier n’est créé ni conservé. Les copies hors ligne réelles pourront devenir obsolètes.", documentMark: "Documents", documentTitle: "Confirmation de séjour · spécimen", documentBody: "Spécimen synthétique, non émis. Ni facture ni reçu; ne prouve ni réservation ni paiement.", documentDetails: "Afficher le contenu du spécimen", documentReference: "Référence", documentDates: "Dates du séjour", documentAmount: "Total illustratif", documentNotice: "Données fictives · spécimen non émis · aucune preuve de réservation ou de paiement.", documentSpecimenAction: "Créer le spécimen de séjour", documentSpecimenWorking: "Création du spécimen…", documentSpecimenSuccess: "Spécimen {sequence} prêt. SHA-256 : {sha256}.", documentSpecimenError: "Impossible de créer ou de récupérer le spécimen. Réessayez.", documentSpecimenAccessError: "Spécimen indisponible ou accès non autorisé.", documentSpecimenInvalidLocale: "Langue de document non prise en charge.", documentSpecimenIdLabel: "Identifiant du document", documentSpecimenSequenceLabel: "Séquence", documentSpecimenLocaleLabel: "Langue du document", documentSpecimenHashLabel: "Empreinte SHA-256", documentSpecimenCreatedLabel: "Créé le", documentSpecimenDownload: "Télécharger le fichier HTML", documentSpecimenOpenPrint: "Ouvrir pour lire ou imprimer", documentSpecimenOpenHint: "Le document s’ouvrira dans un onglet isolé. Utilisez l’impression du navigateur si nécessaire.",
    availabilityTitle: "Choisir les dates", availabilityIntro: "Consultez un calendrier d’exemple, puis examinez la forme d’un devis. Rien ici ne reflète l’inventaire ou les tarifs réels.", datesLabel: "Arrivée", departureLabel: "Départ", guestsLabel: "Voyageurs", availabilityAction: "Vérifier les dates exemples", availabilityFixture: "Calendrier synthétique · non réservable", available: "Exemple ouvert", unavailable: "Exemple fermé", calendarPrevious: "Mois précédent", calendarNext: "Mois suivant", calendarChooseArrival: "Sélectionnez votre date d’arrivée, puis votre date de départ.", calendarChooseDeparture: "Choisissez maintenant votre date de départ.", calendarSelected: "Dates sélectionnées", calendarGridLabel: "Calendrier des disponibilités exemples", selectedDatesUnavailable: "Cette sélection contient des nuits indiquées comme fermées dans le calendrier exemple.", quoteTitle: "Aperçu du devis", quoteStay: "Séjour sélectionné", quoteChooseDates: "Choisissez une arrivée et un départ pour voir le prix exemple.", quoteUpdating: "Mise à jour du prix exemple…", quoteUnavailable: "Cette période comprend des nuits fermées dans le calendrier exemple. Essayez d’autres dates.", quoteStayDetails: "Du {arrival} au {departure} · {nights} nuits", quoteAccommodation: "Hébergement · exemple uniquement", quoteFees: "Frais obligatoires · exemple uniquement", quoteTotal: "Total illustratif", quoteWarning: "Montants de maquette uniquement. Ce n’est ni un tarif, ni une offre, ni un devis payable.", bookingDisabled: "La réservation reste fermée tant que les disponibilités, tarifs et conditions réels ne sont pas configurés.", invalidDateRange: "Choisissez une date de départ postérieure à l’arrivée.", invalidGuests: "Saisissez au moins un voyageur.", noNights: "Aucune nuit à afficher pour cette période.",
    errorMark: "Accès au séjour", errorTitle: "Impossible d’ouvrir cette page", genericError: "Vérifiez votre code ou recommencez. Aucune information de compte n’est révélée.", retry: "Recommencer", footer: "Walking skeleton non productif",
    invalidEmail: "Saisissez une adresse e-mail valide.", invalidOtp: "Saisissez exactement six chiffres.", genericOtpSent: "Si ce compte est disponible, un code a été préparé.", genericVerifyError: "Le code est invalide, expiré ou déjà utilisé.", genericNetworkError: "La connexion locale a échoué. Réessayez.", demoUnavailable: "Le révélateur local n’est pas disponible.", demoCode: "Code synthétique : {code}", signedOut: "Vous êtes déconnecté.", sessionExpired: "Votre session n’est plus active. Demandez un nouveau code.", logoutUnconfirmed: "La déconnexion n’a pas pu être confirmée. Réessayez ou fermez ce navigateur pour protéger votre séjour.",
  },
  en: {
    skip: "Skip to content", demoTitle: "Local walking skeleton", demoBody: "Synthetic data only. No live availability, payment or message delivery.",
    brandHomeLabel: "Chez Nours — home", titleHome: "Chez Nours — home", titleSignin: "Chez Nours — stay sign-in", titleAccount: "Chez Nours — my stay", titleAvailability: "Chez Nours — example dates", titleBooking: "Chez Nours — stay details", titleCheckout: "Chez Nours — payment simulation", titleError: "Chez Nours — access error",
    primaryNav: "Primary navigation", language: "Language", navHome: "Home", navAvailability: "Availability", navAccount: "My stay", titleOwner: "Chez Nours — owner space", ownerDemoHint: "Local demo: open owner.chez-nours.localhost, use owner.chez-nours@example.com, then run npm run demo:owner-password and npm run demo:owner-totp in a terminal.", ownerPasswordTitle: "Owner sign in", ownerPasswordHelp: "Sign in with your password, then confirm with your TOTP code.", ownerPasswordLabel: "Password", ownerPasswordAction: "Continue to TOTP", ownerPasswordChecking: "Checking…", ownerPasswordError: "Incorrect credentials or sign-in unavailable.", ownerMfaTitle: "Owner verification", ownerMfaHelp: "Enter the TOTP code from the local tool. This is a demo account.", ownerMfaLabel: "Six-digit TOTP code", ownerMfaAction: "Verify and open operations", ownerMfaChecking: "Verifying…", ownerMfaError: "Invalid code or verification unavailable.", ownerMark: "Owner space · review", ownerTitle: "Operations overview", ownerDescription: "Synthetic, read-only data. No inventory or channel state will be changed.", ownerAlertTitle: "Alert to review", ownerAlertSeverity: "Priority", ownerAlertBody: "The sample channel data is stale. Reconcile availability before accepting bookings.", ownerChannelTitle: "Channel health", ownerChannelStale: "Synchronization is delayed", ownerChannelAge: "Last sync: {minutes} min · expected interval: {interval} min", ownerReservationsTitle: "Confirmed reservations", ownerHoldsTitle: "Demonstration holds", ownerNoGuestData: "No guest names, email addresses or payment details are included here.", ownerSource: "Local fixture only", ownerStateConfirmed: "Confirmed", ownerStateActive: "Active", ownerStateExpired: "Expired", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 traveller", ownerGuestCountOther: "{count} travellers", ownerBackHome: "Back to home", ownerWelcomeSectionTitle: "Welcome message", ownerWelcomeDescription: "Guest-facing content. Drafts stay in this tab; published versions persist on the local server. Nothing is published on the public site.", ownerWelcomeVersionLabel: "Version {version} · {status}{draft}", ownerWelcomePublished: "published in local simulation", ownerWelcomeEdited: " · unpublished edits", ownerWelcomeDemoMark: "Fictional preview · not published", ownerWelcomeLocaleFr: "French", ownerWelcomeLocaleEn: "English", ownerWelcomeLocaleEs: "Spanish", ownerWelcomeTitleLabel: "Title", ownerWelcomeBodyLabel: "Message", ownerWelcomePreviewTitle: "Preview", ownerWelcomePreviewLocale: "Preview language", ownerWelcomePublish: "Simulate publishing", ownerWelcomeRollback: "Simulate rollback to previous version", ownerWelcomeRollbackUnavailable: "No previous version is available.", ownerWelcomeValidationError: "Fill in a title and message in all three languages before publishing.", ownerWelcomePublishSuccess: "Version {version} saved on the local server; it is not public.", ownerWelcomeRollbackSuccess: "New version {version} created from version {source}.", ownerWelcomeHistoryTitle: "Version history", ownerWelcomeHistoryItem: "Version {version} · {date}{source}", ownerWelcomeHistorySource: " · copy of version {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Another change was saved. The history is refreshed; your draft is preserved. Review the versions before trying again.", ownerWelcomeSaveFailed: "This version could not be saved. Your draft is preserved in this tab.", ownerWelcomeHistoryLoadFailed: "The version history could not be loaded.", ownerWelcomeVersionConflictRefreshFailed: "A competing change exists, but history could not be refreshed. Your draft is preserved.", ownerWelcomeFreshAuthRequired: "Recent verification has expired. Sign in again to publish or restore a version.", ownerWelcomeReauthAction: "Sign in again",
    heroLead: "A mountain home to discover with clarity, then a stay to retrieve without friction.", heroAction: "Access my stay", datesAction: "Explore example dates",
    photoRequired: "Real photography required", photoBrief: "Neutral demonstration stage — no interior is represented.",
    evidenceMark: "This next slice", evidenceTitle: "A clearer way to explore", evidenceBody: "This demonstration adds a sample calendar and quote preview. Real photography, property facts, availability and rates still need to be supplied.",
    evidenceIdentity: "Identity", evidenceIdentityValue: "No password needed", evidenceLanguages: "Languages", evidenceData: "Data", evidenceDataValue: "Synthetic and local",
    bookingDetailsAction: "Enter stay details", bookingStepMark: "Next step · local example", bookingTitle: "Stay details", bookingIntro: "Enter your first and last name and email, then the number of travellers and your nationality. Phone is optional.", bookingDemoPrivacy: "Stripe demo only: use a fictional @example.com address. It is stored locally to link verified payment to stay access; names, nationality and phone stay in this tab.", bookingPartyTitle: "Travellers and nationality", travellerCountLabel: "Number of travellers", bookerNationalityLabel: "Booker's nationality", nationalityChoose: "Choose a nationality", nationalityFrance: "France", nationalitySpain: "Spain", nationalityOther: "Other nationality…", nationalityOtherLabel: "Specify nationality", travellerNamesRule: "If the booker is not French, the name of every traveller is required.", travellerNamesTitle: "Traveller names", travellerNameLabel: "Full name of traveller {number}", travellerCountNeed: "Enter the total number of travellers.", travellerCountOne: "1 traveller in total", travellerCountOther: "{count} travellers in total", capacityPending: "The flat's exact occupancy limit still needs confirmation before real bookings.", termsTitle: "Terms to review", cancellationTitle: "Cancellation and refunds", cancellationPending: "The approved policy will be shown here before payment.", houseRulesTitle: "House rules", houseRulesPending: "The approved rules will be available here before payment.", paymentUnavailable: "Payment is unavailable in this demonstration", demoCheckoutAction: "Continue to local simulation", demoCheckoutMark: "Local flow only", demoCheckoutTitle: "Payment simulation", demoCheckoutIntro: "This mockup creates no Stripe session and charges no payment.", demoOnlyLabel: "Local simulation · no payment", demoCheckoutStateTitle: "Simulation status", demoCheckoutOpen: "The simulated checkout is ready. No contact details were sent.", demoCheckoutReturnedPending: "Browser return received. The server still reports pending; no reservation is confirmed.", demoCheckoutSuccess: "The server recorded a simulated success event. No real payment or reservation exists.", demoCheckoutFailure: "The server recorded a simulated failure. No reservation was created.", demoCheckoutExpired: "The demonstration hold expired. No reservation was created.", demoCheckoutNoBooking: "No real reservation is created, even after a simulated success.", demoReturnAction: "Return without a payment event", demoSuccessAction: "Simulate a successful event", demoFailureAction: "Simulate a failed event", demoCheckStatus: "Check server status", demoBackToDetails: "Back to details", demoHoldExpires: "Demonstration hold expires at", demoDatesUnavailable: "These dates are no longer open in the sample calendar. Choose another stay.", demoUnavailable: "The local simulation is unavailable. Try again.", backToDates: "Back to calendar", bookingSummaryTitle: "Your selection",
    bookerDetailsTitle: "Booker information", bookerFirstNameLabel: "First name", bookerLastNameLabel: "Last name", bookerEmailLabel: "Email address", bookerPhoneLabel: "Phone · optional", travellersSectionTitle: "Travellers",
    accountMark: "Guest space", signinTitle: "Retrieve your stay", signinLead: "Receive a single-use code. There is no password to remember.",
    policeFormsMark: "Stay formalities", policeFormsTitle: "Traveller readiness", policeFormsComplete: "All required formalities are validated.", policeFormsPending: "{validated} of {required} formalities are validated. Access information remains protected.", policeFormItem: "Traveller {index} · {status}", policeFormValidated: "Validated", policeFormSubmitted: "Under review", policeFormMissing: "To complete", financialDocumentsMark: "Financial documents", financialDocumentsTitle: "Document status", financialDocumentAvailable: "Available", financialDocumentNotConfigured: "Awaiting configuration", financialDocumentDisabled: "Disabled pending tax review", stayRequestsMark: "Stay requests", stayRequestsTitle: "Need a change?", stayRequestKindLabel: "Request type", stayRequestModification: "Modification", stayRequestCancellation: "Cancellation", stayRequestMessageLabel: "Your request", stayRequestSubmit: "Send request", stayRequestSent: "Request sent.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "No requests for this stay.",
    trustNote: "The code confirms neither payment nor booking. It only opens the records authorized for this synthetic account.",
    emailTitle: "Receive a code", emailHelp: "For this local demonstration, use the pre-filled synthetic address.", emailLabel: "Email address", emailAction: "Send the code", emailSending: "Sending…",
    backEmail: "Change the address", otpTitle: "Enter the code", otpHelp: "Enter the six digits you received. The message intentionally remains generic.", otpLabel: "Six-digit code", otpAction: "Open my stay", otpChecking: "Checking…", resend: "Send another code",
    localDemoTitle: "Local tool only", localDemoBody: "Reveals the synthetic code from the test sink. This feature does not exist in production.", revealCode: "Reveal the synthetic code",
    accountTitle: "Your stays", accountHistoryTitle: "Reservations linked to your account", accountHistoryLoading: "Loading your stays…", accountHistoryEmpty: "No reservation is linked to this account.", accountHistoryItem: "Stay from {arrival} to {departure} · {total}", logout: "Sign out", accountLoading: "Loading your reservation…", syntheticFixture: "Local synthetic reservation", reservationStatus: "Access authorized", stayHeading: "Selected stay details",
    arrival: "Arrival", departure: "Departure", specimenTotal: "Specimen total", boundaryTitle: "Boundary of this slice", boundaryBody: "No invoice, access instruction, availability or payment action is available in this walking skeleton.", stayResourcesTitle: "Prepare for your stay", welcomeGuideMark: "Stay guide", welcomeGuideTitle: "Useful details, in one place", welcomeGuideBody: "Review your confirmation and keep the portal close at hand. Verified information about the flat will be added here.", arrivalDetailsMark: "Protected access", arrivalDetailsTitle: "Arrival information", arrivalDetailsStatus: "Protected until the release window", arrivalDetailsBody: "The exact address and access instructions will appear here when the stay conditions are met, normally 48 hours before arrival. This demonstration contains no real access code.", welcomeDemoLabel: "Demonstration states · no real content", welcomeStateLabel: "Demonstration guide state", welcomeStateLocked: "Locked", welcomeStateReleased: "Available", welcomeStateOffline: "Offline copy", welcomeReleasedStatus: "Available state · local simulation", welcomeOfflineStatus: "Offline copy · local specimen", welcomeLockedNote: "Arrival information is absent from the page until its release window is reached.", welcomeReleasedNote: "Demonstration state only. Real information is not loaded and no secret is shown.", welcomeOfflineNote: "No file is created or retained. Real offline copies may become outdated.", documentMark: "Documents", documentTitle: "Stay confirmation · specimen", documentBody: "Synthetic specimen, not issued. Not an invoice or receipt and not proof of a booking or payment.", documentDetails: "Show specimen contents", documentReference: "Reference", documentDates: "Stay dates", documentAmount: "Illustrative total", documentNotice: "Fictional data · specimen not issued · no proof of booking or payment.", documentSpecimenAction: "Create stay specimen", documentSpecimenWorking: "Creating specimen…", documentSpecimenSuccess: "Specimen {sequence} is ready. SHA-256: {sha256}.", documentSpecimenError: "Could not create or retrieve the specimen. Try again.", documentSpecimenAccessError: "Specimen unavailable or access not authorized.", documentSpecimenInvalidLocale: "This document language is not supported.", documentSpecimenIdLabel: "Document ID", documentSpecimenSequenceLabel: "Sequence", documentSpecimenLocaleLabel: "Document language", documentSpecimenHashLabel: "SHA-256 hash", documentSpecimenCreatedLabel: "Created", documentSpecimenDownload: "Download HTML file", documentSpecimenOpenPrint: "Open to read or print", documentSpecimenOpenHint: "The document opens in an isolated tab. Use the browser’s print command if needed.",
    availabilityTitle: "Choose your dates", availabilityIntro: "Explore a sample calendar, then review the shape of a quote. Nothing here reflects real inventory or rates.", datesLabel: "Check-in", departureLabel: "Check-out", guestsLabel: "Guests", availabilityAction: "Check sample dates", availabilityFixture: "Synthetic calendar · not bookable", available: "Sample open", unavailable: "Sample closed", calendarPrevious: "Previous month", calendarNext: "Next month", calendarChooseArrival: "Select your arrival date, then your departure date.", calendarChooseDeparture: "Now choose your departure date.", calendarSelected: "Selected dates", calendarGridLabel: "Sample availability calendar", selectedDatesUnavailable: "This selection includes nights marked closed in the sample calendar.", quoteTitle: "Quote preview", quoteStay: "Selected stay", quoteChooseDates: "Choose arrival and departure dates to see the sample price.", quoteUpdating: "Updating sample price…", quoteUnavailable: "This stay includes nights marked closed in the sample calendar. Try different dates.", quoteStayDetails: "{nights} nights · {arrival} to {departure}", quoteAccommodation: "Accommodation · example only", quoteFees: "Mandatory fees · example only", quoteTotal: "Illustrative total", quoteWarning: "Mockup amounts only. This is not a rate, offer or payable quote.", bookingDisabled: "Booking stays closed until real availability, rates and terms are configured.", invalidDateRange: "Choose a departure after arrival.", invalidGuests: "Enter at least one guest.", noNights: "No nights to show for this period.",
    errorMark: "Stay access", errorTitle: "This page cannot be opened", genericError: "Check your code or start again. No account information has been revealed.", retry: "Start again", footer: "Non-production walking skeleton",
    invalidEmail: "Enter a valid email address.", invalidOtp: "Enter exactly six digits.", genericOtpSent: "If this account is available, a code has been prepared.", genericVerifyError: "The code is invalid, expired or already used.", genericNetworkError: "The local connection failed. Try again.", demoUnavailable: "The local reveal tool is unavailable.", demoCode: "Synthetic code: {code}", signedOut: "You are signed out.", sessionExpired: "Your session is no longer active. Request a new code.", logoutUnconfirmed: "Sign-out could not be confirmed. Try again or close this browser to protect your stay.",
  },
  es: {
    skip: "Saltar al contenido", demoTitle: "Walking skeleton local", demoBody: "Solo datos sintéticos. Sin disponibilidad, pagos ni mensajes reales.",
    brandHomeLabel: "Chez Nours — inicio", titleHome: "Chez Nours — inicio", titleSignin: "Chez Nours — acceso a la estancia", titleAccount: "Chez Nours — mi estancia", titleAvailability: "Chez Nours — fechas de ejemplo", titleBooking: "Chez Nours — datos de la estancia", titleCheckout: "Chez Nours — simulación de pago", titleError: "Chez Nours — error de acceso",
    primaryNav: "Navegación principal", language: "Idioma", navHome: "Inicio", navAvailability: "Disponibilidad", navAccount: "Mi estancia", titleOwner: "Chez Nours — espacio del propietario", ownerDemoHint: "Demo local: abra owner.chez-nours.localhost, use owner.chez-nours@example.com y ejecute npm run demo:owner-password y npm run demo:owner-totp en un terminal.", ownerPasswordTitle: "Acceso del propietario", ownerPasswordHelp: "Inicie sesión con su contraseña y confirme después con el código TOTP.", ownerPasswordLabel: "Contraseña", ownerPasswordAction: "Continuar al código TOTP", ownerPasswordChecking: "Verificando…", ownerPasswordError: "Credenciales incorrectas o acceso no disponible.", ownerMfaTitle: "Verificación del propietario", ownerMfaHelp: "Introduzca el código TOTP de la herramienta local. Es una cuenta de demostración.", ownerMfaLabel: "Código TOTP de seis dígitos", ownerMfaAction: "Verificar y abrir operaciones", ownerMfaChecking: "Verificando…", ownerMfaError: "Código no válido o verificación no disponible.", ownerMark: "Espacio del propietario · revisión", ownerTitle: "Vista de operaciones", ownerDescription: "Datos sintéticos de solo lectura. No se modificará el inventario ni el estado del canal.", ownerAlertTitle: "Alerta pendiente", ownerAlertSeverity: "Prioritaria", ownerAlertBody: "Los datos de canal de ejemplo están desactualizados. Reconcilie la disponibilidad antes de aceptar reservas.", ownerChannelTitle: "Estado de los canales", ownerChannelStale: "Sincronización retrasada", ownerChannelAge: "Última sincronización: {minutes} min · intervalo previsto: {interval} min", ownerReservationsTitle: "Reservas confirmadas", ownerHoldsTitle: "Holds de demostración", ownerNoGuestData: "Esta vista no incluye nombres, correos ni datos de pago de huéspedes.", ownerSource: "Solo datos locales de ejemplo", ownerStateConfirmed: "Confirmada", ownerStateActive: "Activo", ownerStateExpired: "Caducado", ownerStayDates: "{arrival} – {departure}", ownerGuestCountOne: "1 viajero", ownerGuestCountOther: "{count} viajeros", ownerBackHome: "Volver al inicio", ownerWelcomeSectionTitle: "Mensaje de bienvenida", ownerWelcomeDescription: "Contenido para huéspedes. Los borradores permanecen en esta pestaña; las versiones publicadas se guardan en el servidor local. No se publica nada en el sitio público.", ownerWelcomeVersionLabel: "Versión {version} · {status}{draft}", ownerWelcomePublished: "publicada en simulación local", ownerWelcomeEdited: " · cambios sin publicar", ownerWelcomeDemoMark: "Vista previa ficticia · no publicada", ownerWelcomeLocaleFr: "Francés", ownerWelcomeLocaleEn: "Inglés", ownerWelcomeLocaleEs: "Español", ownerWelcomeTitleLabel: "Título", ownerWelcomeBodyLabel: "Mensaje", ownerWelcomePreviewTitle: "Vista previa", ownerWelcomePreviewLocale: "Idioma de vista previa", ownerWelcomePublish: "Simular publicación", ownerWelcomeRollback: "Simular la restauración de la versión anterior", ownerWelcomeRollbackUnavailable: "No hay ninguna versión anterior disponible.", ownerWelcomeValidationError: "Complete el título y el mensaje en los tres idiomas antes de publicar.", ownerWelcomePublishSuccess: "La versión {version} se guardó en el servidor local; no es pública.", ownerWelcomeRollbackSuccess: "Nueva versión {version} creada a partir de la versión {source}.", ownerWelcomeHistoryTitle: "Historial de versiones", ownerWelcomeHistoryItem: "Versión {version} · {date}{source}", ownerWelcomeHistorySource: " · copia de la versión {version}", ownerWelcomeHashLabel: "SHA-256", ownerWelcomeVersionConflict: "Se guardó otro cambio. El historial está actualizado y se conserva el borrador. Revise las versiones antes de volver a intentarlo.", ownerWelcomeSaveFailed: "No se pudo guardar esta versión. El borrador se conserva en esta pestaña.", ownerWelcomeHistoryLoadFailed: "No se pudo cargar el historial de versiones.", ownerWelcomeVersionConflictRefreshFailed: "Existe otro cambio, pero no se pudo actualizar el historial. Se conserva el borrador.", ownerWelcomeFreshAuthRequired: "La verificación reciente ha caducado. Vuelva a iniciar sesión para publicar o restaurar una versión.", ownerWelcomeReauthAction: "Volver a iniciar sesión",
    heroLead: "Una casa de montaña para descubrir con claridad y una estancia que puede consultar sin complicaciones.", heroAction: "Acceder a mi estancia", datesAction: "Ver fechas de ejemplo",
    photoRequired: "Se requiere fotografía real", photoBrief: "Escena neutra de demostración — no representa ningún interior.",
    evidenceMark: "Esta nueva etapa", evidenceTitle: "Explorar con más claridad", evidenceBody: "Esta demostración añade un calendario y una vista previa de presupuesto. Las fotos, los datos, la disponibilidad y las tarifas reales aún están pendientes.",
    evidenceIdentity: "Identidad", evidenceIdentityValue: "Sin contraseña", evidenceLanguages: "Idiomas", evidenceData: "Datos", evidenceDataValue: "Sintéticos y locales",
    bookingDetailsAction: "Indicar los datos de la estancia", bookingStepMark: "Siguiente paso · ejemplo local", bookingTitle: "Datos de la estancia", bookingIntro: "Indique nombre, apellidos y correo electrónico, además del número de viajeros y su nacionalidad. El teléfono es opcional.", bookingDemoPrivacy: "Solo para la demo de Stripe: use una dirección ficticia @example.com. Se guarda localmente para vincular el pago verificado con el acceso a la estancia; el nombre, la nacionalidad y el teléfono permanecen en esta pestaña.", bookingPartyTitle: "Viajeros y nacionalidad", travellerCountLabel: "Número de viajeros", bookerNationalityLabel: "Nacionalidad de quien reserva", nationalityChoose: "Elija una nacionalidad", nationalityFrance: "Francia", nationalitySpain: "España", nationalityOther: "Otra nacionalidad…", nationalityOtherLabel: "Indique la nacionalidad", travellerNamesRule: "Si quien reserva no es francés, se solicita el nombre de cada viajero.", travellerNamesTitle: "Nombres de los viajeros", travellerNameLabel: "Nombre completo del viajero {number}", travellerCountNeed: "Indique el número total de viajeros.", travellerCountOne: "1 viajero en total", travellerCountOther: "{count} viajeros en total", capacityPending: "La capacidad exacta del alojamiento debe confirmarse antes de aceptar reservas reales.", termsTitle: "Condiciones que consultar", cancellationTitle: "Cancelación y reembolsos", cancellationPending: "La política aprobada se mostrará aquí antes del pago.", houseRulesTitle: "Normas de la casa", houseRulesPending: "Las normas aprobadas estarán disponibles aquí antes del pago.", paymentUnavailable: "El pago no está disponible en esta demostración", demoCheckoutAction: "Continuar a la simulación local", demoCheckoutMark: "Solo flujo local", demoCheckoutTitle: "Simulación de pago", demoCheckoutIntro: "Esta maqueta no crea una sesión de Stripe ni realiza ningún cobro.", demoOnlyLabel: "Simulación local · sin pago", demoCheckoutStateTitle: "Estado de la simulación", demoCheckoutOpen: "La simulación está lista. No se han enviado datos de contacto.", demoCheckoutReturnedPending: "Se ha recibido el retorno del navegador. El servidor sigue indicando pendiente; no se confirma ninguna reserva.", demoCheckoutSuccess: "El servidor registró un evento de éxito simulado. No existe ningún pago ni reserva real.", demoCheckoutFailure: "El servidor registró un fallo simulado. No se creó ninguna reserva.", demoCheckoutExpired: "El hold de demostración ha caducado. No se creó ninguna reserva.", demoCheckoutNoBooking: "No se crea ninguna reserva real, ni siquiera tras un éxito simulado.", demoReturnAction: "Volver sin evento de pago", demoSuccessAction: "Simular un evento correcto", demoFailureAction: "Simular un evento fallido", demoCheckStatus: "Consultar el estado en el servidor", demoBackToDetails: "Volver a los datos", demoHoldExpires: "El hold de demostración caduca a las", demoDatesUnavailable: "Estas fechas ya no están abiertas en el calendario de ejemplo. Elija otras fechas.", demoUnavailable: "La simulación local no está disponible. Inténtelo de nuevo.", backToDates: "Volver al calendario", bookingSummaryTitle: "Su selección",
    bookerDetailsTitle: "Información de quien reserva", bookerFirstNameLabel: "Nombre", bookerLastNameLabel: "Apellidos", bookerEmailLabel: "Correo electrónico", bookerPhoneLabel: "Teléfono · opcional", travellersSectionTitle: "Viajeros",
    accountMark: "Espacio del huésped", signinTitle: "Consultar su estancia", signinLead: "Reciba un código de un solo uso. No hay ninguna contraseña que recordar.",
    policeFormsMark: "Formalidades de la estancia", policeFormsTitle: "Preparación de los viajeros", policeFormsComplete: "Todas las formalidades necesarias están validadas.", policeFormsPending: "{validated} de {required} formalidades están validadas. La información de acceso sigue protegida.", policeFormItem: "Viajero {index} · {status}", policeFormValidated: "Validado", policeFormSubmitted: "Pendiente de revisión", policeFormMissing: "Por completar", financialDocumentsMark: "Documentos financieros", financialDocumentsTitle: "Estado de los documentos", financialDocumentAvailable: "Disponible", financialDocumentNotConfigured: "Pendiente de configuración", financialDocumentDisabled: "Desactivado hasta la validación fiscal", stayRequestsMark: "Solicitudes de estancia", stayRequestsTitle: "¿Necesita un cambio?", stayRequestKindLabel: "Tipo de solicitud", stayRequestModification: "Modificación", stayRequestCancellation: "Cancelación", stayRequestMessageLabel: "Su solicitud", stayRequestSubmit: "Enviar solicitud", stayRequestSent: "Solicitud enviada.", stayRequestStatus: "{kind} · {status}", stayRequestEmpty: "No hay solicitudes para esta estancia.",
    trustNote: "El código no confirma ni el pago ni la reserva. Solo abre los datos autorizados de esta cuenta sintética.",
    emailTitle: "Recibir un código", emailHelp: "Para esta demostración local, utilice la dirección sintética ya introducida.", emailLabel: "Correo electrónico", emailAction: "Enviar el código", emailSending: "Enviando…",
    backEmail: "Cambiar la dirección", otpTitle: "Introducir el código", otpHelp: "Introduzca los seis dígitos recibidos. El mensaje sigue siendo genérico intencionadamente.", otpLabel: "Código de seis dígitos", otpAction: "Abrir mi estancia", otpChecking: "Verificando…", resend: "Enviar otro código",
    localDemoTitle: "Herramienta solo local", localDemoBody: "Revela el código sintético del buzón de pruebas. Esta función no existe en producción.", revealCode: "Revelar el código sintético",
    accountTitle: "Sus estancias", accountHistoryTitle: "Reservas asociadas a su cuenta", accountHistoryLoading: "Cargando sus estancias…", accountHistoryEmpty: "No hay ninguna reserva asociada a esta cuenta.", accountHistoryItem: "Estancia del {arrival} al {departure} · {total}", logout: "Cerrar sesión", accountLoading: "Cargando su reserva…", syntheticFixture: "Reserva sintética local", reservationStatus: "Acceso autorizado", stayHeading: "Detalles de la estancia seleccionada",
    arrival: "Llegada", departure: "Salida", specimenTotal: "Total de muestra", boundaryTitle: "Límite de esta parte", boundaryBody: "Este walking skeleton no incluye facturas, instrucciones de acceso, disponibilidad ni acciones de pago.", stayResourcesTitle: "Preparar la estancia", welcomeGuideMark: "Guía de estancia", welcomeGuideTitle: "Los datos útiles, en un solo lugar", welcomeGuideBody: "Revise la confirmación y tenga a mano el portal. Aquí se añadirán los datos verificados del alojamiento.", arrivalDetailsMark: "Acceso protegido", arrivalDetailsTitle: "Información de llegada", arrivalDetailsStatus: "Protegida hasta la ventana de publicación", arrivalDetailsBody: "La dirección exacta y las instrucciones de acceso aparecerán aquí cuando se cumplan las condiciones de la estancia, normalmente 48 horas antes de la llegada. Esta demostración no incluye ningún código real.", welcomeDemoLabel: "Estados de demostración · sin contenido real", welcomeStateLabel: "Estado de la guía de demostración", welcomeStateLocked: "Protegido", welcomeStateReleased: "Disponible", welcomeStateOffline: "Copia sin conexión", welcomeReleasedStatus: "Estado disponible · simulación local", welcomeOfflineStatus: "Copia sin conexión · espécimen local", welcomeLockedNote: "La información de llegada no está en la página hasta que se alcance la ventana de publicación.", welcomeReleasedNote: "Solo es un estado de demostración. No se carga información real ni se muestra ningún secreto.", welcomeOfflineNote: "No se crea ni se guarda ningún archivo. Las copias reales sin conexión pueden quedar obsoletas.", documentMark: "Documentos", documentTitle: "Confirmación de estancia · espécimen", documentBody: "Espécimen sintético, no emitido. No es factura ni recibo, ni demuestra reserva o pago.", documentDetails: "Mostrar el contenido del espécimen", documentReference: "Referencia", documentDates: "Fechas de estancia", documentAmount: "Total ilustrativo", documentNotice: "Datos ficticios · espécimen no emitido · no demuestra reserva ni pago.", documentSpecimenAction: "Crear espécimen de estancia", documentSpecimenWorking: "Creando espécimen…", documentSpecimenSuccess: "Espécimen {sequence} listo. SHA-256: {sha256}.", documentSpecimenError: "No se pudo crear o recuperar el espécimen. Inténtelo de nuevo.", documentSpecimenAccessError: "Espécimen no disponible o acceso no autorizado.", documentSpecimenInvalidLocale: "El idioma del documento no es compatible.", documentSpecimenIdLabel: "Identificador del documento", documentSpecimenSequenceLabel: "Secuencia", documentSpecimenLocaleLabel: "Idioma del documento", documentSpecimenHashLabel: "Huella SHA-256", documentSpecimenCreatedLabel: "Creado", documentSpecimenDownload: "Descargar archivo HTML", documentSpecimenOpenPrint: "Abrir para leer o imprimir", documentSpecimenOpenHint: "El documento se abrirá en una pestaña aislada. Si lo necesita, use la opción de impresión del navegador.",
    availabilityTitle: "Elegir las fechas", availabilityIntro: "Consulte un calendario de ejemplo y después la estructura de un presupuesto. Nada representa el inventario ni las tarifas reales.", datesLabel: "Llegada", departureLabel: "Salida", guestsLabel: "Viajeros", availabilityAction: "Consultar fechas de ejemplo", availabilityFixture: "Calendario sintético · no reservable", available: "Ejemplo abierto", unavailable: "Ejemplo cerrado", calendarPrevious: "Mes anterior", calendarNext: "Mes siguiente", calendarChooseArrival: "Seleccione la fecha de llegada y después la de salida.", calendarChooseDeparture: "Ahora elija la fecha de salida.", calendarSelected: "Fechas seleccionadas", calendarGridLabel: "Calendario de disponibilidad de ejemplo", selectedDatesUnavailable: "La selección incluye noches marcadas como cerradas en el calendario de ejemplo.", quoteTitle: "Vista previa del presupuesto", quoteStay: "Estancia seleccionada", quoteChooseDates: "Elija las fechas de llegada y salida para ver el precio de ejemplo.", quoteUpdating: "Actualizando el precio de ejemplo…", quoteUnavailable: "La estancia incluye noches marcadas como cerradas en el calendario de ejemplo. Pruebe otras fechas.", quoteStayDetails: "{nights} noches · del {arrival} al {departure}", quoteAccommodation: "Alojamiento · solo ejemplo", quoteFees: "Gastos obligatorios · solo ejemplo", quoteTotal: "Total ilustrativo", quoteWarning: "Importes de maqueta únicamente. No son tarifas, una oferta ni un presupuesto pagable.", bookingDisabled: "La reserva seguirá cerrada hasta configurar disponibilidad, tarifas y condiciones reales.", invalidDateRange: "Elija una salida posterior a la llegada.", invalidGuests: "Indique al menos un viajero.", noNights: "No hay noches para mostrar en este periodo.",
    errorMark: "Acceso a la estancia", errorTitle: "No se puede abrir esta página", genericError: "Revise el código o vuelva a empezar. No se ha revelado información de la cuenta.", retry: "Volver a empezar", footer: "Walking skeleton no productivo",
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

export function formatReservation(reservation, locale) {
  const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[locale] || "fr-FR";
  const date = (value) => new Intl.DateTimeFormat(localeName, { dateStyle: "long", timeZone: "Europe/Paris" }).format(new Date(`${value}T12:00:00+01:00`));
  const total = new Intl.NumberFormat(localeName, { style: "currency", currency: reservation.billing.currency }).format(reservation.billing.totalMinor / 100);
  return { id: reservation.id, checkIn: date(reservation.itinerary.checkIn), checkOut: date(reservation.itinerary.checkOut), total };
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
  const ownerHost = ["owner.chez-nours.localhost", "owner-staging.chez-nours.com"].includes(windowRef.location.hostname.toLowerCase());
  let state = initialState();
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
  let documentSpecimenStatus = null;
  let documentSpecimenRequestToken = 0;
  let customerWelcome = null;
  let customerWelcomeError = false;
  let customerWelcomeRequestId = 0;

  function t(key) { return translate(state.locale, key); }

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
    const travellerCountInput = $("[data-traveller-count-input]");
    const configuredMaxGuests = Number(windowRef.__CN_LOCAL_DEMO__?.maxGuests ?? documentRef.documentElement.dataset.maxGuests);
    if (Number.isSafeInteger(configuredMaxGuests) && configuredMaxGuests > 0) travellerCountInput.max = String(configuredMaxGuests);
    const maxGuests = Number(travellerCountInput.max) || 99;
    $(`[data-traveller-capacity]`).textContent = CAPACITY_COPY[state.locale].limit.replace("{count}", String(maxGuests));
    $(`[data-property-capacity]`).textContent = CAPACITY_COPY[state.locale].property.replace("{count}", String(maxGuests));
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
        fr: { photoRequired: "Un appartement chaleureux au cœur de Cauterets", photoBrief: "Un séjour de montagne pensé pour arriver sereinement.", evidenceTitle: "Votre séjour, simplement", evidenceBody: "Consultez les disponibilités réelles, réservez en ligne et retrouvez toutes les informations utiles dans votre espace voyageur.", availabilityTitle: "Choisir vos dates", availabilityIntro: "Les disponibilités et les tarifs sont synchronisés avec Beds24.", quoteTitle: "Votre estimation", quoteStay: "Séjour sélectionné", quoteChooseDates: "Choisissez une arrivée et un départ pour voir le tarif.", quoteAccommodation: "Hébergement", quoteFees: "Frais", quoteTotal: "Total", quoteWarning: "Le tarif affiché est celui fourni par Beds24 et sera confirmé avant le paiement.", bookingDisabled: "La réservation n’est pas disponible pour ces dates.", specimenTotal: "Total du séjour" },
        en: { photoRequired: "A warm apartment in the heart of Cauterets", photoBrief: "A mountain stay designed for a calm arrival.", evidenceTitle: "Your stay, made simple", evidenceBody: "Check live availability, book online and find every useful detail in your guest space.", availabilityTitle: "Choose your dates", availabilityIntro: "Availability and rates are synchronised with Beds24.", quoteTitle: "Your estimate", quoteStay: "Selected stay", quoteChooseDates: "Choose an arrival and departure date to see the rate.", quoteAccommodation: "Accommodation", quoteFees: "Fees", quoteTotal: "Total", quoteWarning: "The displayed rate is supplied by Beds24 and will be confirmed before payment.", bookingDisabled: "Booking is not available for these dates.", specimenTotal: "Stay total" },
        es: { photoRequired: "Un apartamento acogedor en el corazón de Cauterets", photoBrief: "Una estancia de montaña pensada para llegar con tranquilidad.", evidenceTitle: "Su estancia, sin complicaciones", evidenceBody: "Consulte la disponibilidad real, reserve en línea y encuentre toda la información útil en su espacio de viajero.", availabilityTitle: "Elija sus fechas", availabilityIntro: "La disponibilidad y las tarifas están sincronizadas con Beds24.", quoteTitle: "Su estimación", quoteStay: "Estancia seleccionada", quoteChooseDates: "Elija la llegada y la salida para ver la tarifa.", quoteAccommodation: "Alojamiento", quoteFees: "Gastos", quoteTotal: "Total", quoteWarning: "La tarifa mostrada procede de Beds24 y se confirmará antes del pago.", bookingDisabled: "La reserva no está disponible para estas fechas.", specimenTotal: "Total de la estancia" },
      }[state.locale];
      for (const [key, value] of Object.entries(liveLabels)) $$(`[data-i18n="${key}"]`).forEach((element) => { element.textContent = value; });
      $$('[data-i18n="footer"]').forEach((element) => { element.textContent = "Chez Nours · Cauterets"; });
    }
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
    if (state.screen === "account" && accountReservations.length) renderAccountHistory();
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
    if (state.demoHold) renderDemoCheckout();
    $("[data-demo-checkout-submit]").disabled = !windowRef.__CN_LOCAL_DEMO__?.syntheticOnly;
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

  function renderReservation(reservation) {
    const formatted = formatReservation(reservation, state.locale);
    $("[data-reservation-id]").textContent = formatted.id;
    $("[data-check-in]").textContent = formatted.checkIn;
    $("[data-check-out]").textContent = formatted.checkOut;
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
    if (!list) return;
    list.replaceChildren();
    const requests = stayRequests?.requests || [];
    if (!requests.length) {
      const empty = documentRef.createElement("li");
      empty.textContent = t("stayRequestEmpty");
      list.append(empty);
      return;
    }
    for (const request of requests) {
      const item = documentRef.createElement("li");
      const kind = request.kind === "CANCELLATION" ? t("stayRequestCancellation") : t("stayRequestModification");
      item.textContent = t("stayRequestStatus").replace("{kind}", kind).replace("{status}", request.status);
      list.append(item);
    }
  }

  async function loadStayResources() {
    financialDocuments = null;
    stayRequests = null;
    renderFinancialDocuments();
    renderStayRequests();
    if (!state.reservation?.id) return;
    const reservationId = state.reservation.id;
    const [documents, requests] = await Promise.all([
      apiJson(API_ROUTES.financialDocuments(reservationId)).catch(() => null),
      apiJson(API_ROUTES.stayRequests(reservationId)).catch(() => null),
    ]);
    if (state.reservation?.id !== reservationId) return;
    financialDocuments = documents;
    stayRequests = requests;
    renderFinancialDocuments();
    renderStayRequests();
  }

  async function submitStayRequest(event) {
    event.preventDefault();
    if (!state.reservation?.id) return;
    const form = event.currentTarget;
    const submit = form.querySelector("[data-stay-request-submit]");
    const notice = form.querySelector("[data-stay-request-notice]");
    const kind = form.querySelector("[data-stay-request-kind]").value;
    const message = form.querySelector("[data-stay-request-message]").value.trim();
    if (!message) return;
    submit.disabled = true;
    try {
      await apiJson(API_ROUTES.stayRequests(state.reservation.id), {
        method: "POST",
        headers: { "X-CSRF-Token": state.csrfToken },
        body: JSON.stringify({ kind, message }),
      });
      form.querySelector("[data-stay-request-message]").value = "";
      notice.textContent = t("stayRequestSent");
      const result = await apiJson(API_ROUTES.stayRequests(state.reservation.id));
      stayRequests = result;
      renderStayRequests();
    } catch {
      notice.textContent = t("genericNetworkError");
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

  function selectAccountReservation(reservation) {
    if (state.reservation?.id !== reservation.id) {
      clearDocumentSpecimen();
      customerWelcome = null;
      policeForms = null;
      financialDocuments = null;
      stayRequests = null;
    }
    state = transition(state, { type: "ACCOUNT_LOADED", reservation });
    renderReservation(reservation);
    renderAccountHistory();
    void loadCustomerWelcome();
    void loadPoliceForms();
    void loadStayResources();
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
    if (!reservationId || ownerHost) return;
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
      const projection = await apiJson(`${API_ROUTES.availability}?from=${from}&to=${next}&view=month`);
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

  function renderQuotePlaceholder(key) {
    const empty = $("[data-quote-empty]");
    if (!empty) return;
    empty.textContent = t(key);
    empty.hidden = false;
    $("[data-quote-details]").hidden = true;
    const bookingEntry = $("[data-booking-entry]");
    bookingEntry.disabled = true;
    bookingEntry.setAttribute("aria-disabled", "true");
    state.quote = null;
  }

  function renderQuote(quote) {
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
    $("[data-quote-fees]").textContent = formatMoney(fees.amountMinor, fees.currency);
    $("[data-quote-total]").textContent = formatMoney(quote.totalMinor, "EUR");
    $("[data-quote-empty]").hidden = true;
    $("[data-quote-details]").hidden = false;
    const bookingEntry = $("[data-booking-entry]");
    bookingEntry.disabled = false;
    bookingEntry.setAttribute("aria-disabled", "false");
  }

  function renderBookingSummary() {
    if (!state.quote) return;
    const localeName = { fr: "fr-FR", en: "en-GB", es: "es-ES" }[state.locale];
    const formatDate = (value) => new Intl.DateTimeFormat(localeName, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
    $("[data-booking-summary-period]").textContent = t("quoteStayDetails")
      .replace("{arrival}", formatDate(state.quote.stay.checkIn))
      .replace("{departure}", formatDate(state.quote.stay.checkOut))
      .replace("{nights}", String(state.quote.stay.nights));
    $("[data-booking-summary-total]").textContent = formatMoney(state.quote.totalMinor, "EUR");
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

  async function startDemoCheckout(event) {
    event.preventDefault();
    if (ownerHost) { showScreen("signin"); return; }
    if (state.quote?.environment === "BEDS24_READ_ONLY" && (state.quote.bookable === false || state.quote.validForPayment === false)) {
      setStatus(t("bookingDisabled"), "error");
      return;
    }
    const demoKey = windowRef.__CN_LOCAL_DEMO__?.mailKey;
    const form = event.currentTarget;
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
    if (!state.quote) return;
    showScreen("booking");
    renderBookingSummary();
    syncTravellerNames();
  }

  async function checkDates() {
    const from = $("[data-booking-dates] [name=from]").value;
    const to = $("[data-booking-dates] [name=to]").value;
    $("[data-unavailable-stay]").hidden = true;
    if (!from || !to || from >= to) return;
    const panel = $("[data-quote-panel]");
    renderQuotePlaceholder("quoteUpdating");
    panel.setAttribute("aria-busy", "true");
    try {
      state.availability = await apiJson(`${API_ROUTES.availability}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
      state.bookingInput = { checkIn: from, checkOut: to };
      const hasClosedNight = state.availability.nights.some((night) => night.status !== "AVAILABLE");
      $("[data-unavailable-stay]").hidden = !hasClosedNight;
      renderCalendar();
      if (hasClosedNight) renderQuotePlaceholder("quoteUnavailable");
      else await previewQuote();
    } catch {
      setStatus(t("genericNetworkError"), "error");
    } finally {
      panel.removeAttribute("aria-busy");
    }
  }

  async function previewQuote() {
    if (!state.bookingInput) return;
    try {
      const travellerCount = Number($("[data-traveller-count-input]")?.value);
      const guestCount = Number.isInteger(travellerCount) && travellerCount > 0 ? travellerCount : 1;
      state.quote = await apiJson(API_ROUTES.quote, { method: "POST", headers: localDemoHeaders(), body: JSON.stringify({ ...state.bookingInput, guestCount }) });
      renderQuote(state.quote);
    } catch {
      setStatus(t("genericNetworkError"), "error");
    }
  }

  async function loadAccount() {
    if (ownerHost) { showScreen("signin"); return; }
    welcomePreviewState = "locked";
    renderWelcomePreview();
    showScreen("account");
    $("[data-account-loading]").hidden = false;
    $("[data-reservation]").hidden = true;
    $("[data-account-history]").hidden = true;
    try {
      const result = await apiJson(API_ROUTES.reservationHistory);
      accountReservations = result.reservations;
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
      await apiJson(API_ROUTES.startOtp, { method: "POST", body: JSON.stringify({ email }) });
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
        body: JSON.stringify({ email: state.email, code, deviceLabel: "M1 walking skeleton browser" }),
      });
      state = transition(state, { type: "AUTHENTICATED", csrfToken: result.csrfToken, workspace: result.workspace });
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
      clearDocumentSpecimen();
      accountReservations = [];
      customerWelcome = null;
      state = transition(state, { type: "LOGOUT" });
      setAuthStage("email");
      showScreen("home");
      setStatus(t("signedOut"));
    } catch (requestError) {
      if (requestError.status === 401) {
        clearDocumentSpecimen();
        accountReservations = [];
        customerWelcome = null;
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
  $("[data-owner-welcome-reauth]").addEventListener("click", beginWelcomeReauthentication);
  $("[data-booking-form]").addEventListener("submit", startDemoCheckout);
  otpInput.addEventListener("input", () => { otpInput.value = normalizeOtp(otpInput.value); });
  ownerMfaInput.addEventListener("input", () => { ownerMfaInput.value = normalizeOtp(ownerMfaInput.value); });
  $$('[data-locale]').forEach((button) => button.addEventListener("click", () => {
    if (ownerHost) return;
    state = transition(state, { type: "SET_LOCALE", locale: button.dataset.locale });
    applyCopy();
    if (state.screen === "account") void loadCustomerWelcome({ demoRelease: welcomePreviewState === 'released' });
  }));
  $$('[data-welcome-state]').forEach((button) => button.addEventListener("click", () => {
    if (!windowRef.__CN_LOCAL_DEMO__?.syntheticOnly) return;
    welcomePreviewState = button.dataset.welcomeState;
    renderWelcomePreview();
    if (welcomePreviewState === 'released') void loadCustomerWelcome({ demoRelease: true });
    else if (welcomePreviewState === 'locked') void loadCustomerWelcome();
    else renderCustomerWelcome();
  }));
  $("[data-stay-request-form]")?.addEventListener("submit", submitStayRequest);
  $("[data-demo-back-booking]").addEventListener("click", () => showScreen("booking"));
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

  applyCopy();
  const initialRoute = windowRef.location.hash.slice(1);
  if (ownerHost) {
    showScreen("signin", { focus: false, updateHash: false });
    setAuthStage("owner-password");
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
