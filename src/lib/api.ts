import { ApiError } from "./errors";
import { tokenStorage } from "./storage";
import type {
  apercuImportType,
  apercuOuvertureType,
  apercuRelanceType,
  emailAdminType,
  journalType,
  emailCompletType,
  etudiantAdminType,
  etudiantDtoType,
  etudiantUpdateDtoType,
  etudiantType,
  evenementAdminType,
  evenementDetailType,
  evenementType,
  ficheEtudiantType,
  meType,
  pageSortiesType,
  parcoursType,
  recapitulatifParcoursType,
  sortieAPointerType,
  sortieDetailType,
  sortieType,
  statutPresenceType,
} from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "https://multi-usage-api.onrender.com/api";
const BASE_URL = `${API_BASE_URL}/cpes`;

type methodType = "GET" | "POST" | "PATCH" | "DELETE";

async function call<dataT>(
  uri: string,
  method: methodType = "GET",
  body?: object,
): Promise<dataT> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = tokenStorage.get();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  // FormData (envoi de fichier) : le navigateur pose lui-même le Content-Type multipart.
  const formulaire = body instanceof FormData;
  if (body && !formulaire) headers["Content-Type"] = "application/json";

  const response = await fetch(`${BASE_URL}/${uri}`, {
    method,
    headers,
    body: formulaire ? body : body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && token) {
    if (tokenStorage.estEnImpersonation()) {
      // Vue étudiant expirée (ou étudiant supprimé) : retour à la vue admin.
      tokenStorage.arreterImpersonation();
      window.location.assign("/admin/etudiants");
    } else {
      // Session expirée ou compte supprimé : retour à la connexion.
      tokenStorage.remove();
      window.location.assign("/connexion");
    }
  }
  if (!response.ok) {
    const message =
      (await response.text().catch(() => "")) || response.statusText;
    throw new ApiError(message, response.status);
  }
  return response.json();
}

type evenementDtoType = {
  nom: string;
  institution: string | null;
  description: string | null;
  lieu: string | null;
  lieuRendezVous: string | null;
  parcoursId: string | null;
};
type sortieDtoType = { debut: string; places: number };

// Conséquences d'une action du prof : étudiants prévenus qu'une place s'est libérée (alertes), et
// bonus retirés à des étudiants bloqués.
type effetsType = { nbAlertes: number; nbAnnulations: number };

// Le prof a accepté les pertes de bonus que son action entraîne (sinon l'API répond 409 avec la
// liste : cf. useActionConfirmee).
const q = (confirme: boolean) => (confirme ? "?confirme=1" : "");

