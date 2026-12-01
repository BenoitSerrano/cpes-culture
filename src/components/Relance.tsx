import { Alert, Box, Button, Stack, Tooltip, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../lib/api";
import { formatDateCourte } from "../lib/format";
import { useAction } from "../lib/useAction";
import type { relanceType } from "../types";
import { Chargement } from "./Chargement";
import { Confirmation } from "./Confirmation";
import { ApercuEmail } from "./Emails";
import { Erreur } from "./Erreur";

const etudiants = (n: number) => (n > 1 ? `${n} étudiants` : `${n} étudiant`);

// Relance « choix de créneau » d'un événement de parcours : bouton (désactivé avec sa raison),
// dernière relance, et confirmation avec aperçu de l'e-mail.
function Relance({
  evenementId,
  relance,
}: {
  evenementId: string;
  relance: relanceType;
}) {
  const [ouvert, setOuvert] = useState(false);
  const envoyer = useAction(() => api.relancer(evenementId), {
    succes: ({ nbEmails }) =>
      `Relance envoyée : ${nbEmails} e-mail${nbEmails > 1 ? "s" : ""} en cours d'envoi.`,
    onSuccess: () => setOuvert(false),
  });

  return (
    <Box>
      <Tooltip title={relance.possible ? "" : (relance.raisonMessage ?? "")}>
        <span>
          <Button
            variant="outlined"
            disabled={!relance.possible}
            onClick={() => setOuvert(true)}
          >
            Relancer les non-inscrits
          </Button>
        </span>
      </Tooltip>
      {relance.derniere && (
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          sx={{ mt: 0.5 }}
        >
          Dernière relance le {formatDateCourte(relance.derniere.date)} (
          {etudiants(relance.derniere.nbEtudiants)})
        </Typography>
      )}
      {ouvert && (
        <Confirmation
          ouvert
          titre="Relancer les non-inscrits ?"
          libelle="Envoyer la relance"
          enCours={envoyer.isPending}
          maxWidth="md"
          onAnnuler={() => setOuvert(false)}
          onConfirmer={() => envoyer.mutate(undefined)}
        >
          <ApercuRelance evenementId={evenementId} />
        </Confirmation>
      )}
    </Box>
  );
}

function ApercuRelance({ evenementId }: { evenementId: string }) {
  const [nomsVisibles, setNomsVisibles] = useState(false);
  const apercu = useQuery({
    queryKey: ["admin", "apercu-relance", evenementId],
    queryFn: () => api.getApercuRelance(evenementId),
  });

  if (apercu.isPending) return <Chargement />;
  if (apercu.isError) return <Erreur error={apercu.error} />;
  const a = apercu.data;
  if (!a.possible) {
    return <Alert severity="info">{a.raisonMessage}</Alert>;
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Typography fontWeight={500}>
          E-mail envoyé à : {a.liste} ({etudiants(a.destinataires.length)})
        </Typography>
        <Button
          size="small"
          color="inherit"
          sx={{ color: "text.secondary", ml: -0.5 }}
          onClick={() => setNomsVisibles((v) => !v)}
        >
          {nomsVisibles ? "Masquer les noms" : "Voir les noms"}
        </Button>
        {nomsVisibles && (
          <Box
            component="ul"
            sx={{ my: 0.5, pl: 2.5, maxHeight: 160, overflowY: "auto" }}
          >
            {a.destinataires.map((d) => (
              <li key={d.id}>
                {d.prenom} {d.nom}
              </li>
            ))}
          </Box>
        )}
      </Box>
      <Box>
        <Typography variant="body2" color="text.secondary">
          Objet : {a.apercu.objet}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Le prénom est personnalisé pour chaque étudiant.
          {a.nbCotisationNonPayee > 0 &&
            ` ${etudiants(a.nbCotisationNonPayee)} ${a.nbCotisationNonPayee > 1 ? "recevront" : "recevra"} en plus une ligne sur leur cotisation non réglée.`}
        </Typography>
      </Box>
      <ApercuEmail html={a.apercu.html} hauteur={360} />
    </Stack>
  );
}

export { Relance };
