import {
    Alert,
    Box,
    Button,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    IconButton,
    Tooltip,
} from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PersonRemoveOutlinedIcon from '@mui/icons-material/PersonRemoveOutlined';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeParcours } from '../../components/BadgeParcours';
import { ChampEtudiant } from '../../components/ChampEtudiant';
import { Chargement } from '../../components/Chargement';
import { Billet } from '../../components/Billet';
import { BoutonsPointage } from '../../components/BoutonsPointage';
import { Confirmation } from '../../components/Confirmation';
import { Erreur } from '../../components/Erreur';
import { Infos, Lieu } from '../../components/Lieu';
import { RendezVous } from '../../components/RendezVous';
import { api } from '../../lib/api';
import { getErrorMessage } from '../../lib/errors';
import { formatDateCourte, formatDateHeure } from '../../lib/format';
import { detailPlacesPrises, labelStatut, telechargerCsv } from '../../lib/labels';
import { useNotify } from '../../lib/notify';
import { useTri } from '../../lib/tri';
import { useAction } from '../../lib/useAction';
import { useActionConfirmee } from '../../lib/useActionConfirmee';
import type { sortieDetailType, statutPresenceType } from '../../types';

type inscritType = sortieDetailType['inscrits'][number];

// Message ajouté quand une place libérée déclenche les alertes.
const messageAlertes = (n: number) =>
    n === 0 ? '' : ` ${n} étudiant(s) prévenu(s) par e-mail qu'une place s'est libérée.`;

// Message ajouté quand des étudiants bloqués ont perdu des bonus.
const messageAnnulations = (n: number) =>
    n === 0 ? '' : ` ${n} place(s) en sortie bonus retirée(s) à des étudiants bloqués.`;

