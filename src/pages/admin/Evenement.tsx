import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AbsenceJustifiee } from "../../components/AbsenceJustifiee";
import { ApercuOuverture } from "../../components/ApercuOuverture";
import { BadgeBonus, BadgeParcours } from "../../components/BadgeParcours";
import { Chargement } from "../../components/Chargement";
import { Confirmation } from "../../components/Confirmation";
import { Erreur } from "../../components/Erreur";
import { Infos, Lieu } from "../../components/Lieu";
import { Relance } from "../../components/Relance";
import { RendezVous } from "../../components/RendezVous";
import { api, evenementDtoType, sortieDtoType } from "../../lib/api";
import { formatDateCourte, formatDateHeure } from "../../lib/format";
import { detailPlacesPrises, ETATS } from "../../lib/labels";
import { useTri } from "../../lib/tri";
import { useAction } from "../../lib/useAction";
import { useActionConfirmee } from "../../lib/useActionConfirmee";
import type { evenementDetailType } from "../../types";
import { FormulaireEvenement, FormulaireSortie } from "./formulaires";

type sortieDetailType = evenementDetailType["sorties"][number];

function Evenement() {
  const { evenementId = "" } = useParams();
  const navigate = useNavigate();
  const evenement = useQuery({
    queryKey: ["admin", "evenement", evenementId],
    queryFn: () => api.getEvenement(evenementId),
  });

  const [edition, setEdition] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [ouverture, setOuverture] = useState<"parcours" | "autres">();
  // Absence justifiée à noter : null = fenêtre fermée ; "" = sans étudiant présélectionné.
  const [absence, setAbsence] = useState<string | null>(null);
  // Même requête (même cache) que l'aperçu affiché dans la confirmation : le bouton dit si des
  // e-mails partiront.
  const apercuOuverture = useQuery({
    queryKey: ["admin", "apercu-ouverture", evenementId, ouverture],
    queryFn: () => api.getApercuOuverture(evenementId, ouverture!),
    enabled: !!ouverture,
  });
  const [sortieEditee, setSortieEditee] = useState<
    sortieDetailType | "nouvelle"
  >();
  const [sortieSupprimee, setSortieSupprimee] = useState<sortieDetailType>();

  const modifier = useAction(
    (dto: Partial<evenementDtoType>) => api.updateEvenement(evenementId, dto),
    {
      succes: "Événement modifié.",
      onSuccess: () => setEdition(false),
    },
  );
  const supprimer = useAction(() => api.deleteEvenement(evenementId), {
    succes: "Événement supprimé.",
    onSuccess: () => navigate("/admin/evenements"),
  });
  const ouvrir = useAction(
    (cible: "parcours" | "autres") =>
      cible === "parcours"
        ? api.ouvrir(evenementId)
        : api.ouvrirAutresParcours(
            evenementId,
            !!evenement.data?.progressionParcours?.manquants.length,
          ),
    {
      succes: (r: { nbEmails: number; nbInscritsOffice?: number }) =>
        [
          "Événement ouvert.",
          r.nbInscritsOffice &&
            `${r.nbInscritsOffice} inscription${r.nbInscritsOffice > 1 ? "s" : ""} d'office.`,
          r.nbEmails > 0 &&
            `${r.nbEmails} e-mail${r.nbEmails > 1 ? "s" : ""} en cours d'envoi.`,
        ]
          .filter(Boolean)
          .join(" "),
      onSuccess: () => setOuverture(undefined),
    },
  );
  const enregistrerSortie = useActionConfirmee(
    ({ id, dto }: { id?: string; dto: sortieDtoType }, confirme) =>
      id
        ? api.updateSortie(id, dto, confirme)
        : api.createSortie(evenementId, dto, confirme),
    {
      succes: ({ nbAlertes, nbAnnulations }) =>
        [
          "Créneau enregistré.",
          nbAlertes > 0 &&
            `${nbAlertes} étudiant(s) prévenu(s) par e-mail qu'une place s'est libérée.`,
          nbAnnulations > 0 &&
            `${nbAnnulations} place(s) en sortie bonus retirée(s) à des étudiants bloqués.`,
        ]
          .filter(Boolean)
          .join(" "),
      onSuccess: () => setSortieEditee(undefined),
    },
  );
  const supprimerSortie = useActionConfirmee(
    (id: string, confirme) => api.deleteSortie(id, confirme),
    {
      succes: "Créneau supprimé.",
      onSuccess: () => setSortieSupprimee(undefined),
    },
  );

  const triSorties = useTri(
    evenement.data?.sorties ?? [],
    {
      date: (s) => new Date(s.debut).getTime(),
      inscrits: (s) => s.placesPrises,
    },
    { cle: "date" },
  );

  if (evenement.isPending) return <Chargement />;
  if (evenement.isError) return <Erreur error={evenement.error} />;
  const e = evenement.data;
  const progression = e.progressionParcours;
  // Étudiants du parcours pas encore inscrits, rappelés dans la confirmation d'ouverture.
  const manquantsAOuvrir =
    ouverture === "autres" ? (progression?.manquants ?? []) : [];
  // Le bouton annonce l'envoi des e-mails, sauf s'il n'y en aura aucun.
  const envoiEmails =
    !!apercuOuverture.data?.apercu &&
    apercuOuverture.data.destinataires.length > 0;
  const libelleOuverture = [
    manquantsAOuvrir.length > 0
      ? "Ouvrir quand même"
      : ouverture === "autres"
        ? "Ouvrir aux autres parcours"
        : "Ouvrir les inscriptions",
    envoiEmails && "et envoyer",
  ]
    .filter(Boolean)
    .join(" ");
  // Relance « choix de créneau » : événement de parcours ouvert à plusieurs créneaux.
  const afficherRelance =
    !e.bonus && e.dateOuverture !== null && e.sorties.length >= 2;
  // Possible même pour un événement passé (inscriptions a posteriori par le prof).
  const peutOuvrirAutres =
    !e.bonus && e.dateOuverture !== null && e.ouvertAutresParcoursLe === null;

  return (
    <Stack spacing={3}>
      <Box>
        <Button
          component={Link}
          to="/admin/evenements"
          color="inherit"
          sx={{ color: "text.secondary", mb: 1, ml: -1 }}
        >
          ← Événements
        </Button>
        <Stack
          direction="row"
          spacing={1}
          sx={{ mb: 1 }}
          flexWrap="wrap"
          useFlexGap
        >
          <Chip
            label={ETATS[e.etat]}
            color={e.etat === "ouvert" ? "success" : "default"}
          />
          {e.bonus ? (
            <BadgeBonus />
          ) : (
            <BadgeParcours
              nom={e.parcoursNom}
              couleur={e.parcoursCouleur}
              prefixe
            />
          )}
          {e.ouvertAutresParcoursLe && (
            <Chip label="Ouvert aux autres parcours" />
          )}
        </Stack>
        <Typography variant="h1">{e.nom}</Typography>
        {(e.institution || e.lieu) && (
          <Typography color="text.secondary">
            <Infos>{[e.institution, e.lieu && <Lieu url={e.lieu} />]}</Infos>
          </Typography>
        )}
        <RendezVous texte={e.lieuRendezVous} />
        {e.description && (
          <Typography sx={{ mt: 1, whiteSpace: "pre-line" }}>
            {e.description}
          </Typography>
        )}
        {e.dateOuverture && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Ouvert le {formatDateCourte(e.dateOuverture)}
            {e.ouvertAutresParcoursLe &&
              ` · ouvert aux autres parcours le ${formatDateCourte(e.ouvertAutresParcoursLe)}`}
          </Typography>
        )}
      </Box>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button variant="outlined" onClick={() => setEdition(true)}>
          Modifier
        </Button>
        {e.dateOuverture === null && (
          <>
            <Button
              variant="contained"
              onClick={() => setOuverture("parcours")}
              disabled={e.sorties.length === 0}
            >
              Ouvrir les inscriptions
            </Button>
            <Button color="error" onClick={() => setSuppression(true)}>
              Supprimer
            </Button>
          </>
        )}
      </Stack>
      {e.dateOuverture === null && e.sorties.length === 0 && (
        <Alert severity="info">
          Ajoutez au moins un créneau pour pouvoir ouvrir l'événement.
        </Alert>
      )}

      {progression &&
        e.dateOuverture !== null &&
        e.ouvertAutresParcoursLe === null && (
          <Paper sx={{ p: 3 }}>
            <Stack spacing={2}>
              <Typography variant="h3">
                Ouverture aux autres parcours
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Recommandé une fois que tous les étudiants du parcours{" "}
                {e.parcoursNom} à jour de cotisation sont inscrits à un créneau.
              </Typography>
              <Box>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  {progression.nbInscrits} / {progression.nbConcernes} inscrits
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={
                    progression.nbConcernes
                      ? (100 * progression.nbInscrits) / progression.nbConcernes
                      : 100
                  }
                />
              </Box>
              {progression.manquants.length > 0 && (
                <Typography variant="body2">
                  Pas encore inscrits :{" "}
                  {progression.manquants.map((m, i) => (
                    <span key={m.id}>
                      {i > 0 && ", "}
                      <Link to={`/admin/etudiants/${m.id}`}>
                        {m.prenom} {m.nom}
                      </Link>
                      <Tooltip title="Noter une absence justifiée">
                        <IconButton
                          size="small"
                          aria-label={`Noter une absence justifiée pour ${m.prenom} ${m.nom}`}
                          onClick={() => setAbsence(m.id)}
                          sx={{ p: 0.25, ml: 0.25 }}
                        >
                          <EventBusyOutlinedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </span>
                  ))}
                </Typography>
              )}
              <Stack
                direction="row"
                spacing={1.5}
                alignItems="flex-start"
                flexWrap="wrap"
                useFlexGap
              >
                {peutOuvrirAutres && (
                  <Button
                    variant="contained"
                    onClick={() => setOuverture("autres")}
                  >
                    Ouvrir aux autres parcours
                  </Button>
                )}
                {afficherRelance && e.relance && (
                  <Relance evenementId={evenementId} relance={e.relance} />
                )}
              </Stack>
            </Stack>
          </Paper>
        )}

      {afficherRelance && e.relance && e.ouvertAutresParcoursLe !== null && (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h3">Relance des étudiants du parcours</Typography>
            <Typography variant="body2" color="text.secondary">
              {e.relance.nbDestinataires > 0
                ? `${e.relance.nbDestinataires} étudiant(s) du parcours ${e.parcoursNom} (cotisation réglée ou non) ne sont inscrits à aucun créneau.`
                : `Tous les étudiants du parcours ${e.parcoursNom} sont inscrits à un créneau.`}
            </Typography>
            <Relance evenementId={evenementId} relance={e.relance} />
          </Stack>
        </Paper>
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography variant="h2">Créneaux</Typography>
        <Stack direction="row" spacing={1}>
          {!e.bonus && e.sorties.length > 0 && e.nonInscrits.length > 0 && (
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<EventBusyOutlinedIcon />}
              onClick={() => setAbsence("")}
            >
              Noter une absence justifiée
            </Button>
          )}
          <Button variant="outlined" onClick={() => setSortieEditee("nouvelle")}>
            Ajouter un créneau
          </Button>
        </Stack>
      </Box>
      {e.sorties.length === 0 ? (
        <Typography color="text.secondary">Aucun créneau.</Typography>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {triSorties.enTete("date", "Date")}
                {triSorties.enTete("inscrits", "Places prises")}
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {triSorties.lignes.map((sortie) => (
                <TableRow key={sortie.id} hover>
                  <TableCell>
                    <Link to={`/admin/sorties/${sortie.id}`}>
                      {formatDateHeure(sortie.debut)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {sortie.placesPrises} / {sortie.places}
                    {sortie.nbAbsences > 0 &&
                      new Date(sortie.debut) > new Date() && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {detailPlacesPrises(sortie.nbInscrits, sortie.nbAbsences)}
                        </Typography>
                      )}
                    {sortie.nbNonPointes > 0 &&
                      new Date(sortie.debut) < new Date() && (
                        <Typography
                          variant="caption"
                          color="warning.main"
                          display="block"
                        >
                          {sortie.nbNonPointes} pas encore pointé(s)
                        </Typography>
                      )}
                    {sortie.nbEnAttente > 0 && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                      >
                        {sortie.nbEnAttente} à prévenir
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <Tooltip title="Modifier">
                      <IconButton
                        size="small"
                        onClick={() => setSortieEditee(sortie)}
                      >
                        <EditOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip
                      title={
                        sortie.nbInscrits > 0
                          ? "Impossible : il y a des inscrits"
                          : "Supprimer"
                      }
                    >
                      <span>
                        <IconButton
                          size="small"
                          disabled={sortie.nbInscrits > 0}
                          onClick={() => setSortieSupprimee(sortie)}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {edition && (
        <FormulaireEvenement
          titre="Modifier l'événement"
          initial={{
            nom: e.nom,
            institution: e.institution,
            description: e.description,
            lieu: e.lieu,
            lieuRendezVous: e.lieuRendezVous,
            parcoursId: e.parcoursId,
          }}
          parcoursVerrouille={e.dateOuverture !== null}
          enCours={modifier.isPending}
          onFermer={() => setEdition(false)}
          onValider={(dto) =>
            modifier.mutate(
              e.dateOuverture !== null
                ? { ...dto, parcoursId: undefined }
                : dto,
            )
          }
        />
      )}
      {sortieEditee && (
        <FormulaireSortie
          titre={
            sortieEditee === "nouvelle"
              ? "Nouveau créneau"
              : "Modifier le créneau"
          }
          initial={sortieEditee === "nouvelle" ? undefined : sortieEditee}
          placesMin={sortieEditee === "nouvelle" ? 1 : sortieEditee.placesPrises}
          enCours={enregistrerSortie.isPending}
          onFermer={() => setSortieEditee(undefined)}
          onValider={(dto) =>
            enregistrerSortie.mutate({
              id: sortieEditee === "nouvelle" ? undefined : sortieEditee.id,
              dto,
            })
          }
        />
      )}

      {absence !== null && (
        <AbsenceJustifiee
          sorties={e.sorties}
          nonInscrits={e.nonInscrits}
          etudiantId={absence || undefined}
          onFermer={() => setAbsence(null)}
        />
      )}
      <Confirmation
        ouvert={!!ouverture}
        titre={
          ouverture === "autres"
            ? "Ouvrir aux autres parcours ?"
            : "Ouvrir les inscriptions ?"
        }
        libelle={libelleOuverture}
        danger={manquantsAOuvrir.length > 0}
        enCours={ouvrir.isPending}
        maxWidth="md"
        onAnnuler={() => setOuverture(undefined)}
        onConfirmer={() => ouverture && ouvrir.mutate(ouverture)}
      >
        {manquantsAOuvrir.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {manquantsAOuvrir.length === 1
              ? "1 étudiant du parcours à jour de cotisation n'est pas encore inscrit :"
              : `${manquantsAOuvrir.length} étudiants du parcours à jour de cotisation ne sont pas encore inscrits :`}
            <Box component="ul" sx={{ my: 1, pl: 2.5 }}>
              {manquantsAOuvrir.map((m) => (
                <li key={m.id}>
                  {m.prenom} {m.nom}
                </li>
              ))}
            </Box>
            En ouvrant maintenant, ils risquent de ne plus trouver de place.
            Êtes-vous sûr de vouloir ouvrir quand même ?
          </Alert>
        )}
        <Typography>
          {ouverture === "autres"
            ? "Les étudiants des autres parcours pourront s’inscrire aux places restantes."
            : e.bonus
              ? "Tous les étudiants pourront s’inscrire."
              : `Les étudiants du parcours ${e.parcoursNom} pourront s’inscrire.`}{" "}
          Cette action est irréversible.
        </Typography>
        {ouverture && (
          <Box sx={{ mt: 2 }}>
            <ApercuOuverture evenementId={evenementId} cible={ouverture} />
          </Box>
        )}
      </Confirmation>
      <Confirmation
        ouvert={suppression}
        titre="Supprimer l'événement ?"
        libelle="Supprimer"
        danger
        enCours={supprimer.isPending}
        onAnnuler={() => setSuppression(false)}
        onConfirmer={() => supprimer.mutate(undefined)}
      >
        <Typography>L'événement et ses créneaux seront supprimés.</Typography>
      </Confirmation>
      <Confirmation
        ouvert={!!sortieSupprimee}
        titre="Supprimer le créneau ?"
        libelle="Supprimer"
        danger
        enCours={supprimerSortie.isPending}
        onAnnuler={() => setSortieSupprimee(undefined)}
        onConfirmer={() =>
          sortieSupprimee && supprimerSortie.mutate(sortieSupprimee.id)
        }
      >
        <Typography>
          {sortieSupprimee && formatDateHeure(sortieSupprimee.debut)}
        </Typography>
      </Confirmation>
      {enregistrerSortie.dialogue}
      {supprimerSortie.dialogue}
    </Stack>
  );
}

export { Evenement };
