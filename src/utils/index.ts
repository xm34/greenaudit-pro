// Builds an in-app link. Only the page name is lower-cased; query strings
// (record ids and the like) are kept exactly as given.
export function createPageUrl(pageName: string) {
    const [page, ...rest] = pageName.split('?');
    const query = rest.length ? `?${rest.join('?')}` : '';
    return '/' + page.toLowerCase().replace(/ /g, '-') + query;
}
