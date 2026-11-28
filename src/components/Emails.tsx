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
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { formatDateCourte } from '../lib/format';
import { statutEmail, TYPES_EMAIL } from '../lib/labels';
import type { emailType } from '../types';
import { Chargement } from './Chargement';
import { Erreur } from './Erreur';

const NB_VISIBLES = 10;

function StatutEmailChip({ email }: { email: Pick<emailType, 'statut' | 'createdAt'> }) {
    const { label, color } = statutEmail(email);
    return <Chip size="small" label={label} color={color} variant={color === 'default' ? 'outlined' : 'filled'} />;
}

// Un e-mail tel que l'étudiant l'a reçu. Le HTML est affiché dans une iframe sandbox (sans
// script ni navigation) : il ne peut pas agir sur l'application.
function FenetreEmail({ emailId, onFermer }: { emailId: string; onFermer: () => void }) {
    const email = useQuery({
        queryKey: ['admin', 'email', emailId],
        queryFn: () => api.getEmail(emailId),
    });

    return (
        <Dialog open onClose={onFermer} maxWidth="md" fullWidth>
            <DialogTitle>{email.data?.objet ?? 'E-mail'}</DialogTitle>
            <DialogContent>
                {email.isPending && <Chargement />}
                {email.isError && <Erreur error={email.error} />}
                {email.data && (
                    <Stack spacing={2}>
                        <Box>
                            <Typography variant="body2" color="text.secondary">
                                {TYPES_EMAIL[email.data.type]} · {formatDateCourte(email.data.createdAt)}
                            </Typography>
                            <Typography variant="body2">
                                À : {email.data.etudiantPrenom} {email.data.etudiantNom} &lt;
                                {email.data.destinataire}&gt;
                            </Typography>
                            <Box sx={{ mt: 1 }}>
                                <StatutEmailChip email={email.data} />
                            </Box>
                        </Box>
                        {email.data.erreur && <Alert severity="error">{email.data.erreur}</Alert>}
                        <Box
                            component="iframe"
                            sandbox=""
                            title="Contenu de l'e-mail"
                            srcDoc={email.data.html}
                            sx={{
                                width: '100%',
                                height: 420,
                                border: 1,
                                borderColor: 'divider',
                                borderRadius: 1,
                                bgcolor: '#fff',
                            }}
                        />
                    </Stack>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onFermer} color="inherit">
                    Fermer
                </Button>
            </DialogActions>
        </Dialog>
    );
}

// Section « E-mails » de la fiche étudiant, du plus récent au plus ancien.
function EmailsEtudiant({ emails }: { emails: emailType[] }) {
    const [tout, setTout] = useState(false);
    const [ouvert, setOuvert] = useState<string>();
    const visibles = tout ? emails : emails.slice(0, NB_VISIBLES);
    const nbAutres = emails.length - visibles.length;

    return (
        <Stack spacing={1}>
            <Typography variant="h2">E-mails</Typography>
            {emails.length === 0 ? (
                <Typography color="text.secondary">Aucun e-mail envoyé.</Typography>
            ) : (
                <Paper>
                    <Stack divider={<Divider flexItem />}>
                        {visibles.map((email) => (
                            <Box
                                key={email.id}
                                component="button"
                                type="button"
                                onClick={() => setOuvert(email.id)}
                                sx={{
                                    p: 2,
                                    display: 'flex',
                                    gap: 2,
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    width: '100%',
                                    textAlign: 'left',
                                    font: 'inherit',
                                    color: 'inherit',
                                    bgcolor: 'transparent',
                                    border: 0,
                                    cursor: 'pointer',
                                    '&:hover': { bgcolor: 'action.hover' },
                                }}
                            >
                                <Box>
                                    <Typography fontWeight={500}>{email.objet}</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {TYPES_EMAIL[email.type]} · {formatDateCourte(email.createdAt)}
                                    </Typography>
                                </Box>
                                <StatutEmailChip email={email} />
                            </Box>
                        ))}
                    </Stack>
                </Paper>
            )}
            {nbAutres > 0 && (
                <Box>
                    <Button color="inherit" sx={{ color: 'text.secondary' }} onClick={() => setTout(true)}>
                        {nbAutres === 1 ? "Voir l'autre" : `Voir les ${nbAutres} autres`}
                    </Button>
                </Box>
            )}
            {ouvert && <FenetreEmail emailId={ouvert} onFermer={() => setOuvert(undefined)} />}
        </Stack>
    );
}

export { EmailsEtudiant, FenetreEmail, StatutEmailChip };
