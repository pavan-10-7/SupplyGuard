// Helpers for untrusted JSON. No Node APIs: the dashboard uses this module too.
export const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
export const isText = (value) => typeof value === "string";
export const isOptionalText = (value) => value === undefined || value === null || isText(value);

export const textOrNull = (value) => (isText(value) ? value : null);
export const objectsIn = (value) => (Array.isArray(value) ? value.filter(isObject) : []);
export const textsIn = (value) => (Array.isArray(value) ? value.filter(isText) : []);
