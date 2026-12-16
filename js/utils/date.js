/**
 * Utilitários de Data
 */
export const DateUtils = {
  /** Formata Date para DD/MM/AAAA */
  format(date) {
    const d = date instanceof Date ? date : new Date(date + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR');
  },

  /** Formata para input date (YYYY-MM-DD) - horário LOCAL */
  formatInput(date) {
    const d = date instanceof Date ? date : new Date(date + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  /** Parse DD/MM/AAAA para Date */
  parseBR(str) {
    if (!str) return null;
    const [day, month, year] = str.split('/').map(Number);
    if (!day || !month || !year) return null;
    return new Date(year, month - 1, day);
  },

  /** Hoje em YYYY-MM-DD (horário LOCAL) */
  todayInput() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  /** Compara apenas data (ignora hora) */
  sameDay(d1, d2) {
    const a = d1 instanceof Date ? d1 : new Date(d1);
    const b = d2 instanceof Date ? d2 : new Date(d2);
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() &&
           a.getDate() === b.getDate();
  }
};