import { normDigits } from './format';
export const IRAQ_PHONE = /^07[3-9]\d{8}$/;
export const cleanPhone = (s: string) => normDigits(s).replace(/[\s-]/g, '');
export const isValidPhone = (s: string) => IRAQ_PHONE.test(cleanPhone(s));