const api = {
  // Désabonnement d'une alerte par le lien de l'e-mail (sans connexion).
  decrireAlerte: (jeton: string) =>
    call<{ evenementNom: string; debut: string; active: boolean }>(
      `alertes/desabonnement?jeton=${encodeURIComponent(jeton)}`,
    ),
  desabonnerAlerte: (jeton: string) =>
    call<{ ok: true }>("alertes/desabonnement", "POST", { jeton }),

  // Authentification
  demanderCode: (email: string) =>
    call<{ ok: true }>("auth/code", "POST", { email }),
  verifierCode: (email: string, code: string) =>
    call<{ token: string; role: "admin" | "etudiant" }>("auth/verify", "POST", {
      email,
      code,
    }),
  getMe: () => call<meType>("me"),

  // Espace étudiant
  getMesSorties: () => call<pageSortiesType>("moi/sorties"),
  sInscrire: (sortieId: string) =>
    call<{ ok: true }>(`moi/sorties/${sortieId}/inscription`, "POST"),
  // Passer sur ce créneau depuis un autre créneau du même événement.
  changerCreneau: (sortieId: string) =>
    call<{ ok: true }>(`moi/sorties/${sortieId}/changement`, "POST"),
  activerAlerte: (sortieId: string) =>
    call<{ ok: true }>(`moi/sorties/${sortieId}/liste-attente`, "POST"),
  desactiverAlerte: (sortieId: string) =>
    call<{ ok: true }>(`moi/sorties/${sortieId}/liste-attente/quitter`, "POST"),

  // Admin : parcours
  getParcours: () => call<parcoursType[]>("admin/parcours"),
  createParcours: (nom: string, couleur: string) =>
    call<parcoursType>("admin/parcours", "POST", { nom, couleur }),
  updateParcours: (id: string, dto: { nom?: string; couleur?: string }) =>
    call(`admin/parcours/${id}`, "PATCH", dto),
  deleteParcours: (id: string) => call(`admin/parcours/${id}`, "DELETE"),
  getRecapitulatifParcours: (id: string) =>
    call<recapitulatifParcoursType>(`admin/parcours/${id}/recapitulatif`),

  // Admin : étudiants
  getEtudiants: () => call<etudiantAdminType[]>("admin/etudiants"),
  getEtudiant: (id: string) => call<ficheEtudiantType>(`admin/etudiants/${id}`),
  createEtudiant: (dto: etudiantDtoType) =>
    call<etudiantType>("admin/etudiants", "POST", dto),
  updateEtudiant: (id: string, dto: etudiantUpdateDtoType, confirme = false) =>
    call<etudiantType>(`admin/etudiants/${id}${q(confirme)}`, "PATCH", dto),
  deleteEtudiant: (id: string) => call(`admin/etudiants/${id}`, "DELETE"),
  impersonifier: (id: string) =>
    call<{ token: string }>(`admin/etudiants/${id}/impersonation`, "POST"),
  apercuImport: (csv: string) =>
    call<apercuImportType>("admin/etudiants/import/apercu", "POST", { csv }),
  importer: (csv: string) =>
    call<{ nbCrees: number; nbMisAJour: number }>(
      "admin/etudiants/import",
      "POST",
      { csv },
    ),

  // Admin : e-mails envoyés aux étudiants
  getEmails: () => call<emailAdminType[]>("admin/emails"),
  getJournal: () => call<journalType[]>("admin/journal"),
  getEmail: (id: string) => call<emailCompletType>(`admin/emails/${id}`),

  // Admin : événements
  getEvenements: () => call<evenementAdminType[]>("admin/evenements"),
  getEvenement: (id: string) =>
    call<evenementDetailType>(`admin/evenements/${id}`),
  createEvenement: (dto: evenementDtoType) =>
    call<evenementType>("admin/evenements", "POST", dto),
  updateEvenement: (id: string, dto: Partial<evenementDtoType>) =>
    call<evenementType>(`admin/evenements/${id}`, "PATCH", dto),
  deleteEvenement: (id: string) => call(`admin/evenements/${id}`, "DELETE"),
  getApercuRelance: (id: string) =>
    call<apercuRelanceType>(`admin/evenements/${id}/apercu-relance`),
  // Billet d'entrée (PDF, 5 Mo max) : l'API attend aussi un champ « data » JSON.
  deposerBillet: (sortieId: string, etudiantId: string, fichier: File) => {
    const formulaire = new FormData();
    formulaire.append("file", fichier);
    formulaire.append("data", "{}");
    return call<{ ok: true; url: string }>(
      `admin/sorties/${sortieId}/inscriptions/${etudiantId}/billet`,
      "POST",
      formulaire,
    );
  },
  supprimerBillet: (sortieId: string, etudiantId: string) =>
    call<{ ok: true }>(
      `admin/sorties/${sortieId}/inscriptions/${etudiantId}/billet`,
      "DELETE",
    ),
  // Absence justifiée notée à l'avance : inscription directement en ABJ.
  noterAbsenceJustifiee: (sortieId: string, etudiantId: string) =>
    call<{ ok: true }>(
      `admin/sorties/${sortieId}/absences-justifiees/${etudiantId}`,
      "POST",
    ),
  // Relance « choix de créneau » : e-mails envoyés en arrière-plan.
  relancer: (id: string) =>
    call<{ nbEmails: number }>(`admin/evenements/${id}/relance`, "POST"),
  getApercuOuverture: (id: string, cible: "parcours" | "autres") =>
    call<apercuOuvertureType>(
      `admin/evenements/${id}/apercu-ouverture?cible=${cible}`,
    ),
  // nbEmails : e-mails envoyés en arrière-plan aux étudiants concernés.
  // nbInscritsOffice : parcours à un seul créneau, étudiants inscrits d'office.
  ouvrir: (id: string) =>
    call<evenementType & { nbEmails: number; nbInscritsOffice?: number }>(
      `admin/evenements/${id}/ouverture`,
      "POST",
    ),
  // forcer : ouvrir même si des étudiants du parcours ne sont pas encore inscrits.
  ouvrirAutresParcours: (id: string, forcer = false) =>
    call<evenementType & { nbEmails: number }>(
      `admin/evenements/${id}/ouverture-autres-parcours`,
      "POST",
      { forcer },
    ),

  // Admin : sorties
  createSortie: (evenementId: string, dto: sortieDtoType, confirme = false) =>
    call<sortieType & effetsType>(
      `admin/evenements/${evenementId}/sorties${q(confirme)}`,
      "POST",
      dto,
    ),
  getSortie: (id: string) => call<sortieDetailType>(`admin/sorties/${id}`),
  updateSortie: (id: string, dto: Partial<sortieDtoType>, confirme = false) =>
    call<sortieType & effetsType>(
      `admin/sorties/${id}${q(confirme)}`,
      "PATCH",
      dto,
    ),
  deleteSortie: (id: string, confirme = false) =>
    call<{ nbAnnulations: number }>(
      `admin/sorties/${id}${q(confirme)}`,
      "DELETE",
    ),
  exporterSortie: (id: string) =>
    call<{ filename: string; csv: string }>(`admin/sorties/${id}/export`),
  inscrire: (sortieId: string, etudiantId: string) =>
    call(`admin/sorties/${sortieId}/inscriptions/${etudiantId}`, "POST"),
  desinscrire: (sortieId: string, etudiantId: string, confirme = false) =>
    call<effetsType>(
      `admin/sorties/${sortieId}/inscriptions/${etudiantId}${q(confirme)}`,
      "DELETE",
    ),
  retirerAlerte: (sortieId: string, etudiantId: string) =>
    call(`admin/sorties/${sortieId}/liste-attente/${etudiantId}`, "DELETE"),
  pointer: (
    sortieId: string,
    etudiantId: string,
    statut: statutPresenceType | null,
    confirme = false,
  ) =>
    call<effetsType>(
      `admin/sorties/${sortieId}/inscriptions/${etudiantId}${q(confirme)}`,
      "PATCH",
      { statut },
    ),
  getSortiesAPointer: () =>
    call<sortieAPointerType[]>("admin/sorties-a-pointer"),
};

export { api };
export type { evenementDtoType, sortieDtoType };
