type statutPresenceType =
  | "present"
  | "absent_sans_justificatif"
  | "absent_avec_justificatif";
type raisonRefusType =
  | "cotisation"
  | "non_ouvert"
  | "reserve_parcours"
  | "bonus_bloque"
  | "complet"
  | "deja_inscrit"
  | "closes";

type etudiantType = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  parcoursId: string;
  boursier: boolean;
  // Jour du paiement (AAAA-MM-JJ), null = non payée.
  cotisationPayeeLe: string | null;
  createdAt: string;
};

type etudiantDtoType = Omit<etudiantType, "id" | "createdAt">;
// Parcours et statut boursier sont figés à la création ; une date de paiement ne s'efface pas.
type etudiantUpdateDtoType = Partial<
  Pick<etudiantType, "nom" | "prenom" | "email">
> & {
  cotisationPayeeLe?: string;
};

// Faute qui bloque les bonus : absence injustifiée (abi) ou non-inscription (ni).
type fauteType = {
  type: "abi" | "ni";
  date: string;
  evenementId: string;
  evenementNom: string;
  sortieId: string | null;
  compenseePar: {
    sortieId: string;
    evenementNom: string;
    debut: string;
  } | null;
};
type situationType = {
  bloque: boolean;
  nbRestantes: number;
  fautes: fauteType[];
};

// Bonus qu'une action du prof ferait perdre.
type perteType = {
  etudiantId: string;
  etudiantNom: string;
  sortieId: string;
  evenementNom: string;
  debut: string;
  type: "inscription" | "attente";
};

// Bonus déjà perdu à cause du blocage.
type annulationType = {
  sortieId: string;
  debut: string;
  evenementNom: string;
  institution: string | null;
  type: "inscription" | "attente";
  annuleeLe: string;
};

type meType =
  | { role: "admin"; email: string }
  | {
      role: "etudiant";
      email: string;
      etudiant: etudiantType & {
        parcoursNom: string;
        parcoursCouleur: string | null;
        // Seulement les fautes non compensées.
        bonus: situationType;
      };
    };

type sortieEtudiantType = {
  id: string;
  debut: string;
  places: number;
  placesRestantes: number;
  inscrit: boolean;
  // Statut de son inscription (absence déjà notée…).
  statut: statutPresenceType | null;
  raison: raisonRefusType | null;
  raisonMessage: string | null;
  // Autre créneau d'un événement où l'étudiant est inscrit : changement possible ou non.
  changement: { possible: boolean; raisonMessage: string | null } | null;
  // Alerte de place disponible : null si la date n'est pas complète et sans alerte active.
  alerte: {
    active: boolean;
    peutActiver: boolean;
    raisonMessage: string | null;
  } | null;
};

type typeEvenementType = {
  id: string;
  nom: string;
  bonus: boolean;
  horsParcours: boolean;
  parcoursNom: string | null;
  parcoursCouleur: string | null;
};

// Carte d'un événement à venir ; `sorties` : seulement les dates à afficher.
type evenementEtudiantType = typeEvenementType & {
  institution: string | null;
  description: string | null;
  lieu: string | null;
  lieuRendezVous: string | null;
  engagement: "inscrit" | "annule" | null;
  obligatoire: boolean;
  limiteInscription: string | null;
  sorties: (sortieEtudiantType & {
    annulation: "inscription" | "attente" | null;
    // Billet d'entrée à télécharger (inscrit, non absent).
    billetUrl: string | null;
  })[];
};

type sortiePasseeType = typeEvenementType & {
  debut: string;
  inscrit: boolean;
  statut: statutPresenceType | null;
  // Présente si c'est une faute (absence injustifiée ou non-inscription).
  faute: Pick<fauteType, "compenseePar"> | null;
};

type pageSortiesType = {
  mesSorties: evenementEtudiantType[];
  autresSorties: evenementEtudiantType[];
  passees: sortiePasseeType[];
};

type inscriptionEtudiantType = {
  sortieId: string;
  debut: string;
  lieu: string | null;
  lieuRendezVous: string | null;
  evenementNom: string;
  institution: string | null;
  bonus: boolean;
  statut: statutPresenceType | null;
};

type parcoursType = {
  id: string;
  nom: string;
  couleur: string;
  nbEtudiants: number;
  nbEvenements: number;
};

type compteursType = {
  nbInscriptions: number;
  nbPresent: number;
  nbAbsentSansJustificatif: number;
  nbAbsentAvecJustificatif: number;
  nbNonInscrit: number;
};

