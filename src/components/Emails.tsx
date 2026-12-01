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
    Tooltip,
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

function StatutEmailChip({
    email,
}: {
    email: Pick<emailType, 'statut' | 'createdAt' | 'remise' | 'ouvertLe' | 'remiseVerifieeLe'>;
}) {
    const { label, color } = statutEmail(email);
    const chip = (
        <Chip size="small" label={label} color={color} variant={color === 'default' ? 'outlined' : 'filled'} />
    );
    const details = [
        email.ouvertLe && `Ouvert le ${formatDateCourte(email.ouvertLe)} (indicatif)`,
        email.remiseVerifieeLe && `Vérifié auprès de Brevo le ${formatDateCourte(email.remiseVerifieeLe)}`,
    ].filter(Boolean);
    if (details.length === 0) return chip;
    return (
        <Tooltip
            title={details.map((d) => (
                <div key={String(d)}>{d}</div>
            ))}
        >
            <span>{chip}</span>
        </Tooltip>
    );
}

// Dernier e-mail dont Brevo a donné la remise : rejeté → adresse probablement erronée.
function dernierEmailRejete(emails: emailType[]) {
    return emails.find((e) => e.remise !== null)?.remise === 'rejete';
}

// HTML d'un e-mail dans une iframe sandbox (sans script ni navigation) : il ne peut pas agir sur
// l'application.
function ApercuEmail({ html, hauteur = 420 }: { html: string; hauteur?: number }) {
    return (
        <Box
            component="iframe"
            sandbox=""
            title="Contenu de l'e-mail"
            srcDoc={html}
            sx={{
                width: '100%',
                height: hauteur,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: '#fff',
            }}
        />
    );
}

// Un e-mail tel que l'étudiant l'a reçu.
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
                        <ApercuEmail html={email.data.html} />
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
            {dernierEmailRejete(emails) && (
                <Alert severity="error">Les derniers e-mails à cette adresse sont rejetés : vérifiez l'adresse.</Alert>
            )}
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

export { ApercuEmail, EmailsEtudiant, FenetreEmail, StatutEmailChip };
