import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BadgeEvenement, BadgeParcours } from "../../components/BadgeParcours";
import { Chargement } from "../../components/Chargement";
import { Confirmation } from "../../components/Confirmation";
import { DescriptionRepliable } from "../../components/DescriptionRepliable";
import { Erreur } from "../../components/Erreur";
import { Infos, Lieu } from "../../components/Lieu";
import { AlerteBonusBloque } from "../../components/SituationBonus";
import { RendezVous } from "../../components/RendezVous";
import { SortiesPassees } from "../../components/SortiesPassees";
import { StatutChip } from "../../components/StatutChip";
import { api } from "../../lib/api";
import { tokenStorage } from "../../lib/storage";
import { formatDateCourte, formatDateHeure } from "../../lib/format";
import { useAction } from "../../lib/useAction";
import type {
  evenementEtudiantType,
  meType,
  sortieEtudiantType,
} from "../../types";

type etudiantMeType = Extract<meType, { role: "etudiant" }>;
type cibleType = {
  evenement: evenementEtudiantType;
  sortie: sortieEtudiantType;
  mode: "inscription" | "alerte" | "changement";
  // Créneau où l'étudiant est inscrit : changement de créneau, ou alerte pour en changer.
  depuis?: sortieEtudiantType;
};

// Places restantes rafraîchies en continu.
const RAFRAICHISSEMENT_MS = 10_000;

// Le prof qui voit l'application comme un étudiant ne peut pas agir à sa place.
const LECTURE_SEULE = tokenStorage.estEnImpersonation();

function Sorties({ me }: { me: etudiantMeType }) {
  const sorties = useQuery({
    queryKey: ["moi", "sorties"],
    queryFn: api.getMesSorties,
    refetchInterval: RAFRAICHISSEMENT_MS,
  });
  const [cible, setCible] = useState<cibleType>();
  const [aQuitter, setAQuitter] = useState<cibleType>();
  const quitter = useAction(
    (sortieId: string) => api.desactiverAlerte(sortieId),
    {
      succes: "Alerte désactivée.",
      onSuccess: () => setAQuitter(undefined),
    },
  );

  const groupe = (
    titre: string,
    vide: string,
    evenements: evenementEtudiantType[],
  ) => (
    <Stack spacing={2}>
      <Typography variant="h3">{titre}</Typography>
      {evenements.length === 0 && (
        <Typography color="text.secondary">{vide}</Typography>
      )}
      {evenements.map((evenement) => (
        <CarteEvenement
          key={evenement.id}
          evenement={evenement}
          compense={evenement.horsParcours && me.etudiant.bonus.bloque}
          onAction={(sortie, mode) =>
            setCible({
              evenement,
              sortie,
              mode,
              depuis: evenement.sorties.find((s) => s.inscrit),
            })
          }
          onQuitter={(sortie) =>
            setAQuitter({ evenement, sortie, mode: "alerte" })
          }
        />
      ))}
    </Stack>
  );

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h1">Sorties</Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
          <Typography color="text.secondary">{me.etudiant.prenom}</Typography>
          <BadgeParcours
            nom={me.etudiant.parcoursNom}
            couleur={me.etudiant.parcoursCouleur}
            prefixe
          />
        </Stack>
      </Box>

      {me.etudiant.cotisationPayeeLe === null && (
        <Alert severity="warning">
          Votre cotisation n'est pas enregistrée comme payée : vous ne pouvez
          pas encore vous inscrire aux sorties. Le message disparaîtra dès que
          le professeur aura mis à jour votre statut.
        </Alert>
      )}
      <AlerteBonusBloque bonus={me.etudiant.bonus} />

      {sorties.isPending && <Chargement />}
      {sorties.isError && <Erreur error={sorties.error} />}
      {sorties.data && (
        <>
          <Typography variant="h2">À venir</Typography>
          {groupe(
            "Mes sorties",
            "Vous n'êtes inscrit à aucune sortie à venir.",
            sorties.data.mesSorties,
          )}
          {groupe(
            "Autres sorties",
            "Aucune autre sortie pour le moment.",
            sorties.data.autresSorties,
          )}
          <SortiesPassees lignes={sorties.data.passees} />
        </>
      )}

      {cible && (
        <DialogInscription
          cible={cible}
          onFermer={() => setCible(undefined)}
        />
      )}
      <Confirmation
        ouvert={!!aQuitter}
        titre="Ne plus être alerté·e ?"
        libelle="Quitter"
        danger
        enCours={quitter.isPending}
        onAnnuler={() => setAQuitter(undefined)}
        onConfirmer={() => aQuitter && quitter.mutate(aQuitter.sortie.id)}
      >
        <Typography>
          Vous perdrez votre place dans la file pour{" "}
          <strong>{aQuitter?.evenement.nom}</strong>.
        </Typography>
      </Confirmation>
    </Stack>
  );
}

