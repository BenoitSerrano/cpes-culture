import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import { IconButton, ListItemText, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import { useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/useAction';
import { useNotify } from '../lib/notify';
import { Confirmation } from './Confirmation';

const TAILLE_MAX = 5 * 1024 * 1024;

// Billet d'entrée d'un inscrit (page du créneau) : joindre un PDF, puis le voir, le remplacer ou
// le supprimer. Seulement pour un inscrit non absent.
function Billet(props: {
    sortieId: string;
    etudiantId: string;
    nom: string;
    billet: { nom: string; url: string } | null;
}) {
    const notify = useNotify();
    const input = useRef<HTMLInputElement>(null);
    const [menu, setMenu] = useState<HTMLElement | null>(null);
    const [aSupprimer, setASupprimer] = useState(false);
    const deposer = useAction((fichier: File) => api.deposerBillet(props.sortieId, props.etudiantId, fichier), {
        succes: props.billet ? 'Billet remplacé.' : 'Billet joint.',
    });
    const supprimer = useAction(() => api.supprimerBillet(props.sortieId, props.etudiantId), {
        succes: 'Billet supprimé.',
        onSuccess: () => setASupprimer(false),
    });

    const choisir = (fichier: File | undefined) => {
        if (!fichier) return;
        if (fichier.type !== 'application/pdf') return notify('Le billet doit être un fichier PDF.', 'error');
        if (fichier.size > TAILLE_MAX) return notify('Le billet dépasse 5 Mo.', 'error');
        deposer.mutate(fichier);
    };

    return (
        <>
            <input
                ref={input}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(event) => {
                    choisir(event.target.files?.[0]);
                    event.target.value = '';
                }}
            />
            {props.billet ? (
                <Tooltip title={`Billet : ${props.billet.nom}`}>
                    <IconButton
                        size="small"
                        color="primary"
                        aria-label={`Billet de ${props.nom}`}
                        aria-haspopup="menu"
                        disabled={deposer.isPending}
                        onClick={(event) => setMenu(event.currentTarget)}
                    >
                        <ConfirmationNumberOutlinedIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            ) : (
                <Tooltip title="Joindre le billet (PDF)">
                    <IconButton
                        size="small"
                        aria-label={`Joindre le billet de ${props.nom}`}
                        disabled={deposer.isPending}
                        onClick={() => input.current?.click()}
                        sx={{ color: 'text.disabled' }}
                    >
                        <FileUploadOutlinedIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            )}
            <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
                <MenuItem
                    component="a"
                    href={props.billet?.url}
                    target="_blank"
                    rel="noopener"
                    onClick={() => setMenu(null)}
                >
                    <ListItemText primary="Voir le billet" secondary={props.billet?.nom} />
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        setMenu(null);
                        input.current?.click();
                    }}
                >
                    Remplacer
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        setMenu(null);
                        setASupprimer(true);
                    }}
                    sx={{ color: 'error.main' }}
                >
                    Supprimer
                </MenuItem>
            </Menu>
            <Confirmation
                ouvert={aSupprimer}
                titre="Supprimer le billet ?"
                libelle="Supprimer"
                danger
                enCours={supprimer.isPending}
                onAnnuler={() => setASupprimer(false)}
                onConfirmer={() => supprimer.mutate(undefined)}
            >
                <Typography>
                    Le billet de <strong>{props.nom}</strong> ({props.billet?.nom}) sera supprimé.
                </Typography>
            </Confirmation>
        </>
    );
}

export { Billet };
