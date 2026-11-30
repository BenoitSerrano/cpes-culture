import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Chargement } from '../components/Chargement';
import { api } from '../lib/api';
import { getErrorMessage } from '../lib/errors';
import { formatDateHeure } from '../lib/format';

// Désabonnement d'une alerte depuis le lien de l'e-mail, sans connexion. Un bouton est exigé :
// certaines messageries ouvrent les liens toutes seules pour les vérifier.
function Alerte() {
    const [searchParams] = useSearchParams();
    const jeton = searchParams.get('jeton') ?? '';
    const alerte = useQuery({
        queryKey: ['alerte', jeton],
        queryFn: () => api.decrireAlerte(jeton),
        enabled: !!jeton,
        retry: false,
    });
    const desabonner = useMutation({ mutationFn: () => api.desabonnerAlerte(jeton) });

    let contenu;
    if (!jeton) {
        contenu = <Typography color="error">Lien invalide.</Typography>;
    } else if (alerte.isPending) {
        contenu = <Chargement />;
    } else if (alerte.isError) {
        contenu = <Typography color="error">{getErrorMessage(alerte.error)}</Typography>;
    } else {
        const sortie = (
            <>
                <strong>{alerte.data.evenementNom}</strong>, {formatDateHeure(alerte.data.debut)}
            </>
        );
        contenu =
            desabonner.isSuccess || !alerte.data.active ? (
                <Typography>Vous ne serez plus alerté·e pour {sortie}.</Typography>
            ) : (
                <Stack spacing={2}>
                    <Typography>Ne plus être alerté·e si une place se libère pour {sortie} ?</Typography>
                    {desabonner.isError && (
                        <Typography color="error" variant="body2">
                            {getErrorMessage(desabonner.error)}
                        </Typography>
                    )}
                    <Box>
                        <Button
                            variant="contained"
                            disabled={desabonner.isPending}
                            onClick={() => desabonner.mutate()}
                        >
                            Ne plus être alerté·e
                        </Button>
                    </Box>
                </Stack>
            );
    }

    return (
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', px: 2 }}>
            <Paper sx={{ p: 4, width: '100%', maxWidth: 440 }}>
                <Stack spacing={3}>
                    <Typography variant="h1">Alerte de place disponible</Typography>
                    {contenu}
                </Stack>
            </Paper>
        </Box>
    );
}

export { Alerte };
