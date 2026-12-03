/**
 * Utilitários de Moeda (valores em REAIS)
 * NOTA: Diferente do padrão de centavos, este sistema usa REAIS como unidade base
 * Ex: "15,50" = 15.50 reais, "15" = 15 reais
 */

export const Money = {
  // Converte string (ou número) para valor em REAIS
  parse(str) {
    if (str === null || str === undefined || str === '') return 0;
    // Se já é um número JS válido, retorna direto (evita re-parsear 27.9 -> 279)
    if (typeof str === 'number') {
      return Number.isFinite(str) ? str : 0;
    }

    let s = String(str).trim();
    if (!s) return 0;

    // Preserva um sinal de menos inicial
    const negativo = s.startsWith('-');

    // Remove caracteres não numéricos exceto vírgula e ponto
    s = s.replace(/[^\d.,]/g, '');

    // Se tem vírgula ou ponto, trata como número decimal (reais e centavos)
    if (s.includes(',') || s.includes('.')) {
      if (s.includes(',')) {
        if (s.includes('.')) {
          // Formato europeu: "1.500,50" = 1500.50 reais
          s = s.replace(/\./g, '').replace(',', '.');
        } else {
          // Apenas vírgula: "15,50" = 15.50 reais
          s = s.replace(',', '.');
        }
      } else if (s.includes('.')) {
        // Apenas ponto: verificar se é milhar ou decimal
        const qtdPontos = (s.match(/\./g) || []).length;
        const depoisDoPonto = s.length - s.lastIndexOf('.') - 1;
        if (qtdPontos > 1 || depoisDoPonto === 3) {
          // Milhar: "1.500" ou "1.000.000" -> remove pontos
          s = s.replace(/\./g, '');
        }
        // Caso contrário (1 ou 2 dígitos após o ponto, ex: "27.9", "1500.00"),
        // mantém o ponto como separador decimal para parseFloat
      }
      const num = parseFloat(s);
      if (isNaN(num)) return 0;
      return negativo ? -num : num;
    } else {
      // SEM vírgula e SEM ponto = número inteiro de REAIS
      // "15" = 15 reais (NÃO 1500 centavos!)
      const num = parseFloat(s);
      if (isNaN(num)) return 0;
      return negativo ? -num : num;
    }
  },

  // Converte reais para string formatada "R$ 1.234,56" (com "-" se negativo)
  format(value) {
    const num = Number(value) || 0;
    const absValue = Math.abs(num);
    const formatted = absValue.toFixed(2);
    const parts = formatted.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const sign = num < 0 ? '-' : '';
    return `${sign}R$ ${parts.join(',')}`;
  },

  // Formata para input (mantém compatibilidade, agora em reais)
  formatInput(value) {
    const absValue = Math.abs(value);
    const formatted = absValue.toFixed(2);
    const parts = formatted.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const sign = value < 0 ? '-' : '';
    return `${sign}${parts.join(',')}`;
  }
};