// Bốn dạng tiến hoá của từng part gốc: FORMS[id] = { names: [4 tên], perks: [null, {text, on}, {text, on}, {text, on}] }.
import { FORMS_A } from './forms-a.js';
import { FORMS_B } from './forms-b.js';
import { FORMS_C } from './forms-c.js';
export const FORMS = { ...FORMS_A, ...FORMS_B, ...FORMS_C };
