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

// ========================================
// Estado de ordenação da tabela Rolos
// ========================================
let rolosSortColuna = null;
let rolosSortDirecao = 'asc';

function toggleRolosSort(coluna) {
  if (rolosSortColuna === coluna) {
    rolosSortDirecao = rolosSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    rolosSortColuna = coluna;
    rolosSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoRolos(lista) {
  if (!rolosSortColuna) return lista;
  return [...lista].sort((a, b) => {
    let va, vb;
    switch (rolosSortColuna) {
      case 'data':
        va = new Date(a.data).getTime();
        vb = new Date(b.data).getTime();
        break;
      case 'entregues':
        va = String(a.entregues.map(i => Produtos.getNome(i.produtoId)).join(' ')).toLowerCase();
        vb = String(b.entregues.map(i => Produtos.getNome(i.produtoId)).join(' ')).toLowerCase();
        break;
      case 'recebidos':
        va = String(a.recebidos.map(i => i.nome || '').join(' ')).toLowerCase();
        vb = String(b.recebidos.map(i => i.nome || '').join(' ')).toLowerCase();
        break;
      case 'totalEntregue':
        va = a.entregues.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
        vb = b.entregues.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
        break;
      case 'totalRecebido':
        va = a.recebidos.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
        vb = b.recebidos.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
        break;
      case 'dinheiro':
        va = Number(a.dinheiro) || 0;
        vb = Number(b.dinheiro) || 0;
        break;
      default:
        return 0;
    }
    if (typeof va === 'string') {
      return rolosSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }
    return rolosSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacaoRolos() {
  document.querySelectorAll('#tabela-rolos th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === rolosSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = rolosSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

export function renderRolos() {
  const termo = $('#busca-rolos').value.toLowerCase();
  let filtrados = State.rolos.filter(r => {
    const obs = (r.obs || '').toLowerCase();
    return obs.includes(termo) || r.data.includes(termo);
  });

  filtrados = aplicarOrdenacaoRolos(filtrados);

  const tbody = $('#tabela-rolos tbody');
  const empty = $('#empty-rolos');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacaoRolos();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(r => {
    const totalEntregue = r.entregues.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
    const totalRecebido = r.recebidos.reduce((s, i) => s + (Number(i.valor) || 0) * (Number(i.quantidade) || 0), 0);
    const dinheiro = Number(r.dinheiro) || 0;
    const diferenca = totalRecebido - totalEntregue + dinheiro;
    const entreguesStr = r.entregues.map(i => `${i.quantidade}x ${Produtos.getNome(i.produtoId)}`).join(', ');
    const recebidosStr = r.recebidos.map(i => `${i.quantidade}x ${escapeHtml(i.nome)}`).join(', ');
    return `
      <tr>
        <td>${DateUtils.format(r.data)}</td>
        <td>${escapeHtml(entreguesStr)}</td>
        <td>${escapeHtml(recebidosStr)}</td>
        <td class="text-right hide-mobile">${Money.format(totalEntregue)}</td>
        <td class="text-right hide-mobile">${Money.format(totalRecebido)}</td>
        <td class="text-right">${diferenca >= 0 ? '+' : ''}${Money.format(diferenca)}</td>
        <td class="hide-mobile">
          <button class="btn btn-secondary btn-sm btn-edit" data-id="${r.id}" title="Editar">✎</button>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${r.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteRolo(parseInt(btn.dataset.id)));
  });
  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      // Reabrir modal de edição do rolo
      const rolo = State.rolos.find(r => r.id === parseInt(btn.dataset.id));
      if (rolo) {
        State.roloEntregues = rolo.entregues.map(i => ({ ...i }));
        State.roloRecebidos = rolo.recebidos.map(i => ({ ...i }));
        $('#rolo-id').value = rolo.id;
        $('#rolo-data').value = rolo.data;
        $('#rolo-dinheiro').value = Money.formatInput(rolo.dinheiro || 0);
        $('#rolo-obs').value = rolo.obs || '';
        $('#modal-rolo-title').textContent = 'Editar Rolo';
        import('./views/rolos.js').then(m => {
          m.renderRoloEntregues();
          m.renderRoloRecebidos();
          m.updateRoloTotals();
        });
        Modal.open('modal-rolo');
      }
    });
  });

  atualizarIndicadoresOrdenacaoRolos();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Rolos
 */
export function initRolosSort() {
  document.querySelectorAll('#tabela-rolos th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleRolosSort(coluna);
      renderRolos();
    });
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
