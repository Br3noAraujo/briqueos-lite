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
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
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
  if (cat == null || cat === '') return '-';
  // Resolve pelo nome da categoria cadastrada no State (id numérico, ex.: 1 = Celulares)
  const id = Number(cat);
  if (Number.isFinite(id)) {
    const c = State.categorias.find(x => Number(x.id) === id);
    if (c) return c.nome;
  }
  // Fallback para rótulos antigos (chaves de texto)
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
  return labels[String(cat).toLowerCase()] || String(cat);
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

// ========================================
// Utilitários de Animação
// ========================================

/**
 * Adiciona uma classe de animação a um elemento e remove após o término
 */
export function animateElement(el, animationClass, duration = 500) {
  if (!el) return;
  el.classList.add(animationClass);
  setTimeout(() => el.classList.remove(animationClass), duration);
}

/**
 * Aplica animação de entrada escalonada a uma lista de elementos
 */
export function animateList(elements, animationClass = 'animate-slide-up', baseDelay = 80) {
  elements.forEach((el, idx) => {
    el.style.opacity = '0';
    el.style.animation = `${animationClass} 0.5s ease forwards`;
    el.style.animationDelay = `${baseDelay * idx}ms`;
  });
}

/**
 * Adiciona efeito de contagem animada a um elemento numérico
 */
export function animateNumber(el, start, end, duration = 800, suffix = '') {
  if (!el) return;
  const startTime = performance.now();
  const diff = end - start;

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + diff * ease);
    el.textContent = current + suffix;
    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }

  requestAnimationFrame(update);
}

/**
 * Adiciona classe de loading a um botão
 */
export function btnLoading(btn, loading = true) {
  if (!btn) return;
  if (loading) {
    btn.classList.add('btn-loading');
    btn.disabled = true;
  } else {
    btn.classList.remove('btn-loading');
    btn.disabled = false;
  }
}

/**
 * Efeito shake em campo inválido
 */
export function shakeField(el) {
  if (!el) return;
  el.classList.add('animate-shake');
  setTimeout(() => el.classList.remove('animate-shake'), 400);
  el.focus();
}