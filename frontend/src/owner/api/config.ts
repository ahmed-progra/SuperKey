// Same variables as the customer side (frontend/.env).
export const API_BASE_URL: string = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');
/** When true every request is answered by the in-browser mock server (src/owner/mock). */
export const USE_MOCK: boolean = import.meta.env.VITE_USE_MOCK !== 'false';
export const TOKEN_KEY = 'amperi_token';
