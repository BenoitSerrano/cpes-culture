import type {
    actionJournalType,
    emailType,
    etatEvenementType,
    remiseEmailType,
    statutPresenceType,
    typeEmailType,
} from '../types';

const STATUTS: { value: statutPresenceType; label: string }[] = [
    { value: 'present', label: 'Présent' },
    { value: 'absent_avec_justificatif', label: 'Absence avec justificatif' },
    { value: 'absent_sans_justificatif', label: 'Absence sans justificatif' },
];

function labelStatut(statut: statutPresenceType | null) {
    return STATUTS.find((s) => s.value === statut)?.label ?? 'Pas encore pointé';
}

const ETATS: Record<etatEvenementType, string> = {
    brouillon: 'Non ouvert',
    ouvert: 'À venir',
    passe: 'Passé',
};

function telechargerCsv(filename: string, csv: string) {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = filename;
    lien.click();
    URL.revokeObjectURL(url);
}

const TYPES_EMAIL: Record<typeEmailType, string> = {
    rappel_sortie: 'Rappel de sortie',
    confirmation_inscription: "Confirmation d'inscription",
    liste_attente: "Liste d'attente (ancien)",
    promotion: "Inscription depuis la liste d'attente (ancien)",
    place_disponible: 'Place disponible',
    inscription_office: "Inscription d'office (parcours)",
    changement_creneau: 'Changement de créneau',
    relance_choix_creneau: 'Relance choix de créneau',
    ouverture_parcours: 'Ouverture (parcours)',
    ouverture_autres_parcours: 'Ouverture aux autres parcours',
    ouverture_bonus: 'Ouverture (sortie bonus)',
};

// Au-delà, un e-mail resté « en cours » a vu l'API s'interrompre : son sort est inconnu.
const DELAI_STATUT_INCONNU_MS = 10 * 60 * 1000;

type couleurStatutType = 'success' | 'warning' | 'error' | 'default';

// Statut de remise relevé auprès de Brevo, quand il est connu (sinon « Envoyé »).
const REMISES: Record<remiseEmailType, { label: string; color: couleurStatutType }> = {
    delivre: { label: 'Délivré', color: 'success' },
    differe: { label: 'Différé', color: 'warning' },
    rebond_temporaire: { label: 'Rebond temporaire', color: 'warning' },
    spam: { label: 'Signalé comme spam', color: 'error' },
    rejete: { label: 'Rejeté', color: 'error' },
};

// Filtre « Problème de remise » de la page E-mails.
const REMISES_PROBLEME: remiseEmailType[] = ['rejete', 'spam', 'rebond_temporaire'];

function statutEmail(
    email: Pick<emailType, 'statut' | 'createdAt' | 'remise'>,
    now = new Date(),
): { label: string; color: couleurStatutType } {
    if (email.statut === 'envoye' && email.remise) return REMISES[email.remise];
    if (email.statut === 'envoye') return { label: 'Envoyé', color: 'success' };
    if (email.statut === 'echec') return { label: 'Échec', color: 'error' };
    const ancien = now.getTime() - new Date(email.createdAt).getTime() > DELAI_STATUT_INCONNU_MS;
    return { label: ancien ? 'Statut inconnu' : 'En cours', color: 'default' };
}

const ACTIONS_JOURNAL: Record<actionJournalType, string> = {
    evenement_creation: 'Événement créé',
    evenement_modification: 'Événement modifié',
    evenement_suppression: 'Événement supprimé',
    evenement_ouverture: 'Événement ouvert',
    evenement_ouverture_autres_parcours: 'Ouvert aux autres parcours',
    creneau_creation: 'Créneau ajouté',
    creneau_modification: 'Créneau modifié',
    creneau_suppression: 'Créneau supprimé',
    inscription_etudiant: 'Inscription (étudiant)',
    inscription_prof: 'Inscription (prof)',
    inscription_office: "Inscription d'office",
    changement_creneau: 'Changement de créneau',
    relance_choix_creneau: 'Relance choix de créneau',
    billet_ajout: 'Billet ajouté',
    billet_suppression: 'Billet supprimé',
    desinscription_prof: 'Désinscription (prof)',
    bonus_annules: 'Bonus annulés (blocage)',
    pointage: 'Pointage',
    alerte_activation: 'Alerte activée',
    alerte_retrait: 'Alerte retirée',
    alerte_desabonnement: 'Alerte retirée (lien e-mail)',
    alerte_retrait_prof: 'Alerte retirée (prof)',
    etudiant_creation: 'Étudiant créé',
    etudiant_import: 'Import CSV',
    etudiant_modification: 'Étudiant modifié',
    etudiant_suppression: 'Étudiant supprimé',
    parcours_creation: 'Parcours créé',
    parcours_modification: 'Parcours modifié',
    parcours_suppression: 'Parcours supprimé',
};

// « (22 inscriptions, 1 absence) » : précise des places prises quand des absences annoncées
// (ABJ, ABI) en libèrent.
function detailPlacesPrises(nbInscriptions: number, nbAbsences: number) {
    const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
    return `(${pluriel(nbInscriptions, 'inscription')}, ${pluriel(nbAbsences, 'absence')})`;
}

export {
    STATUTS,
    labelStatut,
    ETATS,
    telechargerCsv,
    TYPES_EMAIL,
    statutEmail,
    REMISES_PROBLEME,
    ACTIONS_JOURNAL,
    detailPlacesPrises,
};
