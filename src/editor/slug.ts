/** The short name in a project's address, from its title: at most 40 characters, which is what the server takes. */
export const slugOf = (name: string, otherwise: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '') || otherwise;
