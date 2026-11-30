import { ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import { labelStatut } from '../lib/labels';
import type { statutPresenceType } from '../types';
import { ICONES } from './IconeStatut';

const CASES: { statut: statutPresenceType; label: string; texte: string }[] = [
    { statut: 'present', label: 'OK', texte: '#fff' },
    { statut: 'absent_avec_justificatif', label: 'ABJ', texte: '#111' },
    { statut: 'absent_sans_justificatif', label: 'ABI', texte: '#fff' },
];

// Fond de la case ABJ : le jaune de l'icône est trop sombre pour un fond.
const FOND_ABJ = '#FACC15';

// Pointage en trois cases adjacentes. Recliquer la case active remet « Pas encore pointé ».
// Absences (ABJ, ABI) à tout moment ; présence (OK) à partir du jour du créneau.
function BoutonsPointage(props: {
    statut: statutPresenceType | null;
    disabled: boolean;
    // Avant le jour du créneau : seule la présence (OK) attend, les absences se notent déjà.
    presenceDesactivee: boolean;
    nom: string;
    onChange: (statut: statutPresenceType | null) => void;
}) {
    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            value={props.statut}
            aria-label={`Présence de ${props.nom}`}
            onChange={(_event, valeur: statutPresenceType | null) => props.onChange(valeur)}
        >
            {CASES.map(({ statut, label, texte }) => {
                const { Icone, couleur } = ICONES[statut];
                const fond = statut === 'absent_avec_justificatif' ? FOND_ABJ : couleur;
                return (
                    <ToggleButton
                        key={statut}
                        value={statut}
                        disabled={props.disabled || (statut === 'present' && props.presenceDesactivee)}
                        aria-label={labelStatut(statut)}
                        sx={{
                            gap: 0.5,
                            px: 1.25,
                            fontWeight: 600,
                            color: 'text.secondary',
                            '& svg': { color: couleur },
                            '&.Mui-selected, &.Mui-selected:hover': {
                                bgcolor: fond,
                                color: texte,
                                '& svg': { color: texte },
                            },
                        }}
                    >
                        <Tooltip
                            title={
                                statut === 'present' && props.presenceDesactivee
                                    ? 'Possible à partir du jour du créneau'
                                    : labelStatut(statut)
                            }
                        >
                            <Icone fontSize="small" />
                        </Tooltip>
                        {label}
                    </ToggleButton>
                );
            })}
        </ToggleButtonGroup>
    );
}

export { BoutonsPointage };
