// js/views/rolos.js
import { State } from '../core/state.js';
import { Produtos } from '../models/produtos.js';
import { Rolos } from '../models/rolos.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { $, qs, escapeHtml } from '../utils/helpers.js';
import { Toast } from '../ui/toast.js';
import { Modal } from '../ui/modal.js';
import { Confirm } from '../ui/confirm.js';
import { renderEstoque } from './estoque.js';
import { renderDashboard } from './dashboard.js';
import { renderFinanceiro } from './financeiro.js';

export function renderRolos() {
  const termo = $('#busca-rolos').value.toLowerCase();
  const filtrados = State.rolos.filter(r => {
    const obs = (r.obs || '').toLowerCase();
    return obs.includes(termo) || r.data.includes(termo);
  });

  const tbody = $('#tabela-rolos tbody');
  const empty = $('#empty-rolos');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(r => {
    const entreguesStr = r.entregues.map(i => {
      const nome = Produtos.getNome(i.produtoId);
      return `${i.quantidade}x ${nome}`;
    }).join(', ');
    const recebidosStr = r.recebidos.map(i => {
      const nome = Produtos.getNome(i.produtoId);
      return `${i.quantidade}x ${nome}`;
    }).join(', ');
    
    // Normalizar dinheiro
    let dinheiroRaw = r.dinheiro !== undefined && r.dinheiro !== null ? r.dinheiro : 0;
    if (typeof dinheiroRaw === 'string') {
      dinheiroRaw = dinheiroRaw.replace(',', '.');
    }
    const dinheiroValue = (Number(dinheiroRaw) || 0);
    if (isNaN(dinheiroValue)) dinheiroValue = 0;
    
    const dinheiroClass = dinheiroValue > 0 ? 'text-success' : (dinheiroValue < 0 ? 'text-danger' : '');
    const dinheiroSign = dinheiroValue > 0 ? '+' : '';
    
    return `
      <tr>
        <td>${DateUtils.format(r.data)}</td>
        <td>${escapeHtml(entreguesStr)}</td>
        <td>${escapeHtml(recebidosStr)}</td>
        <td class="text-right">${Money.format(r.totalEntregue)}</td>
        <td class="text-right">${Money.format(r.totalRecebido)}</td>
        <td class="text-right ${dinheiroClass}">${dinheiroSign}${Money.format(r.dinheiro)}</td>
        <td>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${r.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteRolo(parseInt(btn.dataset.id)));
  });
}

export function openRoloModal() {
  const form = $('#form-rolo');
  form.reset();
  $('#rolo-id').value = '';
  $('#rolo-data').value = DateUtils.todayInput();
  $('#rolo-dinheiro').value = '0,00';
  $('#modal-rolo-title').textContent = 'Novo Rolo';
  State.roloEntregues = [];
  State.roloRecebidos = [];
  renderRoloEntregues();
  renderRoloRecebidos();
  updateRoloTotals();
  Modal.open('modal-rolo');
}

export function renderRoloEntregues() {
  const container = $('#rolo-entregues-container');
  if (!State.roloEntregues.length) {
    container.innerHTML = '<p class="rolo-empty">Nenhum item adicionado. Clique em “Adicionar item” para começar.</p>';
    return;
  }
  container.innerHTML = State.roloEntregues.map((item, idx) => {
    const prod = State.produtos.find(p => p.id === item.produtoId);
    const valorSugerido = prod ? prod.venda : 0;
    return `
      <div class="rolo-item-row" data-index="${idx}" data-tipo="entregue">
        <select class="rolo-produto" required>
          <option value="">Selecione produto</option>
          ${State.produtos.filter(p => p.quantidade > 0).map(p =>
            `<option value="${p.id}" ${p.id === item.produtoId ? 'selected' : ''}>${escapeHtml(p.nome)} (Est: ${p.quantidade})</option>`
          ).join('')}
        </select>
        <div class="quantity-control quantity-control-compact">
          <button type="button" class="quantity-btn" data-quantity-action="decrease" aria-label="Diminuir quantidade">−</button>
          <input type="number" class="rolo-qtd" min="1" value="${item.quantidade}" required>
          <button type="button" class="quantity-btn" data-quantity-action="increase" aria-label="Aumentar quantidade">+</button>
        </div>
        <input type="text" class="rolo-valor" inputmode="decimal" value="${Money.formatInput(item.valor)}" required>
        <button type="button" class="btn btn-danger btn-sm btn-remove-rolo" title="Remover">🗑</button>
      </div>
    `;
  }).join('');
  
  bindRoloEvents('entregue');
}

export function renderRoloRecebidos() {
  const container = $('#rolo-recebidos-container');
  if (!State.roloRecebidos.length) {
    container.innerHTML = '<p class="rolo-empty">Nenhum item adicionado. Clique em “Adicionar item” para começar.</p>';
    return;
  }
  container.innerHTML = State.roloRecebidos.map((item, idx) => {
    return `
      <div class="rolo-item-row rolo-item-recebido" data-index="${idx}" data-tipo="recebido">
        <input type="text" class="rolo-nome-recebido" maxlength="100" placeholder="Nome do novo item recebido" value="${escapeHtml(item.nome || '')}" required>
        <div class="quantity-control quantity-control-compact">
          <button type="button" class="quantity-btn" data-quantity-action="decrease" aria-label="Diminuir quantidade">−</button>
          <input type="number" class="rolo-qtd" min="1" value="${item.quantidade}" aria-label="Quantidade" required>
          <button type="button" class="quantity-btn" data-quantity-action="increase" aria-label="Aumentar quantidade">+</button>
        </div>
        <input type="text" class="rolo-valor" inputmode="decimal" placeholder="Valor" value="${Money.formatInput(item.valor)}" aria-label="Valor" required>
        <button type="button" class="btn btn-danger btn-sm btn-remove-rolo" title="Remover">🗑</button>
      </div>
    `;
  }).join('');
  
  bindRoloEvents('recebido');
}

function bindRoloEvents(tipo) {
  const container = $(`rolo-${tipo}s-container`);
  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;

  container.querySelectorAll('.rolo-produto').forEach((sel, idx) => {
    sel.addEventListener('change', () => updateRoloItem(tipo, idx));
  });
  container.querySelectorAll('.rolo-nome-recebido').forEach((inp, idx) => {
    inp.addEventListener('input', () => updateRoloItem(tipo, idx));
  });
  container.querySelectorAll('.rolo-qtd').forEach((inp, idx) => {
    inp.addEventListener('input', () => updateRoloItem(tipo, idx));
  });
  container.querySelectorAll('.rolo-valor').forEach((inp, idx) => {
    inp.addEventListener('input', () => updateRoloItem(tipo, idx));
  });
  container.querySelectorAll('.btn-remove-rolo').forEach((btn, idx) => {
    btn.addEventListener('click', () => removeRoloItem(tipo, idx));
  });
}

function updateRoloItem(tipo, idx) {
  const container = $(`rolo-${tipo}s-container`);
  const rows = container.querySelectorAll('.rolo-item-row');
  const row = rows[idx];
  if (!row) return;

  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;
  const item = arr[idx];
  const produtoSelect = row.querySelector('.rolo-produto');
  const nomeRecebido = row.querySelector('.rolo-nome-recebido');

  // Itens recebidos no rolo são sempre novos: seu nome é digitado pelo usuário.
  if (tipo === 'recebido') {
    item.nome = nomeRecebido ? nomeRecebido.value.trim() : '';
    item.produtoId = null;
  } else {
    item.produtoId = produtoSelect ? parseInt(produtoSelect.value) : null;
  }
  item.quantidade = parseInt(row.querySelector('.rolo-qtd').value) || 1;
  item.valor = Money.parse(row.querySelector('.rolo-valor').value);

  // Para itens entregues, sugerir o preço de venda do produto selecionado.
  if (tipo === 'entregue' && item.produtoId && item.valor === 0) {
    const prod = State.produtos.find(p => p.id === item.produtoId);
    if (prod) {
      item.valor = prod.venda;
      row.querySelector('.rolo-valor').value = Money.formatInput(prod.venda);
    }
  }

  updateRoloTotals();
}

function removeRoloItem(tipo, idx) {
  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;
  arr.splice(idx, 1);
  if (tipo === 'entregue') renderRoloEntregues(); else renderRoloRecebidos();
  updateRoloTotals();
}

export function updateRoloTotals() {
  const totalEntregue = State.roloEntregues.reduce((s, i) => s + i.valor * i.quantidade, 0);
  const totalRecebido = State.roloRecebidos.reduce((s, i) => s + i.valor * i.quantidade, 0);
  const dinheiro = Money.parse($('#rolo-dinheiro').value);
  const diferenca = totalRecebido - totalEntregue + dinheiro;

  $('#rolo-total-entregue').textContent = Money.format(totalEntregue);
  $('#rolo-total-recebido').textContent = Money.format(totalRecebido);
  $('#rolo-diferenca').textContent = Money.format(diferenca);
  $('#rolo-diferenca').className = diferenca > 0 ? 'text-success' : (diferenca < 0 ? 'text-danger' : '');
}

export async function confirmDeleteRolo(id) {
  Confirm.show('Excluir este rolo? O estoque será revertido.', async () => {
    try {
      await Rolos.delete(id);
      renderRolos();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Rolo excluído');
    } catch (err) {
      Toast.error(err.message);
    }
  });
}