type etudiantAdminType = etudiantType &
  compteursType & {
    parcoursNom: string;
    parcoursCouleur: string | null;
    bonusBloque: boolean;
  };

// E-mails envoyés aux étudiants (hors code de connexion), consultables par le prof.
type typeEmailType =
  | "rappel_sortie"
  | "confirmation_inscription"
  | "liste_attente"
  | "promotion"
  | "place_disponible"
  | "inscription_office"
  | "changement_creneau"
  | "relance_choix_creneau"
  | "ouverture_parcours"
  | "ouverture_autres_parcours"
  | "ouverture_bonus";
type statutEmailType = "en_cours" | "envoye" | "echec";
// Remise constatée par Brevo (relevé chaque matin, 7 jours au plus) ; null : pas de retour.
type remiseEmailType =
  | "delivre"
  | "differe"
  | "rebond_temporaire"
  | "spam"
  | "rejete";

type emailType = {
  id: string;
  etudiantId: string;
  sortieId: string | null;
  type: typeEmailType;
  destinataire: string;
  objet: string;
  statut: statutEmailType;
  erreur: string | null;
  createdAt: string;
  remise: remiseEmailType | null;
  // Première ouverture, indicative (certaines messageries ouvrent tout automatiquement).
  ouvertLe: string | null;
  remiseVerifieeLe: string | null;
};

type emailAdminType = emailType & {
  etudiantNom: string;
  etudiantPrenom: string;
};

type emailCompletType = emailAdminType & { texte: string; html: string };

// Journal des actions (page Debug).
type actionJournalType =
  | "evenement_creation"
  | "evenement_modification"
  | "evenement_suppression"
  | "evenement_ouverture"
  | "evenement_ouverture_autres_parcours"
  | "creneau_creation"
  | "creneau_modification"
  | "creneau_suppression"
  | "inscription_etudiant"
  | "inscription_prof"
  | "inscription_office"
  | "changement_creneau"
  | "relance_choix_creneau"
  | "billet_ajout"
  | "billet_suppression"
  | "desinscription_prof"
  | "bonus_annules"
  | "pointage"
  | "alerte_activation"
  | "alerte_retrait"
  | "alerte_desabonnement"
  | "alerte_retrait_prof"
  | "etudiant_creation"
  | "etudiant_import"
  | "etudiant_modification"
  | "etudiant_suppression"
  | "parcours_creation"
  | "parcours_modification"
  | "parcours_suppression";

type journalType = {
  id: string;
  action: actionJournalType;
  acteurType: "admin" | "etudiant" | "systeme";
  acteurId: string | null;
  acteurEmail: string | null;
  acteurNom: string | null;
  evenementId: string | null;
  sortieId: string | null;
  etudiantId: string | null;
  // Noms recopiés au moment de l'action (lisibles après suppression) et détail propre à l'action.
  details: Record<string, unknown>;
  createdAt: string;
  evenementExiste: boolean;
  sortieExiste: boolean;
  etudiantExiste: boolean;
};

// Confirmation d'une ouverture : destinataires de l'e-mail et modèle générique (sans prénom ni
// ligne personnalisée). apercu null : plus de date à venir, aucun e-mail ne partira.
type apercuOuvertureType = {
  liste: string;
  destinataires: { id: string; prenom: string; nom: string }[];
  nbCotisationNonPayee: number;
  nbBonusBloque: number;
  apercu: { objet: string; html: string } | null;
  // Parcours à un seul créneau : étudiants à jour de cotisation inscrits d'office à l'ouverture.
  inscriptionOffice: {
    nbInscrits: number;
    apercu: { objet: string; html: string };
  } | null;
};

type ficheEtudiantType = etudiantAdminType & {
  situation: situationType;
  annulations: annulationType[];
  emails: emailType[];
  inscriptions: (inscriptionEtudiantType & { evenementId: string })[];
};

type evenementType = {
  id: string;
  nom: string;
  institution: string | null;
  description: string | null;
  lieu: string | null;
  lieuRendezVous: string | null;
  parcoursId: string | null;
  dateOuverture: string | null;
  ouvertAutresParcoursLe: string | null;
};

type etatEvenementType = "brouillon" | "ouvert" | "passe";

type evenementAdminType = evenementType & {
  slug: string;
  bonus: boolean;
  parcoursNom: string | null;
  parcoursCouleur: string | null;
  etat: etatEvenementType;
  nbSorties: number;
  premierDebut: string | null;
  dernierDebut: string | null;
};

type sortieType = {
  id: string;
  evenementId: string;
  debut: string;
  places: number;
};

