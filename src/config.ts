/** Repositorio donde se publican los releases del instalador */
export const OWNER = 'cristvoxel'
export const REPO = 'gituby'
export const REPO_URL = `https://github.com/${OWNER}/${REPO}`
export const RELEASES_URL = `${REPO_URL}/releases/latest`
export const API_LATEST = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`

/** Prefija una ruta con la base del sitio (/gituby en GitHub Pages) */
export const withBase = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
