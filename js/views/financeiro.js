// js/views/financeiro.js
import { State } from '../core/state.js';
import { Financeiro } from '../models/financeiro.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { Repair } from '../utils/repair.js';
import { $, qs, escapeHtml, formatTipoFinanceiro } from '../utils/helpers.js';
import { Modal } from '../ui/modal.js';
import { Toast } from '../ui/toast.js';
import { Confirm } from '../ui/confirm.js';

// ========================================
// Estado de ordenação da tabela Financeiro
// ========================================
let financeiroSortColuna = null;
let financeiroSortDirecao = 'asc';

function toggleFinanceiroSort(coluna) {
  if (financeiroSortColuna === coluna) {
    financeiroSortDirecao = financeiroSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    financeiroSortColuna = coluna;
    financeiroSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoFinanceiro(lista) {
  if (!financeiroSortColuna) return lista;
  return [...lista].sort((a, b) => {
    let va, vb;
    switch (financeiroSortColuna) {
      case 'data':
        va = new Date(a.data).getTime();
        vb = new Date(b.data).getTime();
        break;
      case 'tipo':
        va = String(a.tipo || '').toLowerCase();
        vb = String(b.tipo || '').toLowerCase();
        break;
      case 'categoria':
        va = String(a.categoria || '').toLowerCase();
        vb = String(b.categoria || '').toLowerCase();
        break;
      case 'descricao':
        va = String(a.descricao || '').toLowerCase();
        vb = String(b.descricao || '').toLowerCase();
        break;
      case 'valor':
        va = Number(a.valor) || 0;
        vb = Number(b.valor) || 0;
        break;
      case 'origem':
        va = String(a.origem || '-').toLowerCase();
        vb = String(b.origem || '-').toLowerCase();
        break;
      default:
        return 0;
    }
    if (typeof va === 'string') {
      return financeiroSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }
    return financeiroSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacaoFinanceiro() {
  document.querySelectorAll('#tabela-financeiro th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === financeiroSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = financeiroSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

export function renderFinanceiro() {
  const tipo = $('#filtro-tipo').value;
  const dataInicio = $('#filtro-data-inicio').value;
  const dataFim = $('#filtro-data-fim').value;

  const filtrados = Financeiro.getFiltered(tipo, dataInicio, dataFim);

  // Resumo
  let totalEntradas = 0, totalSaidas = 0;
  for (const f of filtrados) {
    if (f.tipo === 'entrada') totalEntradas += f.valor;
    else totalSaidas += f.valor;
  }
  const saldo = totalEntradas - totalSaidas;

  $('#fin-total-entradas').textContent = Money.format(totalEntradas);
  $('#fin-total-saidas').textContent = Money.format(totalSaidas);
  $('#fin-saldo').textContent = Money.format(saldo);
  $('#fin-saldo').classList.toggle('positive', saldo >= 0);
  $('#fin-saldo').classList.toggle('negative', saldo < 0);

  // Tabela
  const tbody = $('#tabela-financeiro tbody');
  const empty = $('#empty-financeiro');

  let ordenados = aplicarOrdenacaoFinanceiro(filtrados);

  if (!ordenados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacaoFinanceiro();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = ordenados.map(f => {
    const isEntrada = f.tipo === 'entrada';
    const valorClass = isEntrada ? 'text-success' : 'text-danger';
    const valorSign = isEntrada ? '+' : '-';
    
    let acaoBtn = '';
    if (f.id) {
      acaoBtn += `<button class="btn btn-danger btn-sm btn-delete-mov" data-id="${f.id}" title="Excluir movimentação">🗑</button>`;
    }

    if (['venda', 'compra', 'catira', 'rolo'].includes(f.origem)) {
      acaoBtn += `<button class="btn btn-estorno btn-sm" data-tipo="${f.origem}" data-id="${f.origemId}" title="Estornar">↩</button>`;
    }

    return `
      <tr>
        <td>${DateUtils.format(f.data)}</td>
        <td><span class="badge badge-${f.tipo}">${formatTipoFinanceiro(f.tipo)}</span></td>
        <td>${formatTipoFinanceiro(f.categoria)}</td>
        <td>${escapeHtml(f.descricao)}</td>
        <td class="text-right ${valorClass}">${valorSign}${Money.format(f.valor)}</td>
        <td class="hide-mobile">${escapeHtml(f.origem || '-')}${f.origemId ? ` #${f.origemId}` : ''}</td>
        <td>${acaoBtn}</td>
      </tr>
    `;
  }).join('');

  atualizarIndicadoresOrdenacaoFinanceiro();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Financeiro
 */
export function initFinanceiroSort() {
  document.querySelectorAll('#tabela-financeiro th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleFinanceiroSort(coluna);
      renderFinanceiro();
    });
  });
}

export function openFinanceiroModal(tipo) {
  const form = $('#form-financeiro');
  form.reset();
  $('#fin-id').value = '';
  $('#fin-tipo').value = tipo;
  $('#fin-data').value = DateUtils.todayInput();
  $('#modal-financeiro-title').textContent = tipo === 'entrada' ? 'Nova Entrada' : 'Nova Saída';

  // Ajusta categorias
  const catSelect = $('#fin-categoria');
  if (tipo === 'entrada') {
    catSelect.innerHTML = `
      <option value="">Selecione</option>
      <option value="receita">Receita</option>
      <option value="venda">Venda</option>
      <option value="catira">Catira</option>
      <option value="rolo">Rolo</option>
      <option value="outra">Outra</option>
    `;
  } else {
    catSelect.innerHTML = `
      <option value="">Selecione</option>
      <option value="despesa">Despesa</option>
      <option value="compra">Compra</option>
      <option value="catira">Catira</option>
      <option value="rolo">Rolo</option>
      <option value="outra">Outra</option>
    `;
  }

  Modal.open('modal-financeiro');
}

export function renderBackup() {
  // Nada dinâmico por enquanto
}