type evenementDetailType = evenementType & {
  slug: string;
  bonus: boolean;
  parcoursNom: string | null;
  parcoursCouleur: string | null;
  etat: etatEvenementType;
  sorties: (sortieType & {
    nbInscrits: number;
    // Les absences annoncées (ABJ, ABI) n'occupent pas de place.
    placesPrises: number;
    nbAbsences: number;
    nbNonPointes: number;
    nbEnAttente: number;
  })[];
  progressionParcours: {
    nbConcernes: number;
    nbInscrits: number;
    manquants: { id: string; nom: string; prenom: string; email: string }[];
  } | null;
  // Relance « choix de créneau » (événement de parcours) ; null pour une sortie bonus.
  relance: relanceType | null;
  // Étudiants du parcours inscrits à aucun créneau, cotisation réglée ou non.
  nonInscrits: { id: string; prenom: string; nom: string; cotisationPayee: boolean }[];
};

type relanceType = {
  possible: boolean;
  raisonMessage: string | null;
  nbDestinataires: number;
  derniere: { date: string; nbEtudiants: number } | null;
};

type apercuRelanceType = {
  liste: string;
  possible: boolean;
  raisonMessage: string | null;
  destinataires: { id: string; prenom: string; nom: string }[];
  nbCotisationNonPayee: number;
  apercu: { objet: string; html: string };
};

// Étudiant proposé au prof ; raisonMessage = pourquoi il ne peut pas être choisi.
type candidatType = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  parcoursNom: string;
  raisonMessage: string | null;
};

type sortieDetailType = sortieType & {
  // Places prises : les absences annoncées (ABJ, ABI) n'en occupent pas.
  placesPrises: number;
  evenement: evenementType & {
    bonus: boolean;
    parcoursNom: string | null;
    parcoursCouleur: string | null;
  };
  pointable: boolean;
  inscrits: (etudiantType & {
    parcoursNom: string;
    parcoursCouleur: string | null;
    statut: statutPresenceType | null;
    // Billet d'entrée joint par le prof (lien public).
    billet: { nom: string; url: string } | null;
  })[];
  candidats: candidatType[];
  // Alertes de place disponible, par date d'activation.
  listeAttente: {
    id: string;
    nom: string;
    prenom: string;
    email: string;
    parcoursNom: string;
    parcoursCouleur: string | null;
    depuis: string;
    // Pourquoi l'étudiant ne serait pas prévenu si une place se libérait (null = prévenu).
    raisonMessage: string | null;
  }[];
};

type sortieAPointerType = {
  id: string;
  debut: string;
  lieu: string | null;
  evenementId: string;
  evenementNom: string;
  institution: string | null;
  nbNonPointes: number;
};

type ligneImportType = etudiantDtoType & { ligne: number; parcoursNom: string };

// pas_inscrit : encore temps ; ni : faute ; ni_exempte : pas une faute (detail = raison).
type statutRecapitulatifType =
  | "pas_inscrit"
  | "ni"
  | "ni_exempte"
  | "non_pointe"
  | "abj"
  | "abi"
  | "ok";
type celluleRecapitulatifType = {
  statut: statutRecapitulatifType;
  detail: string | null;
};

type recapitulatifParcoursType = {
  evenements: {
    id: string;
    nom: string;
    slug: string;
    premierDebut: string | null;
  }[];
  cellules: Record<string, Record<string, celluleRecapitulatifType>>;
};

type apercuImportType = {
  pertes: perteType[];
  aCreer: ligneImportType[];
  aMettreAJour: ligneImportType[];
  erreurs: { ligne: number; message: string }[];
};

export type {
  apercuOuvertureType,
  apercuRelanceType,
  relanceType,
  typeEmailType,
  statutEmailType,
  remiseEmailType,
  emailType,
  emailAdminType,
  emailCompletType,
  actionJournalType,
  journalType,
  statutPresenceType,
  raisonRefusType,
  etudiantType,
  etudiantDtoType,
  etudiantUpdateDtoType,
  fauteType,
  situationType,
  perteType,
  annulationType,
  celluleRecapitulatifType,
  meType,
  sortieEtudiantType,
  evenementEtudiantType,
  sortiePasseeType,
  pageSortiesType,
  inscriptionEtudiantType,
  parcoursType,
  etudiantAdminType,
  ficheEtudiantType,
  evenementType,
  etatEvenementType,
  evenementAdminType,
  sortieType,
  evenementDetailType,
  sortieDetailType,
  candidatType,
  sortieAPointerType,
  apercuImportType,
  statutRecapitulatifType,
  recapitulatifParcoursType,
};
