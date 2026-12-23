/** Removes control characters, which untrusted text could use to alter the terminal. */
export const clean = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
