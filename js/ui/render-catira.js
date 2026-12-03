/**
 * Render Catira
 */
import { State } from '../core/state.js';
import { Catiras } from '../models/index.js';
import { Produtos, Categorias } from '../models/index.js';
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

export function renderCatira() {
  const termo = $('busca-catira').value.toLowerCase();
  const filtrados = State.catiras.filter(c => {
    const entregue = Produtos.getNome(c.entregueId);
    const recebido = Produtos.getNome(c.recebidoId);
    return entregue.toLowerCase().includes(termo) ||
           recebido.toLowerCase().includes(termo) ||
           c.data.includes(termo);
  });

  const tbody = qs('#tabela-catira tbody');
  const empty = qs('#empty-catira');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(c => {
    const entregue = Produtos.getNome(c.entregueId);
    const recebido = Produtos.getNome(c.recebidoId);
    const dinheiroClass = c.dinheiro > 0 ? 'text-success' : (c.dinheiro < 0 ? 'text-danger' : '');
    const dinheiroSign = c.dinheiro > 0 ? '+' : '';
    return `
      <tr>
        <td>${DateUtils.format(c.data)}</td>
        <td>${escapeHtml(entregue)}</td>
        <td>${escapeHtml(recebido)}</td>
        <td class="text-right">${Money.format(c.valorEntregue)}</td>
        <td class="text-right">${Money.format(c.valorRecebido)}</td>
        <td class="text-right ${dinheiroClass}">${dinheiroSign}${Money.format(c.dinheiro)}</td>
        <td>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${c.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteCatira(parseInt(btn.dataset.id)));
  });
}

export function openCatiraModal() {
  const form = $('form-catira');
  form.reset();
  $('catira-id').value = '';
  $('catira-data').value = DateUtils.todayInput();
  $('catira-dinheiro').value = '0,00';
  $('modal-catira-title').textContent = 'Nova Catira';

  const opts = State.produtos.filter(p => p.quantidade > 0).map(p =>
    `<option value="${p.id}">${escapeHtml(p.nome)} (Est: ${p.quantidade})</option>`
  ).join('');

  $('catira-entregue').innerHTML = '<option value="">Selecione</option>' + opts;
  $('catira-recebido').innerHTML = '<option value="">Selecione</option>' +
    State.produtos.map(p => `<option value="${p.id}">${escapeHtml(p.nome)}</option>`).join('') +
    '<option value="__novo__">+ Cadastrar novo item recebido</option>';
  $('catira-novo-recebido').style.display = 'none';
  $('catira-novo-nome').value = '';

  Modal.open('modal-catira');
}


async function confirmDeleteCatira(id) {
  Confirm.show('Excluir esta catira? O estoque será revertido.', async () => {
    try {
      await Catiras.delete(id);
      renderCatira();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Catira excluída');
    } catch (err) { Toast.error(err.message); }
  });
}

export function initCatiraListeners() {
  $('catira-recebido').addEventListener('change', () => {
    $('catira-novo-recebido').style.display = $('catira-recebido').value === '__novo__' ? 'block' : 'none';
  });

  $('btn-nova-catira').addEventListener('click', openCatiraModal);
  $('busca-catira').addEventListener('input', renderCatira);
}