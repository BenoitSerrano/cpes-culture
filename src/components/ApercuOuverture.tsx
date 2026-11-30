import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../lib/api";
import { ApercuEmail } from "./Emails";
import { Chargement } from "./Chargement";
import { Erreur } from "./Erreur";

const etudiants = (n: number) => (n > 1 ? `${n} étudiants` : `${n} étudiant`);

// Dans la confirmation d'une ouverture : à qui part l'e-mail, et à quoi il ressemble (modèle
// générique, le prénom et certaines lignes changent selon l'étudiant).
function ApercuOuverture({
  evenementId,
  cible,
}: {
  evenementId: string;
  cible: "parcours" | "autres";
}) {
  const [nomsVisibles, setNomsVisibles] = useState(false);
  const apercu = useQuery({
    queryKey: ["admin", "apercu-ouverture", evenementId, cible],
    queryFn: () => api.getApercuOuverture(evenementId, cible),
  });

  if (apercu.isPending) return <Chargement />;
  if (apercu.isError) return <Erreur error={apercu.error} />;
  const a = apercu.data;

  if (!a.apercu) {
    return (
      <Alert severity="info">
        Aucun e-mail ne sera envoyé : l'événement n'a plus de date à venir.
      </Alert>
    );
  }

  const office = a.inscriptionOffice;
  const variantes = [
    !office &&
      a.nbCotisationNonPayee > 0 &&
      `${etudiants(a.nbCotisationNonPayee)} recevront en plus une ligne sur leur cotisation non réglée.`,
    a.nbBonusBloque > 0 &&
      `${etudiants(a.nbBonusBloque)} recevront en plus une ligne sur leur accès aux bonus bloqué.`,
  ].filter(Boolean);

  const noms = (
    <Box>
      <Typography fontWeight={500}>
        {office ? "Étudiants du parcours" : "E-mail envoyé à"} : {a.liste} (
        {etudiants(a.destinataires.length)})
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
  );

  if (office) {
    return (
      <Stack spacing={2}>
        <Alert severity="info">
          {office.nbInscrits > 1
            ? `${office.nbInscrits} étudiant·es seront inscrit·es d'office`
            : `${office.nbInscrits} étudiant·e sera inscrit·e d'office`}{" "}
          (à jour de cotisation), et {office.nbInscrits > 1 ? "recevront" : "recevra"}{" "}
          l'e-mail ci-dessous.
          {a.nbCotisationNonPayee > 0 &&
            ` ${etudiants(a.nbCotisationNonPayee)} non à jour de cotisation ne ${
              a.nbCotisationNonPayee > 1 ? "seront" : "sera"
            } pas inscrit${a.nbCotisationNonPayee > 1 ? "s" : ""} et ${
              a.nbCotisationNonPayee > 1 ? "recevront" : "recevra"
            } l'e-mail d'ouverture habituel.`}
        </Alert>
        {noms}
        <Box>
          <Typography variant="body2" color="text.secondary">
            Objet : {office.apercu.objet}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Le prénom est personnalisé pour chaque étudiant.
          </Typography>
        </Box>
        <ApercuEmail html={office.apercu.html} hauteur={360} />
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      {noms}
      <Box>
        <Typography variant="body2" color="text.secondary">
          Objet : {a.apercu.objet}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Le prénom est personnalisé pour chaque étudiant.
          {variantes.map((v) => ` ${v}`)}
        </Typography>
      </Box>
      <ApercuEmail html={a.apercu.html} hauteur={360} />
    </Stack>
  );
}

export { ApercuOuverture };
