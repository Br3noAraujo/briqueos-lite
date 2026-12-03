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

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(f => {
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
        <td>${escapeHtml(f.origem || '-')}${f.origemId ? ` #${f.origemId}` : ''}</td>
        <td>${acaoBtn}</td>
      </tr>
    `;
  }).join('');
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