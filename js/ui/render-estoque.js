/**
 * Render Estoque
 */
import { State } from '../core/state.js';
import { Produtos, Categorias } from '../models/index.js';
import { Money } from '../utils/index.js';
import { formatEstadoProduto } from '../utils/index.js';
import { escapeHtml } from '../utils/index.js';
import { qs, $ } from '../utils/index.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { Confirm } from './confirm.js';
import { renderDashboard } from './render-dashboard.js';

export function renderEstoque() {
  const termo = $('busca-estoque').value.toLowerCase();
  const filtrados = State.produtos.filter(p =>
    p.nome.toLowerCase().includes(termo) ||
    (p.codigo && p.codigo.toLowerCase().includes(termo)) ||
    p.categoria.toLowerCase().includes(termo)
  );

  const tbody = qs('#tabela-estoque tbody');
  const empty = qs('#empty-estoque');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(p => {
    let qtdDisplay = p.quantidade;
    if (p.unico && p.quantidade === 0) {
      qtdDisplay = '<span class="text-danger">Esgotado</span>';
    }
    return `
    <tr>
      <td><strong>${escapeHtml(p.nome)}</strong></td>
      <td>${escapeHtml(p.codigo || '-')}</td>
      <td class="hide-mobile">${escapeHtml(Categorias.getNome(p.categoria) || p.categoria)}</td>
      <td>${formatEstadoProduto(p.estado)}</td>
      <td class="text-right">${qtdDisplay}</td>
      <td class="text-right">${Money.format(p.custo)}</td>
      <td class="text-right">${Money.format(p.venda)}</td>
      <td>
        <button class="btn btn-secondary btn-sm btn-edit" data-id="${p.id}" title="Editar">✎</button>
        <button class="btn btn-danger btn-sm btn-delete" data-id="${p.id}" title="Excluir">🗑</button>
      </td>
    </tr>
  `;
  }).join('');

  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openProdutoModal(parseInt(btn.dataset.id)));
  });
  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteProduto(parseInt(btn.dataset.id)));
  });
}

export async function openProdutoModal(id = null) {
  const form = $('form-produto');
  form.reset();
  $('produto-id').value = '';
  $('modal-produto-title').textContent = id ? 'Editar Produto' : 'Novo Produto';

  // Carrega categorias dinâmicas (hierárquicas com indentação)
  const catSelect = $('produto-categoria');
  catSelect.innerHTML = '<option value="">Selecione</option>' + Categorias.getOptionsHierarquico();

  if (id) {
    const p = await Produtos.get(id);
    if (!p) return;
    $('produto-id').value = p.id;
    $('produto-nome').value = p.nome;
    $('produto-codigo').value = p.codigo || '';
    $('produto-categoria').value = p.categoria;
    $('produto-estado').value = p.estado;
    $('produto-quantidade').value = p.quantidade;
    $('produto-custo').value = Money.formatInput(p.custo);
    $('produto-venda').value = Money.formatInput(p.venda);
    $('produto-obs').value = p.obs || '';
    $('produto-unico').checked = !!p.unico;
    $('produto-quantidade').disabled = !!p.unico;
    if (p.unico) $('produto-quantidade').value = 1;
  }

  Modal.open('modal-produto');
}

 async function confirmDeleteProduto(id) {
  const p = await Produtos.get(id);
  if (!p) return;
  Confirm.show(`Excluir "${p.nome}"? Esta ação é irreversível.`, async () => {
    try {
      await Produtos.delete(id);
      renderEstoque();
      renderDashboard();
      Toast.success('Produto excluído');
    } catch (err) { Toast.error(err.message); }
  });
}

export function initEstoqueListeners() {
  $('btn-novo-produto').addEventListener('click', () => openProdutoModal());
  $('busca-estoque').addEventListener('input', renderEstoque);
  $('produto-unico').addEventListener('change', (e) => {
    $('produto-quantidade').disabled = e.target.checked;
    if (e.target.checked) $('produto-quantidade').value = 1;
  });
}