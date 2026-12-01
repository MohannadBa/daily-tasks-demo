/** GitHub Pages serves the demo under /<repo>; raw URLs (img src, location.href) need the prefix. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const withBase = (p: string) => `${BASE_PATH}${p}`;
