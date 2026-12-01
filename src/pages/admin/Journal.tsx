import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Fragment, ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chargement } from '../../components/Chargement';
import { Erreur } from '../../components/Erreur';
import { api } from '../../lib/api';
import { formatDateCourte } from '../../lib/format';
import { ACTIONS_JOURNAL, labelStatut } from '../../lib/labels';
import type { actionJournalType, journalType, statutPresenceType } from '../../types';
import { normaliser } from './Etudiants';

const NB_VISIBLES = 50;

const ACTEURS: Record<journalType['acteurType'], string> = {
    admin: 'Prof',
    etudiant: 'Étudiant',
    systeme: 'Automatique',
};

// --- Lecture des détails ---------------------------------------------------------------------

type personneType = { id?: string; prenom?: string; nom?: string; email?: string };

const texte = (valeur: unknown) => (typeof valeur === 'string' ? valeur : undefined);
const liste = (valeur: unknown) => (Array.isArray(valeur) ? valeur : []);
const personne = (p: unknown) => {
    const { prenom, nom, email, id } = (p ?? {}) as personneType;
    const nomComplet = [prenom, nom].filter(Boolean).join(' ');
    return nomComplet || email || id || '?';
};
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

function libelleAction(entree: journalType) {
    if (entree.action === 'pointage') {
        return `Pointage : ${labelStatut((entree.details.apres ?? null) as statutPresenceType | null)}`;
    }
    return ACTIONS_JOURNAL[entree.action];
}

const LIBELLES_CHAMPS: Record<string, string> = {
    nom: 'Nom',
    prenom: 'Prénom',
    email: 'E-mail',
    institution: 'Institution',
    description: 'Description',
    lieu: 'Lieu',
    lieuRendezVous: 'Rendez-vous',
    parcoursId: 'Parcours',
    debut: 'Date',
    places: 'Places',
    boursier: 'Boursier',
    cotisationPayeeLe: 'Cotisation payée le',
    couleur: 'Couleur',
};

const ESTUN_INSTANT = /^\d{4}-\d{2}-\d{2}T/;

function formaterValeur(valeur: unknown): string {
    if (valeur === null || valeur === undefined || valeur === '') return '—';
    if (typeof valeur === 'boolean') return valeur ? 'oui' : 'non';
    if (typeof valeur === 'string' && ESTUN_INSTANT.test(valeur)) return formatDateCourte(valeur);
    if (typeof valeur === 'object') return JSON.stringify(valeur);
    return String(valeur);
}

function champsModifies(details: Record<string, unknown>) {
    const champs = (details.champs ?? {}) as Record<string, { avant: unknown; apres: unknown }>;
    return Object.entries(champs);
}

// Une ligne qui résume l'action dans le tableau.
function resume(entree: journalType): string {
    const d = entree.details;
    switch (entree.action) {
        case 'inscription_office':
            return `${pluriel(liste(d.inscrits).length, 'étudiant')} inscrit${liste(d.inscrits).length > 1 ? 's' : ''} d'office`;
        case 'etudiant_import':
            return `${Number(d.nbCrees ?? 0)} créé(s), ${Number(d.nbMisAJour ?? 0)} mis à jour`;
        case 'bonus_annules':
            return `${pluriel(liste(d.annulations).length, 'bonus')} annulé${liste(d.annulations).length > 1 ? 's' : ''}`;
        case 'pointage':
            return `${labelStatut((d.avant ?? null) as statutPresenceType | null)} → ${labelStatut((d.apres ?? null) as statutPresenceType | null)}`;
        case 'evenement_modification':
        case 'creneau_modification':
        case 'etudiant_modification':
        case 'parcours_modification':
            return champsModifies(d)
                .map(
                    ([champ, { avant, apres }]) =>
                        `${LIBELLES_CHAMPS[champ] ?? champ} : ${formaterValeur(avant)} → ${formaterValeur(apres)}`,
                )
                .join(' ; ');
        case 'evenement_ouverture_autres_parcours':
            return liste(d.forceAvecManquants).length > 0
                ? `Ouvert malgré ${pluriel(liste(d.forceAvecManquants).length, 'étudiant')} du parcours non inscrit${liste(d.forceAvecManquants).length > 1 ? 's' : ''}`
                : '';
        case 'changement_creneau': {
            const ancien = texte((d.ancien as { debut?: string } | undefined)?.debut);
            const debut = texte(d.debut);
            return ancien && debut ? `${formatDateCourte(ancien)} → ${formatDateCourte(debut)}` : '';
        }
        case 'creneau_creation':
            return `${formaterValeur(d.places)} places`;
        case 'parcours_creation':
        case 'parcours_suppression':
            return texte(d.parcours) ?? '';
        default:
            return '';
    }
}

// Lien dans une ligne cliquable : il ne doit pas ouvrir le détail.
const arreter = (event: { stopPropagation: () => void }) => event.stopPropagation();

