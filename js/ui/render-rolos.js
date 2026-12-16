/**
 * Render Rolos
 */
import { State } from '../core/state.js';
import { Rolos } from '../models/index.js';
import { Produtos } from '../models/index.js';
import { Money } from '../utils/index.js';
import { DateUtils } from '../utils/index.js';
import { escapeHtml } from '../utils/index.js';
import { qs, $ } from '../utils/index.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { Confirm } from './confirm.js';
import { renderDashboard } from './render-dashboard.js';
import { renderFinanceiro } from './render-financeiro.js';
import { renderEstoque } from './render-estoque.js';

export function renderRolos() {
  const termo = $('busca-rolos').value.toLowerCase();
  const filtrados = State.rolos.filter(r => {
    const obs = (r.obs || '').toLowerCase();
    return obs.includes(termo) || r.data.includes(termo);
  });

  const tbody = qs('#tabela-rolos tbody');
  const empty = qs('#empty-rolos');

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
    const dinheiroClass = r.dinheiro > 0 ? 'text-success' : (r.dinheiro < 0 ? 'text-danger' : '');
    const dinheiroSign = r.dinheiro > 0 ? '+' : '';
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
  const form = $('form-rolo');
  form.reset();
  $('rolo-id').value = '';
  $('rolo-data').value = DateUtils.todayInput();
  $('rolo-dinheiro').value = '0,00';
  $('modal-rolo-title').textContent = 'Novo Rolo';
  State.roloEntregues = [];
  State.roloRecebidos = [];
  renderRoloEntregues();
  renderRoloRecebidos();
  updateRoloTotals();
  Modal.open('modal-rolo');
}

export function renderRoloEntregues() {
  const container = $('rolo-entregues-container');
  if (!State.roloEntregues.length) {
    container.innerHTML = '<p class="text-muted" style="padding:1rem;text-align:center;">Nenhum item entregue</p>';
    return;
  }
  container.innerHTML = State.roloEntregues.map((item, idx) => {
    const prod = State.produtos.find(p => p.id === item.produtoId);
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
  const container = $('rolo-recebidos-container');
  if (!State.roloRecebidos.length) {
    container.innerHTML = '<p class="text-muted" style="padding:1rem;text-align:center;">Nenhum item recebido</p>';
    return;
  }
  container.innerHTML = State.roloRecebidos.map((item, idx) => {
    const prod = State.produtos.find(p => p.id === item.produtoId);
    return `
      <div class="rolo-item-row" data-index="${idx}" data-tipo="recebido">
        <select class="rolo-produto" required>
          <option value="">Selecione produto</option>
          ${State.produtos.map(p =>
            `<option value="${p.id}" ${p.id === item.produtoId ? 'selected' : ''}>${escapeHtml(p.nome)}</option>`
          ).join('')}
          <option value="__novo__">+ Cadastrar novo item recebido</option>
        </select>
        <div class="rolo-novo-recebido" style="display:none;">
          <input type="text" class="rolo-novo-nome" maxlength="100" placeholder="Nome do novo item recebido">
        </div>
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

  bindRoloEvents('recebido');
}

function bindRoloEvents(tipo) {
  const container = $(`rolo-${tipo}s-container`);
  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;

  container.querySelectorAll('.rolo-produto').forEach((sel, idx) => {
    sel.addEventListener('change', () => {
      const row = sel.closest('.rolo-item-row');
      const novo = row.querySelector('.rolo-novo-recebido');
      if (novo) novo.style.display = sel.value === '__novo__' ? 'block' : 'none';
      updateRoloItem(tipo, idx);
    });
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

export function updateRoloItem(tipo, idx) {
  const container = $(`rolo-${tipo}s-container`);
  const rows = container.querySelectorAll('.rolo-item-row');
  const row = rows[idx];
  if (!row) return;

  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;
  const item = arr[idx];
  const produtoValue = row.querySelector('.rolo-produto').value;
  item.produtoId = produtoValue === '__novo__' ? null : parseInt(produtoValue);
  item.quantidade = parseInt(row.querySelector('.rolo-qtd').value) || 1;
  item.valor = Money.parse(row.querySelector('.rolo-valor').value);

  if (item.produtoId && item.valor === 0) {
    const prod = State.produtos.find(p => p.id === item.produtoId);
    if (prod) {
      item.valor = prod.venda;
      row.querySelector('.rolo-valor').value = Money.formatInput(prod.venda);
    }
  }

  updateRoloTotals();
}

export function removeRoloItem(tipo, idx) {
  const arr = tipo === 'entregue' ? State.roloEntregues : State.roloRecebidos;
  arr.splice(idx, 1);
  if (tipo === 'entregue') renderRoloEntregues(); else renderRoloRecebidos();
  updateRoloTotals();
}

export function updateRoloTotals() {
  const totalEntregue = State.roloEntregues.reduce((s, i) => s + i.valor * i.quantidade, 0);
  const totalRecebido = State.roloRecebidos.reduce((s, i) => s + i.valor * i.quantidade, 0);
  const dinheiro = Money.parse($('rolo-dinheiro').value);
  const diferenca = totalRecebido - totalEntregue + dinheiro;

  $('rolo-total-entregue').textContent = Money.format(totalEntregue);
  $('rolo-total-recebido').textContent = Money.format(totalRecebido);
  $('rolo-diferenca').textContent = Money.format(diferenca);
  $('rolo-diferenca').className = diferenca > 0 ? 'text-success' : (diferenca < 0 ? 'text-danger' : '');
}

$('btn-add-entregue').addEventListener('click', () => {
  State.roloEntregues.push({ produtoId: null, quantidade: 1, valor: 0 });
  renderRoloEntregues();
});

$('btn-add-recebido').addEventListener('click', () => {
  State.roloRecebidos.push({ produtoId: null, quantidade: 1, valor: 0 });
  renderRoloRecebidos();
});

$('rolo-dinheiro').addEventListener('input', updateRoloTotals);


async function confirmDeleteRolo(id) {
  Confirm.show('Excluir este rolo? O estoque será revertido.', async () => {
    try {
      await Rolos.delete(id);
      renderRolos();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Rolo excluído');
    } catch (err) { Toast.error(err.message); }
  });
}

export function initRolosListeners() {
  $('btn-novo-rolo').addEventListener('click', openRoloModal);
  $('busca-rolos').addEventListener('input', renderRolos);
}