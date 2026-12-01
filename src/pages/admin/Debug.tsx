import { Stack, Tab, Tabs, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { Emails } from './Emails';
import { Journal } from './Journal';

// Page de débogage du prof, hors de la barre du haut (lien discret en bas de page) : journal des
// actions et e-mails envoyés.
function Debug() {
    const [searchParams, setSearchParams] = useSearchParams();
    const onglet = searchParams.get('onglet') === 'emails' ? 'emails' : 'journal';

    return (
        <Stack spacing={3}>
            <Typography variant="h1">Debug</Typography>
            <Tabs
                value={onglet}
                onChange={(_e, valeur: string) => setSearchParams(valeur === 'emails' ? { onglet: 'emails' } : {})}
                sx={{ borderBottom: 1, borderColor: 'divider' }}
            >
                <Tab value="journal" label="Journal" />
                <Tab value="emails" label="E-mails" />
            </Tabs>
            {onglet === 'journal' ? <Journal /> : <Emails />}
        </Stack>
    );
}

export { Debug };
