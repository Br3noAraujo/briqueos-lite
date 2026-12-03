// js/utils/helpers.js
// Helpers de UI e formatação
import { State } from '../core/state.js';
import { Modal } from '../ui/modal.js';

// Seletores DOM
export function $(id) {
  if (typeof id !== 'string') return id;
  // "#id" ou "id" simples → getElementById (mais rápido)
  if (id.startsWith('#')) {
    return /[\s>+~]/.test(id)
      ? document.querySelector(id)
      : document.getElementById(id.slice(1));
  }
  if (/^[\w-]+$/.test(id)) return document.getElementById(id);
  // Seletores compostos (ex.: "tabela tbody")
  return document.querySelector(id);
}
export function qs(sel) { return document.querySelector(sel); }

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, "'")
}

export function formatPagamento(pagamento) {
  const labels = {
    dinheiro: 'Dinheiro',
    pix: 'PIX',
    cartao_debito: 'Cartão Débito',
    cartao_credito: 'Cartão Crédito',
    outro: 'Outro'
  };
  return labels[pagamento] || pagamento || '-';
}

export function formatTipoFinanceiro(tipo) {
  const labels = {
    entrada: 'Entrada',
    saida: 'Saída',
    despesa: 'Despesa',
    receita: 'Receita',
    venda: 'Venda',
    compra: 'Compra',
    catira: 'Catira',
    rolo: 'Rolo',
    estorno: 'Estorno'
  };
  return labels[tipo] || tipo;
}

export function formatCategoriaProduto(cat) {
  const labels = {
    moveis: 'Móveis',
    decoracao: 'Decoração',
    livros: 'Livros',
    roupas: 'Roupas',
    eletronicos: 'Eletrônicos',
    brinquedos: 'Brinquedos',
    ferramentas: 'Ferramentas',
    outros: 'Outros'
  };
  return labels[cat] || cat;
}

export function formatEstadoProduto(est) {
  const labels = {
    novo: 'Novo',
    como_novo: 'Como novo',
    bom: 'Bom',
    regular: 'Regular',
    ruim: 'Ruim'
  };
  return labels[est] || est;
}

// Controles de quantidade (+/−)
export function initQuantityControls() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quantity-action]');
    if (!button) return;

    const control = button.closest('.quantity-control');
    const input = control?.querySelector('input[type="number"]');
    if (!input || input.disabled || input.readOnly) return;

    const minimo = Number(input.min || 0);
    const maximo = input.max === '' ? Infinity : Number(input.max);
    const atual = Number(input.value) || 0;
    const passo = Number(input.step) || 1;
    const proximo = button.dataset.quantityAction === 'increase'
      ? Math.min(maximo, atual + passo)
      : Math.max(minimo, atual - passo);

    if (proximo !== atual) {
      input.value = proximo;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

// Delegação de eventos para botões de exclusão de movimentação
export function initDeleteMovDelegation() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-delete-mov');
    if (btn) {
      const id = parseInt(btn.dataset.id);
      if (!isNaN(id)) {
        // A função confirmDeleteMovimentacao precisa estar disponível globalmente
        // ou ser importada. Por enquanto, chamamos via window se necessário.
        if (window.confirmDeleteMovimentacao) {
          window.confirmDeleteMovimentacao(id, e.target.closest('#tabela-financeiro') ? true : false);
        }
      }
    }
  });
}

// Delegação de eventos para estorno
export function initEstornoDelegation() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-estorno');
    if (btn) {
      State.estornoTarget = { tipo: btn.dataset.tipo, origemId: parseInt(btn.dataset.id) };
      Modal.open('modal-estorno');
      setTimeout(() => $('#estorno-motivo').focus(), 50);
    }
  });
}