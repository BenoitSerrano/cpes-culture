// Nouveau message Gmail pré-rempli (vue « compose » plein écran). Les destinataires sont en Cci :
// aucun ne voit les adresses des autres. `compte` choisit le compte Google du prof s'il en a
// plusieurs ouverts (sinon Gmail prend le compte par défaut).
// encodeURIComponent plutôt que URLSearchParams : les espaces deviennent %20 et non « + ».
function urlGmailCollectif(params: { cci: string[]; objet: string; compte?: string }) {
    const champs: [string, string][] = [
        ...(params.compte ? [['authuser', params.compte] as [string, string]] : []),
        ['view', 'cm'],
        ['fs', '1'],
        ['bcc', params.cci.join(',')],
        ['su', params.objet],
    ];
    const query = champs.map(([cle, valeur]) => `${cle}=${encodeURIComponent(valeur)}`).join('&');
    return `https://mail.google.com/mail/?${query}`;
}

export { urlGmailCollectif };