// Confirmation puis écran de succès, pour une inscription ou une alerte de place disponible.
function DialogInscription(props: { cible: cibleType; onFermer: () => void }) {
  const { evenement, sortie, mode, depuis } = props.cible;
  const [reussi, setReussi] = useState(false);
  const action = useAction(
    () =>
      mode === "inscription"
        ? api.sInscrire(sortie.id)
        : mode === "changement"
          ? api.changerCreneau(sortie.id)
          : api.activerAlerte(sortie.id),
    { onSuccess: () => setReussi(true) },
  );
  const titres = {
    inscription: "Confirmer l'inscription ?",
    changement: "Changer de créneau ?",
    alerte: "Être prévenu si une place se libère ?",
  };
  const boutons = {
    inscription: "Je m'inscris",
    changement: "Changer de créneau",
    alerte: "Rejoindre la liste",
  };

  const details = (
    <Box>
      <Typography>
        <strong>{evenement.nom}</strong>
        <br />
        {formatDateHeure(sortie.debut)}
        {evenement.lieu && (
          <>
            {" · "}
            <Lieu url={evenement.lieu} />
          </>
        )}
      </Typography>
      <RendezVous texte={evenement.lieuRendezVous} />
    </Box>
  );

  if (reussi) {
    return (
      <Dialog open onClose={props.onFermer} maxWidth="xs" fullWidth>
        <DialogContent>
          <Stack spacing={2} alignItems="center" textAlign="center" sx={{ pt: 2 }}>
            {mode !== "alerte" ? (
              <CheckCircleIcon sx={{ fontSize: 64, color: "#16A34A" }} />
            ) : (
              <NotificationsActiveIcon sx={{ fontSize: 64, color: "#CA8A04" }} />
            )}
            <Typography variant="h2">
              {mode === "inscription"
                ? "Vous êtes inscrit !"
                : mode === "changement"
                  ? "Créneau changé !"
                  : "Alerte activée"}
            </Typography>
            {details}
            {mode === "alerte" && (
              <Typography variant="body2" color="text.secondary">
                {depuis
                  ? "Vous recevrez un e-mail si une place se libère. Vous ne changerez pas de créneau automatiquement : premier arrivé, premier servi. Vous gardez votre créneau actuel en attendant."
                  : "Vous recevrez un e-mail si une place se libère. Vous ne serez pas inscrit automatiquement : premier arrivé, premier servi."}
              </Typography>
            )}
            {mode === "changement" && (
              <Typography variant="body2" color="text.secondary">
                Vous recevrez un e-mail de confirmation.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 2 }}>
          <Button variant="contained" onClick={props.onFermer}>
            Fermer
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={props.onFermer} maxWidth="xs" fullWidth>
      <DialogTitle>{titres[mode]}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {details}
          {mode === "changement" ? (
            <Alert severity="info">
              Passer du {depuis ? formatDateHeure(depuis.debut) : "créneau actuel"}{" "}
              au {formatDateHeure(sortie.debut)} ? Votre place actuelle sera
              libérée et proposée à d'autres étudiants.
            </Alert>
          ) : mode === "inscription" ? (
            <Alert severity="warning">
              Êtes-vous sûr ? Vous ne pourrez pas vous désinscrire vous-même. Une
              absence sans justificatif vous fermera les sorties bonus, et
              celles que vous avez déjà réservées seront perdues.
            </Alert>
          ) : (
            <Alert severity="info">
              {depuis
                ? "Ce créneau est complet. Si une place se libère, vous recevrez un e-mail et pourrez changer de créneau : premier arrivé, premier servi. Vous gardez votre créneau actuel en attendant."
                : "Ce créneau est complet. Si une place se libère, vous recevrez un e-mail et pourrez vous inscrire : premier arrivé, premier servi."}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={props.onFermer} color="inherit">
          Annuler
        </Button>
        <Button
          variant="contained"
          disabled={action.isPending}
          onClick={() => action.mutate(undefined)}
        >
          {boutons[mode]}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function CarteEvenement(props: {
  evenement: evenementEtudiantType;
  // Une présence à cette sortie hors parcours débloquerait (en partie) les bonus.
  compense: boolean;
  onAction: (sortie: sortieEtudiantType, mode: cibleType["mode"]) => void;
  onQuitter: (sortie: sortieEtudiantType) => void;
}) {
  const { evenement } = props;
  const annule = evenement.engagement === "annule";
  const engage =
    evenement.engagement === "inscrit";
  return (
    <Paper sx={{ p: 3, ...(annule && { bgcolor: "#f4f4f5" }) }}>
      <Stack spacing={2}>
        <Box sx={{ opacity: annule ? 0.6 : 1 }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ mb: 1 }}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <BadgeEvenement evenement={evenement} />
            {evenement.obligatoire && (
              <Chip label="Obligatoire" color="warning" />
            )}
            {evenement.limiteInscription && (
              <Typography variant="body2" color="warning.dark">
                Inscription avant le{" "}
                {formatDateCourte(evenement.limiteInscription)}
              </Typography>
            )}
            {props.compense && (
              <Chip label="Compte comme compensation" color="success" />
            )}
          </Stack>
          <Typography variant="h2" component="h4">
            {evenement.nom}
          </Typography>
          {(evenement.institution || evenement.lieu) && (
            <Typography color="text.secondary">
              <Infos>
                {[
                  evenement.institution,
                  evenement.lieu && <Lieu url={evenement.lieu} />,
                ]}
              </Infos>
            </Typography>
          )}
          {engage && <RendezVous texte={evenement.lieuRendezVous} />}
          <DescriptionRepliable
            texte={evenement.description}
            lignes={evenement.engagement ? 0 : 2}
          />
        </Box>
        <Divider />
        <Stack divider={<Divider flexItem />} spacing={1.5}>
          {evenement.sorties.map((sortie) => (
            <LigneSortie
              key={sortie.id}
              sortie={sortie}
              onAction={(mode) => props.onAction(sortie, mode)}
              onQuitter={() => props.onQuitter(sortie)}
            />
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}

function Precision({ children }: { children: string }) {
  return (
    <Typography
      variant="caption"
      color="text.secondary"
      display="block"
      sx={{ mt: 0.5 }}
    >
      {children}
    </Typography>
  );
}

function LigneSortie(props: {
  sortie: evenementEtudiantType["sorties"][number];
  onAction: (mode: cibleType["mode"]) => void;
  onQuitter: () => void;
}) {
  const { sortie } = props;
  const alerte = sortie.alerte;
  // Badge et désactivation, affichés sous le bouton d'inscription ou d'alerte.
  const alerteActive = alerte?.active && (
    <Box sx={{ mt: 0.75 }}>
      <Chip
        icon={<NotificationsActiveIcon />}
        label="Alerte activée"
        sx={{ bgcolor: "#FEF3C7" }}
      />
      <Box>
        <Button
          size="small"
          color="inherit"
          sx={{ color: "text.secondary", mt: 0.5 }}
          disabled={LECTURE_SEULE}
          onClick={props.onQuitter}
        >
          Ne plus être alerté·e
        </Button>
      </Box>
    </Box>
  );

  let action;
  if (sortie.annulation) {
    action = (
      <Typography variant="body2" color="error.main">
        Annulée : accès aux sorties bonus bloqué
      </Typography>
    );
  } else if (sortie.inscrit) {
    // Absence déjà notée par le prof : son badge remplace « Inscrit ».
    action = (
      <Stack spacing={1} alignItems={{ xs: "flex-start", sm: "flex-end" }}>
        {sortie.statut ? (
          <StatutChip statut={sortie.statut} />
        ) : (
          <Chip label="Inscrit" color="success" />
        )}
        {sortie.billetUrl && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<ConfirmationNumberOutlinedIcon />}
            href={sortie.billetUrl}
            target="_blank"
            rel="noopener"
          >
            Télécharger mon billet
          </Button>
        )}
      </Stack>
    );
  } else if (sortie.changement) {
    // Autre créneau d'un événement où l'étudiant est inscrit.
    const changement = sortie.changement;
    action = alerte?.active ? (
      <Box sx={{ textAlign: { sm: "right" } }}>
        <Precision>Complet</Precision>
        {alerteActive}
      </Box>
    ) : alerte ? (
      <Box sx={{ textAlign: { sm: "right" }, maxWidth: { sm: 280 } }}>
        <Button
          variant="outlined"
          startIcon={<NotificationsActiveIcon />}
          disabled={!alerte.peutActiver || LECTURE_SEULE}
          onClick={() => props.onAction("alerte")}
        >
          Me prévenir si une place se libère
        </Button>
        <Precision>{alerte.raisonMessage ?? "Complet"}</Precision>
      </Box>
    ) : (
      <Box sx={{ textAlign: { sm: "right" }, maxWidth: { sm: 280 } }}>
        <Button
          variant="outlined"
          disabled={!changement.possible || LECTURE_SEULE}
          onClick={() => props.onAction("changement")}
        >
          Changer de créneau
        </Button>
        {changement.raisonMessage && (
          <Precision>{changement.raisonMessage}</Precision>
        )}
      </Box>
    );
  } else if (alerte?.active && sortie.raison === "complet") {
    action = (
      <Box sx={{ textAlign: { sm: "right" } }}>
        <Precision>Complet</Precision>
        {alerteActive}
      </Box>
    );
  } else if (alerte && sortie.raison === "complet") {
    action = (
      <Box sx={{ textAlign: { sm: "right" }, maxWidth: { sm: 280 } }}>
        <Button
          variant="outlined"
          startIcon={<NotificationsActiveIcon />}
          disabled={!alerte.peutActiver || LECTURE_SEULE}
          onClick={() => props.onAction("alerte")}
        >
          Me prévenir si une place se libère
        </Button>
        <Precision>{alerte.raisonMessage ?? "Complet"}</Precision>
      </Box>
    );
  } else {
    action = (
      <Box sx={{ textAlign: { sm: "right" }, maxWidth: { sm: 260 } }}>
        <Button
          variant="contained"
          disabled={!!sortie.raison || LECTURE_SEULE}
          onClick={() => props.onAction("inscription")}
        >
          S'inscrire
        </Button>
        {LECTURE_SEULE && !sortie.raison && (
          <Precision>Inscription possible pour l'étudiant (lecture seule).</Precision>
        )}
        {sortie.raisonMessage && <Precision>{sortie.raisonMessage}</Precision>}
        {alerteActive}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        gap: 2,
        alignItems: { xs: "flex-start", sm: "center" },
        flexDirection: { xs: "column", sm: "row" },
        justifyContent: "space-between",
      }}
    >
      <Box>
        <Typography sx={{ "&::first-letter": { textTransform: "uppercase" } }}>
          {formatDateHeure(sortie.debut)}
        </Typography>
        {!sortie.inscrit && !sortie.annulation && (
          <Typography variant="body2" color="text.secondary">
            {`${sortie.placesRestantes} place(s) restante(s) sur ${sortie.places}`}
          </Typography>
        )}
      </Box>
      {action}
    </Box>
  );
}

export { Sorties };
