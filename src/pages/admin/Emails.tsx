import {
    Box,
    Button,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    MenuItem,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chargement } from '../../components/Chargement';
import { FenetreEmail, StatutEmailChip } from '../../components/Emails';
import { Erreur } from '../../components/Erreur';
import { api } from '../../lib/api';
import { formatDateCourte } from '../../lib/format';
import { REMISES_PROBLEME, statutEmail, TYPES_EMAIL } from '../../lib/labels';
import { useTri } from '../../lib/tri';
import type { emailAdminType, typeEmailType } from '../../types';
import { normaliser } from './Etudiants';

const NB_VISIBLES = 50;

const colonnesTri = {
    date: (e: emailAdminType) => e.createdAt,
    etudiant: (e: emailAdminType) => `${e.etudiantPrenom} ${e.etudiantNom}`,
    type: (e: emailAdminType) => TYPES_EMAIL[e.type],
    objet: (e: emailAdminType) => e.objet,
    statut: (e: emailAdminType) => statutEmail(e).label,
};

// Tous les e-mails envoyés aux étudiants depuis la plateforme (hors codes de connexion).
function Emails() {
    const emails = useQuery({
        queryKey: ['admin', 'emails'],
        queryFn: api.getEmails,
    });
    const [recherche, setRecherche] = useState('');
    const [type, setType] = useState<typeEmailType | ''>('');
    const [probleme, setProbleme] = useState(false);
    const [tout, setTout] = useState(false);
    const [ouvert, setOuvert] = useState<string>();

    const filtres = useMemo(() => {
        const r = normaliser(recherche.trim());
        return (emails.data ?? []).filter(
            (e) =>
                (!type || e.type === type) &&
                (!probleme || (e.remise !== null && REMISES_PROBLEME.includes(e.remise))) &&
                (!r || normaliser(`${e.etudiantPrenom} ${e.etudiantNom} ${e.destinataire}`).includes(r)),
        );
    }, [emails.data, recherche, type, probleme]);
    const tri = useTri(filtres, colonnesTri, { cle: 'date', direction: 'desc' });

    if (emails.isPending) return <Chargement />;
    if (emails.isError) return <Erreur error={emails.error} />;

    const visibles = tout ? tri.lignes : tri.lignes.slice(0, NB_VISIBLES);
    const nbAutres = tri.lignes.length - visibles.length;

    return (
        <Stack spacing={3}>
            <Typography variant="h1">E-mails</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                    label="Rechercher un étudiant"
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                    sx={{ flexGrow: 1 }}
                />
                <TextField
                    select
                    label="Type"
                    value={type}
                    onChange={(e) => setType(e.target.value as typeEmailType | '')}
                    sx={{ minWidth: 240 }}
                >
                    <MenuItem value="">Tous</MenuItem>
                    {(Object.keys(TYPES_EMAIL) as typeEmailType[]).map((cle) => (
                        <MenuItem key={cle} value={cle}>
                            {TYPES_EMAIL[cle]}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    label="Remise"
                    value={probleme ? 'probleme' : ''}
                    onChange={(e) => setProbleme(e.target.value === 'probleme')}
                    sx={{ minWidth: 220 }}
                >
                    <MenuItem value="">Toutes</MenuItem>
                    <MenuItem value="probleme">Problème de remise</MenuItem>
                </TextField>
            </Stack>
            {tri.lignes.length === 0 ? (
                <Typography color="text.secondary">
                    {recherche || type || probleme ? 'Aucun e-mail pour cette recherche.' : 'Aucun e-mail envoyé.'}
                </Typography>
            ) : (
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                {tri.enTete('date', 'Date')}
                                {tri.enTete('etudiant', 'Étudiant')}
                                {tri.enTete('type', 'Type')}
                                {tri.enTete('objet', 'Objet')}
                                {tri.enTete('statut', 'Statut')}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {visibles.map((e) => (
                                <TableRow key={e.id} hover onClick={() => setOuvert(e.id)} sx={{ cursor: 'pointer' }}>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateCourte(e.createdAt)}</TableCell>
                                    <TableCell>
                                        <Link
                                            to={`/admin/etudiants/${e.etudiantId}`}
                                            onClick={(event) => event.stopPropagation()}
                                        >
                                            {e.etudiantPrenom} {e.etudiantNom}
                                        </Link>
                                    </TableCell>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{TYPES_EMAIL[e.type]}</TableCell>
                                    <TableCell>{e.objet}</TableCell>
                                    <TableCell>
                                        <StatutEmailChip email={e} />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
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

export { Emails };
