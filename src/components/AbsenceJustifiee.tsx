import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { api } from "../lib/api";
import { formatDateHeure } from "../lib/format";
import { useAction } from "../lib/useAction";

type etudiantNonInscritType = {
  id: string;
  prenom: string;
  nom: string;
  cotisationPayee: boolean;
};

// Créneau proposé par défaut : le premier à venir, sinon le dernier (régularisation a posteriori).
function creneauParDefaut(sorties: { id: string; debut: string }[]) {
  const maintenant = Date.now();
  const aVenir = sorties.find((s) => new Date(s.debut).getTime() > maintenant);
  return (aVenir ?? sorties[sorties.length - 1])?.id ?? "";
}

// Étudiant du parcours qui a prévenu qu'il ne viendra pas : inscrit directement en ABJ à un
// créneau (pas de place prise, aucun e-mail).
function AbsenceJustifiee(props: {
  sorties: { id: string; debut: string }[];
  nonInscrits: etudiantNonInscritType[];
  etudiantId?: string;
  onFermer: () => void;
}) {
  const [etudiantId, setEtudiantId] = useState(props.etudiantId ?? "");
  const [sortieId, setSortieId] = useState(creneauParDefaut(props.sorties));
  const [aConfirmer, setAConfirmer] = useState(false);
  const noter = useAction(
    () => api.noterAbsenceJustifiee(sortieId, etudiantId),
    { succes: "Absence justifiée notée.", onSuccess: props.onFermer },
  );
  const etudiant = props.nonInscrits.find((e) => e.id === etudiantId);
  const sortie = props.sorties.find((s) => s.id === sortieId);

  return (
    <Dialog open onClose={props.onFermer} maxWidth="sm" fullWidth>
      <DialogTitle>Noter une absence justifiée</DialogTitle>
      <DialogContent>
        {aConfirmer && etudiant && sortie ? (
          <Typography>
            Noter{" "}
            <strong>
              {etudiant.prenom} {etudiant.nom}
            </strong>{" "}
            absent·e avec justificatif au créneau du{" "}
            {formatDateHeure(sortie.debut)} ?
          </Typography>
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Pour un étudiant du parcours qui a prévenu qu'il ne pourra pas
              venir : il est inscrit à ce créneau directement en « Absence avec
              justificatif ». Sa place n'est pas prise et aucun e-mail n'est
              envoyé.
            </Typography>
            <TextField
              select
              label="Étudiant"
              value={etudiantId}
              onChange={(e) => setEtudiantId(e.target.value)}
            >
              {props.nonInscrits.map((e) => (
                <MenuItem key={e.id} value={e.id}>
                  {e.prenom} {e.nom}
                  {e.cotisationPayee ? "" : " (cotisation non réglée)"}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Créneau"
              value={sortieId}
              onChange={(e) => setSortieId(e.target.value)}
            >
              {props.sorties.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {formatDateHeure(s.debut)}
                </MenuItem>
              ))}
            </TextField>
            {props.nonInscrits.length === 0 && (
              <Alert severity="info">
                Tous les étudiants du parcours sont inscrits à un créneau.
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          color="inherit"
          onClick={() => (aConfirmer ? setAConfirmer(false) : props.onFermer())}
        >
          {aConfirmer ? "Retour" : "Annuler"}
        </Button>
        {aConfirmer ? (
          <Button
            variant="contained"
            disabled={noter.isPending}
            onClick={() => noter.mutate(undefined)}
          >
            Confirmer
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!etudiant || !sortie}
            onClick={() => setAConfirmer(true)}
          >
            Continuer
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export { AbsenceJustifiee };
export type { etudiantNonInscritType };