// Événement, créneau et étudiant concernés, avec un lien s'ils existent encore.
function Concerne({ entree }: { entree: journalType }) {
    const d = entree.details;
    const morceaux: ReactNode[] = [];
    const evenement = texte(d.evenement);
    if (evenement) {
        morceaux.push(
            entree.evenementExiste && entree.evenementId ? (
                <Link to={`/admin/evenements/${entree.evenementId}`} onClick={arreter}>
                    {evenement}
                </Link>
            ) : (
                evenement
            ),
        );
    }
    const debut = texte(d.debut);
    if (debut && entree.sortieId) {
        morceaux.push(
            entree.sortieExiste ? (
                <Link to={`/admin/sorties/${entree.sortieId}`} onClick={arreter}>
                    {formatDateCourte(debut)}
                </Link>
            ) : (
                formatDateCourte(debut)
            ),
        );
    }
    if (d.etudiant) {
        const nom = personne(d.etudiant);
        morceaux.push(
            entree.etudiantExiste && entree.etudiantId ? (
                <Link to={`/admin/etudiants/${entree.etudiantId}`} onClick={arreter}>
                    {nom}
                </Link>
            ) : (
                nom
            ),
        );
    }
    return (
        <>
            {morceaux.map((m, i) => (
                <Fragment key={i}>
                    {i > 0 && ' · '}
                    {m}
                </Fragment>
            ))}
        </>
    );
}

function Personnes({ titre, personnes }: { titre: string; personnes: unknown[] }) {
    if (personnes.length === 0) return null;
    return (
        <Box>
            <Typography fontWeight={500}>
                {titre} ({personnes.length})
            </Typography>
            <Box component="ul" sx={{ my: 0.5, pl: 2.5, maxHeight: 240, overflowY: 'auto' }}>
                {personnes.map((p, i) => {
                    const { email } = (p ?? {}) as personneType;
                    const champs = Object.entries(
                        ((p as { champs?: object })?.champs ?? {}) as Record<
                            string,
                            { avant: unknown; apres: unknown }
                        >,
                    );
                    return (
                        <li key={i}>
                            {personne(p)}
                            {email && personne(p) !== email ? ` <${email}>` : ''}
                            {champs.length > 0 &&
                                ` : ${champs.map(([c, v]) => `${LIBELLES_CHAMPS[c] ?? c} ${formaterValeur(v.avant)} → ${formaterValeur(v.apres)}`).join(' ; ')}`}
                        </li>
                    );
                })}
            </Box>
        </Box>
    );
}