function Sortie() {
    const { sortieId = '' } = useParams();
    const notify = useNotify();
    const sortie = useQuery({ queryKey: ['admin', 'sortie', sortieId], queryFn: () => api.getSortie(sortieId) });
    const [aDesinscrire, setADesinscrire] = useState<inscritType>();
    // Absence (ABJ, ABI) à confirmer avant d'être enregistrée.
    const [absence, setAbsence] = useState<{ inscrit: inscritType; statut: statutPresenceType }>();

    const pointer = useActionConfirmee(
        ({ etudiantId, statut }: { etudiantId: string; statut: statutPresenceType | null }, confirme) =>
            api.pointer(sortieId, etudiantId, statut, confirme),
        {
            succes: ({ nbAlertes, nbAnnulations }) =>
                nbAlertes + nbAnnulations > 0
                    ? `Pointage enregistré.${messageAlertes(nbAlertes)}${messageAnnulations(nbAnnulations)}`
                    : undefined,
        },
    );
    const inscrire = useAction((etudiantId: string) => api.inscrire(sortieId, etudiantId), {
        succes: 'Étudiant inscrit.',
    });
    const desinscrire = useActionConfirmee(
        (etudiantId: string, confirme) => api.desinscrire(sortieId, etudiantId, confirme),
        {
            succes: ({ nbAlertes, nbAnnulations }) =>
                `Étudiant désinscrit.${messageAlertes(nbAlertes)}${messageAnnulations(nbAnnulations)}`,
            onSuccess: () => setADesinscrire(undefined),
        },
    );
    const [aRetirer, setARetirer] = useState<sortieDetailType['listeAttente'][number]>();
    const retirer = useAction((etudiantId: string) => api.retirerAlerte(sortieId, etudiantId), {
        succes: 'Alerte retirée.',
        onSuccess: () => setARetirer(undefined),
    });

    const exporter = async () => {
        try {
            const { filename, csv } = await api.exporterSortie(sortieId);
            telechargerCsv(filename, csv);
        } catch (error) {
            notify(getErrorMessage(error), 'error');
        }
    };

    const triInscrits = useTri(
        sortie.data?.inscrits ?? [],
        {
            // Nom et prénom séparés : tri alphabétique par l'un ou par l'autre.
            nom: (i) => `${i.nom} ${i.prenom}`,
            prenom: (i) => `${i.prenom} ${i.nom}`,
            parcours: (i) => i.parcoursNom,
            // Pas encore pointés d'abord, puis absences, puis présents.
            presence: (i) => [null, 'absent_sans_justificatif', 'absent_avec_justificatif', 'present'].indexOf(i.statut),
        },
        { cle: 'prenom' },
    );

    if (sortie.isPending) return <Chargement />;
    if (sortie.isError) return <Erreur error={sortie.error} />;
    const s = sortie.data;
    const nbAbsences = s.inscrits.length - s.placesPrises;
    // Billets : seulement pour les inscrits non absents.
    const estPresentOuNonPointe = (i: { statut: statutPresenceType | null }) =>
        i.statut === null || i.statut === 'present';
    const nbBilletsAttendus = s.inscrits.filter(estPresentOuNonPointe).length;
    const nbBillets = s.inscrits.filter((i) => estPresentOuNonPointe(i) && i.billet).length;

    return (
        <Stack spacing={3}>
            <Box>
                <Button
                    component={Link}
                    to={`/admin/evenements/${s.evenementId}`}
                    color="inherit"
                    sx={{ color: 'text.secondary', mb: 1, ml: -1 }}
                >
                    ← {s.evenement.nom}
                </Button>
                <Typography variant="h1" sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>
                    {formatDateHeure(s.debut)}
                </Typography>
                <Typography color="text.secondary">
                    <Infos>
                        {[
                            s.evenement.institution,
                            s.evenement.lieu && <Lieu url={s.evenement.lieu} />,
                            nbAbsences > 0 && new Date(s.debut) > new Date()
                                ? `${s.placesPrises} / ${s.places} places prises ${detailPlacesPrises(s.inscrits.length, nbAbsences)}`
                                : `${s.placesPrises} / ${s.places} places prises`,
                            (nbBillets > 0 || nbBilletsAttendus > 0) && `Billets : ${nbBillets} / ${nbBilletsAttendus}`,
                        ]}
                    </Infos>
                </Typography>
                <RendezVous texte={s.evenement.lieuRendezVous} />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                <Typography variant="h2">Inscrits</Typography>
                <Tooltip title={s.inscrits.length === 0 ? 'Aucun inscrit à exporter' : 'Exporter les inscrits en CSV'}>
                    {/* span : l'infobulle reste visible quand le bouton est désactivé. */}
                    <span>
                        <IconButton
                            aria-label="Exporter les inscrits en CSV"
                            onClick={exporter}
                            disabled={s.inscrits.length === 0}
                        >
                            <FileDownloadOutlinedIcon />
                        </IconButton>
                    </span>
                </Tooltip>
            </Box>
            <ChampEtudiant
                candidats={s.candidats}
                libelle="Inscrire un étudiant"
                bouton="Inscrire"
                enCours={inscrire.isPending}
                onValider={(id, onSuccess) => inscrire.mutate(id, { onSuccess })}
            />
            {!s.pointable && s.inscrits.length > 0 && (
                <Alert severity="info">
                    La présence (OK) pourra être pointée à partir du jour du créneau. Une absence (ABJ,
                    ABI) peut être notée dès maintenant : elle libère la place.
                </Alert>
            )}
            {s.inscrits.length === 0 ? (
                <Typography color="text.secondary">Aucun inscrit.</Typography>
            ) : (
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                {triInscrits.enTete('nom', 'Nom')}
                                {triInscrits.enTete('prenom', 'Prénom')}
                                {triInscrits.enTete('parcours', 'Parcours')}
                                {triInscrits.enTete('presence', 'Présence')}
                                <TableCell>Billet</TableCell>
                                <TableCell align="right" />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {triInscrits.lignes.map((inscrit) => (
                                <TableRow key={inscrit.id}>
                                    <TableCell>
                                        <Link to={`/admin/etudiants/${inscrit.id}`}>{inscrit.nom}</Link>
                                    </TableCell>
                                    <TableCell>
                                        <Link to={`/admin/etudiants/${inscrit.id}`}>{inscrit.prenom}</Link>
                                    </TableCell>
                                    <TableCell>
                                        <BadgeParcours nom={inscrit.parcoursNom} couleur={inscrit.parcoursCouleur} />
                                    </TableCell>
                                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                        <BoutonsPointage
                                            statut={inscrit.statut}
                                            nom={`${inscrit.prenom} ${inscrit.nom}`}
                                            disabled={pointer.isPending}
                                            presenceDesactivee={!s.pointable}
                                            onChange={(statut) =>
                                                statut === 'absent_avec_justificatif' || statut === 'absent_sans_justificatif'
                                                    ? setAbsence({ inscrit, statut })
                                                    : pointer.mutate({ etudiantId: inscrit.id, statut })
                                            }
                                        />
                                    </TableCell>
                                    <TableCell>
                                        {estPresentOuNonPointe(inscrit) && (
                                            <Billet
                                                sortieId={sortieId}
                                                etudiantId={inscrit.id}
                                                nom={`${inscrit.prenom} ${inscrit.nom}`}
                                                billet={inscrit.billet}
                                            />
                                        )}
                                    </TableCell>
                                    <TableCell align="right">
                                        <Tooltip title="Désinscrire">
                                            <IconButton
                                                size="small"
                                                color="error"
                                                aria-label={`Désinscrire ${inscrit.prenom} ${inscrit.nom}`}
                                                onClick={() => setADesinscrire(inscrit)}
                                            >
                                                <PersonRemoveOutlinedIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            <Stack spacing={1}>
                <Typography variant="h2">
                    À prévenir{s.listeAttente.length > 0 && ` (${s.listeAttente.length})`}
                </Typography>
                {s.listeAttente.length === 0 ? (
                    <Typography color="text.secondary">Aucune alerte de place disponible.</Typography>
                ) : (
                    <>
                        <Typography variant="body2" color="text.secondary">
                            Quand une place se libère sur ce créneau complet, ces étudiants reçoivent un
                            e-mail et peuvent s'inscrire : premier arrivé, premier servi.
                        </Typography>
                        <TableContainer component={Paper}>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Prénom</TableCell>
                                        <TableCell>Nom</TableCell>
                                        <TableCell>Parcours</TableCell>
                                        <TableCell>Alerte depuis</TableCell>
                                        <TableCell align="right" />
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {s.listeAttente.map((alerte) => (
                                        <TableRow key={alerte.id}>
                                            <TableCell>
                                                <Link to={`/admin/etudiants/${alerte.id}`}>{alerte.prenom}</Link>
                                            </TableCell>
                                            <TableCell>
                                                <Link to={`/admin/etudiants/${alerte.id}`}>{alerte.nom}</Link>
                                                {alerte.raisonMessage && (
                                                    <Typography variant="caption" color="warning.main" display="block">
                                                        Ne sera pas prévenu·e : {alerte.raisonMessage}
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <BadgeParcours nom={alerte.parcoursNom} couleur={alerte.parcoursCouleur} />
                                            </TableCell>
                                            <TableCell>{formatDateCourte(alerte.depuis)}</TableCell>
                                            <TableCell align="right">
                                                <Tooltip title="Retirer l'alerte">
                                                    <IconButton
                                                        size="small"
                                                        color="error"
                                                        aria-label={`Retirer l'alerte de ${alerte.prenom} ${alerte.nom}`}
                                                        onClick={() => setARetirer(alerte)}
                                                    >
                                                        <PersonRemoveOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </>
                )}
            </Stack>

            <Confirmation
                ouvert={!!aRetirer}
                titre="Retirer cette alerte ?"
                libelle="Retirer"
                danger
                enCours={retirer.isPending}
                onAnnuler={() => setARetirer(undefined)}
                onConfirmer={() => aRetirer && retirer.mutate(aRetirer.id)}
            >
                <Typography>
                    {aRetirer?.prenom} {aRetirer?.nom} ne sera plus prévenu·e si une place se libère.
                </Typography>
            </Confirmation>
            <Confirmation
                ouvert={!!aDesinscrire}
                titre="Désinscrire cet étudiant ?"
                libelle="Désinscrire"
                danger
                enCours={desinscrire.isPending}
                onAnnuler={() => setADesinscrire(undefined)}
                onConfirmer={() => aDesinscrire && desinscrire.mutate(aDesinscrire.id)}
            >
                <Typography>
                    {aDesinscrire?.prenom} {aDesinscrire?.nom} sera retiré de ce créneau et sa place libérée.
                </Typography>
            </Confirmation>
            <Confirmation
                ouvert={!!absence}
                titre={`${absence ? labelStatut(absence.statut) : ''} ?`}
                libelle="Confirmer"
                danger={absence?.statut === 'absent_sans_justificatif'}
                enCours={pointer.isPending}
                onAnnuler={() => setAbsence(undefined)}
                onConfirmer={() => {
                    if (!absence) return;
                    pointer.mutate({ etudiantId: absence.inscrit.id, statut: absence.statut });
                    setAbsence(undefined);
                }}
            >
                <Typography>
                    Noter{' '}
                    <strong>
                        {absence?.inscrit.prenom} {absence?.inscrit.nom}
                    </strong>{' '}
                    « {absence ? labelStatut(absence.statut) : ''} » pour ce créneau ?
                </Typography>
                {absence?.statut === 'absent_sans_justificatif' && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Une absence sans justificatif bloque l'accès aux sorties bonus tant qu'elle
                        n'est pas compensée.
                    </Typography>
                )}
            </Confirmation>
            {pointer.dialogue}
            {desinscrire.dialogue}
        </Stack>
    );
}

export { Sortie };
