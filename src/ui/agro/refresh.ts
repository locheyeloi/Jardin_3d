// Pont vers le moteur d'actualisation météo (initialisé dans main.tsx).
let fn: (force?: boolean) => Promise<void> = async () => {};
export const setRefresh = (f: typeof fn) => { fn = f; };
export const initRefresh = (force = false) => fn(force);
