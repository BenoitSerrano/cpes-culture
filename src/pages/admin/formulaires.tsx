import {
    Autocomplete,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { FormEvent, ReactNode, useState } from 'react';
import { api, evenementDtoType, sortieDtoType } from '../../lib/api';
import { getAujourdhui, isoVersSaisie, saisieVersIso } from '../../lib/format';
import { estLienGoogleMaps } from '../../lib/lieu';
import type { etudiantDtoType, etudiantType, etudiantUpdateDtoType } from '../../types';

function FormulaireDialog(props: {
    ouvert: boolean;
    titre: string;
    enCours: boolean;
    onFermer: () => void;
    onValider: () => void;
    children: ReactNode;
}) {
    const valider = (event: FormEvent) => {
        event.preventDefault();
        props.onValider();
    };
    return (
        <Dialog open={props.ouvert} onClose={props.onFermer} maxWidth="sm" fullWidth>
            <form onSubmit={valider}>
                <DialogTitle>{props.titre}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {props.children}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={props.onFermer} color="inherit">
                        Annuler
                    </Button>
                    <Button type="submit" variant="contained" disabled={props.enCours}>
                        Enregistrer
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function useParcoursOptions() {
    return useQuery({ queryKey: ['admin', 'parcours'], queryFn: api.getParcours }).data ?? [];
}

function useInstitutions() {
    const evenements = useQuery({ queryKey: ['admin', 'evenements'], queryFn: api.getEvenements });
    const institutions = (evenements.data ?? []).map((e) => e.institution).filter((i): i is string => !!i);
    return Array.from(new Set(institutions)).sort((a, b) =>
        a.localeCompare(b, 'fr'),
    );
}

function FormulaireEvenement(props: {
    titre: string;
    initial?: evenementDtoType;
    parcoursVerrouille?: boolean;
    enCours: boolean;
    onFermer: () => void;
    onValider: (dto: evenementDtoType) => void;
}) {
    const parcours = useParcoursOptions();
    const institutions = useInstitutions();
    const [dto, setDto] = useState<evenementDtoType>(
        props.initial ?? {
            nom: '',
            institution: '',
            description: '',
            lieu: '',
            lieuRendezVous: '',
            parcoursId: null,
        },
    );
    const lieuInvalide = !!dto.lieu?.trim() && !estLienGoogleMaps(dto.lieu);

    return (
        <FormulaireDialog
            ouvert
            titre={props.titre}
            enCours={props.enCours || lieuInvalide}
            onFermer={props.onFermer}
            onValider={() =>
                props.onValider({
                    ...dto,
                    institution: dto.institution?.trim() || null,
                    description: dto.description || null,
                    lieu: dto.lieu?.trim() || null,
                    lieuRendezVous: dto.lieuRendezVous?.trim() || null,
                })
            }
        >
            <TextField
                label="Nom"
                required
                autoFocus
                value={dto.nom}
                onChange={(e) => setDto({ ...dto, nom: e.target.value })}
            />
            <Autocomplete
                freeSolo
                options={institutions}
                inputValue={dto.institution ?? ''}
                onInputChange={(_e, institution) => setDto({ ...dto, institution })}
                renderInput={(params) => <TextField {...params} label="Institution (facultatif)" />}
            />
            <TextField
                label="Lien Google Maps du lieu (facultatif)"
                type="url"
                placeholder="https://maps.app.goo.gl/…"
                value={dto.lieu ?? ''}
                error={lieuInvalide}
                helperText={
                    lieuInvalide
                        ? 'Collez un lien Google Maps (bouton « Partager » dans Google Maps).'
                        : "Commun à toutes les sorties de l'évènement."
                }
                onChange={(e) => setDto({ ...dto, lieu: e.target.value })}
            />
            <TextField
                label="Lieu de rendez-vous (facultatif)"
                placeholder="Ex. : devant l'entrée principale, côté rue Auber"
                multiline
                minRows={2}
                value={dto.lieuRendezVous ?? ''}
                onChange={(e) => setDto({ ...dto, lieuRendezVous: e.target.value })}
            />
            <TextField
                label="Parcours"
                select
                value={dto.parcoursId ?? ''}
                disabled={props.parcoursVerrouille}
                helperText={
                    props.parcoursVerrouille
                        ? "L'évènement est ouvert : son parcours ne peut plus changer."
                        : 'Sans parcours, c’est une sortie bonus, ouverte à tous.'
                }
                onChange={(e) => setDto({ ...dto, parcoursId: e.target.value || null })}
            >
                <MenuItem value="">Aucun (sortie bonus)</MenuItem>
                {parcours.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                        {p.nom}
                    </MenuItem>
                ))}
            </TextField>
            <TextField
                label="Description"
                multiline
                minRows={3}
                value={dto.description ?? ''}
                onChange={(e) => setDto({ ...dto, description: e.target.value })}
            />
        </FormulaireDialog>
    );
}

function FormulaireSortie(props: {
    titre: string;
    initial?: sortieDtoType;
    placesMin?: number;
    enCours: boolean;
    onFermer: () => void;
    onValider: (dto: sortieDtoType) => void;
}) {
    const [debut, setDebut] = useState(props.initial ? isoVersSaisie(props.initial.debut) : '');
    const [places, setPlaces] = useState(String(props.initial?.places ?? ''));
    const placesMin = Math.max(1, props.placesMin ?? 1);

    return (
        <FormulaireDialog
            ouvert
            titre={props.titre}
            enCours={props.enCours}
            onFermer={props.onFermer}
            onValider={() =>
                props.onValider({ debut: saisieVersIso(debut), places: Number(places) })
            }
        >
            <TextField
                label="Date et heure (heure de Paris)"
                type="datetime-local"
                required
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
                label="Nombre de places"
                type="number"
                required
                value={places}
                onChange={(e) => setPlaces(e.target.value)}
                slotProps={{ htmlInput: { min: placesMin, step: 1 } }}
                helperText={placesMin > 1 ? `Au moins ${placesMin} (nombre d'inscrits).` : undefined}
            />
        </FormulaireDialog>
    );
}

function ChampDatePaiement(props: {
    valeur: string | null;
    requis?: boolean;
    onChange: (valeur: string | null) => void;
}) {
    return (
        <TextField
            label={props.requis ? 'Cotisation payée le' : 'Cotisation payée le (vide si non payée)'}
            type="date"
            required={props.requis}
            value={props.valeur ?? ''}
            onChange={(e) => props.onChange(e.target.value || null)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: getAujourdhui() } }}
        />
    );
}