// Détail complet, présenté lisiblement (le JSON brut reste en repli).
function FenetreJournal({ entree, onFermer }: { entree: journalType; onFermer: () => void }) {
    const d = entree.details;
    const champs = champsModifies(d);
    const annulations = liste(d.annulations) as {
        etudiantNom?: string;
        evenementNom?: string;
        debut?: string;
        type?: string;
    }[];
    const [brut, setBrut] = useState(false);

    return (
        <Dialog open onClose={onFermer} maxWidth="md" fullWidth>
            <DialogTitle>{libelleAction(entree)}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <Box>
                        <Typography variant="body2" color="text.secondary">
                            {formatDateCourte(entree.createdAt)} · {ACTEURS[entree.acteurType]}
                            {entree.acteurNom ? ` (${entree.acteurNom})` : ''}
                            {entree.acteurEmail ? ` <${entree.acteurEmail}>` : ''}
                        </Typography>
                        <Typography variant="body2">
                            <Concerne entree={entree} />
                        </Typography>
                    </Box>
                    {resume(entree) && <Typography>{resume(entree)}</Typography>}
                    {champs.length > 0 && (
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Champ</TableCell>
                                    <TableCell>Avant</TableCell>
                                    <TableCell>Après</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {champs.map(([champ, { avant, apres }]) => (
                                    <TableRow key={champ}>
                                        <TableCell>{LIBELLES_CHAMPS[champ] ?? champ}</TableCell>
                                        <TableCell sx={{ whiteSpace: 'pre-wrap' }}>{formaterValeur(avant)}</TableCell>
                                        <TableCell sx={{ whiteSpace: 'pre-wrap' }}>{formaterValeur(apres)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                    <Personnes titre="Inscrits d'office" personnes={liste(d.inscrits)} />
                    <Personnes titre="Étudiants créés" personnes={liste(d.crees)} />
                    <Personnes titre="Étudiants modifiés" personnes={liste(d.modifies)} />
                    <Personnes
                        titre="Étudiants du parcours pas encore inscrits"
                        personnes={liste(d.forceAvecManquants)}
                    />
                    {annulations.length > 0 && (
                        <Box>
                            <Typography fontWeight={500}>
                                Bonus annulés ({annulations.length})
                                {texte(d.declencheur)
                                    ? ` — suite à : ${ACTIONS_JOURNAL[d.declencheur as actionJournalType] ?? 'consultation (rattrapage)'}`
                                    : ''}
                            </Typography>
                            <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>
                                {annulations.map((a, i) => (
                                    <li key={i}>
                                        {a.etudiantNom} : {a.evenementNom}
                                        {a.debut ? `, ${formatDateCourte(a.debut)}` : ''}
                                        {a.type === 'attente' ? ' (alerte)' : ' (inscription)'}
                                    </li>
                                ))}
                            </Box>
                        </Box>
                    )}
                    <Box>
                        <Button
                            size="small"
                            color="inherit"
                            sx={{ color: 'text.secondary', ml: -0.5 }}
                            onClick={() => setBrut((b) => !b)}
                        >
                            {brut ? 'Masquer les données brutes' : 'Voir les données brutes'}
                        </Button>
                        {brut && (
                            <Box
                                component="pre"
                                sx={{
                                    m: 0,
                                    p: 1.5,
                                    bgcolor: 'action.hover',
                                    borderRadius: 1,
                                    overflowX: 'auto',
                                    fontSize: 12,
                                }}
                            >
                                {JSON.stringify(entree.details, null, 2)}
                            </Box>
                        )}
                    </Box>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onFermer} color="inherit">
                    Fermer
                </Button>
            </DialogActions>
        </Dialog>
    );
}

// --- Onglet Journal --------------------------------------------------------------------------

function acteurAffiche(entree: journalType) {
    if (entree.acteurType === 'etudiant') return entree.acteurNom ?? entree.acteurEmail ?? 'Étudiant';
    return ACTEURS[entree.acteurType];
}

// Toutes les actions enregistrées (prof, étudiants, automatiques), de la plus récente à la plus
// ancienne.
function Journal() {
    const journal = useQuery({ queryKey: ['admin', 'journal'], queryFn: api.getJournal });
    const [recherche, setRecherche] = useState('');
    const [action, setAction] = useState<actionJournalType | ''>('');
    const [acteur, setActeur] = useState<journalType['acteurType'] | ''>('');
    const [tout, setTout] = useState(false);
    const [ouvert, setOuvert] = useState<journalType>();

    const filtres = useMemo(() => {
        const r = normaliser(recherche.trim());
        return (journal.data ?? []).filter(
            (e) =>
                (!action || e.action === action) &&
                (!acteur || e.acteurType === acteur) &&
                (!r ||
                    normaliser(`${e.acteurNom ?? ''} ${e.acteurEmail ?? ''} ${JSON.stringify(e.details)}`).includes(r)),
        );
    }, [journal.data, recherche, action, acteur]);

    if (journal.isPending) return <Chargement />;
    if (journal.isError) return <Erreur error={journal.error} />;

    const visibles = tout ? filtres : filtres.slice(0, NB_VISIBLES);
    const nbAutres = filtres.length - visibles.length;

    return (
        <Stack spacing={3}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                    label="Rechercher (étudiant, événement…)"
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                    sx={{ flexGrow: 1 }}
                />
                <TextField
                    select
                    label="Action"
                    value={action}
                    onChange={(e) => setAction(e.target.value as actionJournalType | '')}
                    sx={{ minWidth: 240 }}
                >
                    <MenuItem value="">Toutes</MenuItem>
                    {(Object.keys(ACTIONS_JOURNAL) as actionJournalType[]).map((cle) => (
                        <MenuItem key={cle} value={cle}>
                            {ACTIONS_JOURNAL[cle]}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    label="Acteur"
                    value={acteur}
                    onChange={(e) => setActeur(e.target.value as journalType['acteurType'] | '')}
                    sx={{ minWidth: 180 }}
                >
                    <MenuItem value="">Tous</MenuItem>
                    {(Object.keys(ACTEURS) as journalType['acteurType'][]).map((cle) => (
                        <MenuItem key={cle} value={cle}>
                            {ACTEURS[cle]}
                        </MenuItem>
                    ))}
                </TextField>
            </Stack>
            {filtres.length === 0 ? (
                <Typography color="text.secondary">
                    {recherche || action || acteur
                        ? 'Aucune action pour cette recherche.'
                        : 'Aucune action enregistrée.'}
                </Typography>
            ) : (
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Date</TableCell>
                                <TableCell>Acteur</TableCell>
                                <TableCell>Action</TableCell>
                                <TableCell>Concerné</TableCell>
                                <TableCell>Résumé</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {visibles.map((e) => (
                                <TableRow key={e.id} hover onClick={() => setOuvert(e)} sx={{ cursor: 'pointer' }}>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateCourte(e.createdAt)}</TableCell>
                                    <TableCell>{acteurAffiche(e)}</TableCell>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{libelleAction(e)}</TableCell>
                                    <TableCell>
                                        <Concerne entree={e} />
                                    </TableCell>
                                    <TableCell>{resume(e)}</TableCell>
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
            {ouvert && <FenetreJournal entree={ouvert} onFermer={() => setOuvert(undefined)} />}
        </Stack>
    );
}

export { Journal };
