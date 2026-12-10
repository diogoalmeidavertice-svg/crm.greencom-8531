export const week = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const dateFrom = (date: string) => new Date(`${date}T12:00:00`);
export const formatDay = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-PT', options).format(date);
export const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
export const searchKey = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
