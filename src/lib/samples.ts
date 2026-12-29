import { store } from "./store.ts";
import type { Sample } from "./types.ts";
export const getSamples = async () => Object.entries(await store().hall<Sample>("samples")).sort(([, a], [, b]) => a.film.at.localeCompare(b.film.at)).map(([id, s]) => ({ id, ...s }));