type identiteType = Pick<etudiantDtoType, 'nom' | 'prenom' | 'email'>;

function ChampsIdentite<T extends identiteType>({ dto, onChange }: { dto: T; onChange: (dto: T) => void }) {
    return (
        <>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                    label="Prénom"
                    required
                    fullWidth
                    autoFocus
                    value={dto.prenom}
                    onChange={(e) => onChange({ ...dto, prenom: e.target.value })}
                />
                <TextField
                    label="Nom"
                    required
                    fullWidth
                    value={dto.nom}
                    onChange={(e) => onChange({ ...dto, nom: e.target.value })}
                />
            </Stack>
            <TextField
                label="Adresse e-mail"
                type="email"
                required
                value={dto.email}
                onChange={(e) => onChange({ ...dto, email: e.target.value })}
            />
        </>
    );
}

function FormulaireCreationEtudiant(props: {
    enCours: boolean;
    onFermer: () => void;
    onValider: (dto: etudiantDtoType) => void;
}) {
    const parcours = useParcoursOptions();
    const [dto, setDto] = useState<etudiantDtoType>({
        nom: '',
        prenom: '',
        email: '',
        parcoursId: '',
        boursier: false,
        cotisationPayeeLe: null,
    });

    return (
        <FormulaireDialog
            ouvert
            titre="Ajouter un étudiant"
            enCours={props.enCours}
            onFermer={props.onFermer}
            onValider={() => props.onValider(dto)}
        >
            <ChampsIdentite dto={dto} onChange={setDto} />
            <TextField
                label="Parcours"
                select
                required
                value={dto.parcoursId}
                helperText="Non modifiable ensuite."
                onChange={(e) => setDto({ ...dto, parcoursId: e.target.value })}
            >
                {parcours.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                        {p.nom}
                    </MenuItem>
                ))}
            </TextField>
            <FormControlLabel
                control={
                    <Switch checked={dto.boursier} onChange={(e) => setDto({ ...dto, boursier: e.target.checked })} />
                }
                label="Boursier (non modifiable ensuite)"
            />
            <ChampDatePaiement
                valeur={dto.cotisationPayeeLe}
                onChange={(cotisationPayeeLe) => setDto({ ...dto, cotisationPayeeLe })}
            />
        </FormulaireDialog>
    );
}

// Parcours et statut boursier sont figés ; une date de paiement se corrige mais ne s'efface pas.
function FormulaireEditionEtudiant(props: {
    initial: etudiantType;
    enCours: boolean;
    onFermer: () => void;
    onValider: (dto: etudiantUpdateDtoType) => void;
}) {
    const { initial } = props;
    const [identite, setIdentite] = useState<identiteType>({
        nom: initial.nom,
        prenom: initial.prenom,
        email: initial.email,
    });
    const [jour, setJour] = useState(initial.cotisationPayeeLe);

    return (
        <FormulaireDialog
            ouvert
            titre="Modifier l'étudiant"
            enCours={props.enCours}
            onFermer={props.onFermer}
            onValider={() =>
                props.onValider({
                    ...identite,
                    cotisationPayeeLe: jour && jour !== initial.cotisationPayeeLe ? jour : undefined,
                })
            }
        >
            <ChampsIdentite dto={identite} onChange={setIdentite} />
            <ChampDatePaiement valeur={jour} requis={initial.cotisationPayeeLe !== null} onChange={setJour} />
        </FormulaireDialog>
    );
}

export { FormulaireEvenement, FormulaireSortie, FormulaireCreationEtudiant, FormulaireEditionEtudiant };
