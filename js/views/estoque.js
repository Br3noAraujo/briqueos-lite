// js/views/estoque.js
import { State } from '../core/state.js';
import { Produtos, Categorias } from '../models/index.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { $, qs, escapeHtml, formatCategoriaProduto, formatEstadoProduto } from '../utils/helpers.js';
import { Toast } from '../ui/toast.js';
import { Modal } from '../ui/modal.js';
import { Confirm } from '../ui/confirm.js';
import { renderDashboard } from './dashboard.js';

// ========================================
// Estado de ordenação da tabela Estoque
// ========================================
let estoqueSortColuna = null;
let estoqueSortDirecao = 'asc'; // 'asc' | 'desc'

function toggleEstoqueSort(coluna) {
  if (estoqueSortColuna === coluna) {
    estoqueSortDirecao = estoqueSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    estoqueSortColuna = coluna;
    estoqueSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoEstoque(lista) {
  if (!estoqueSortColuna) return lista;

  return [...lista].sort((a, b) => {
    let va, vb;

    switch (estoqueSortColuna) {
      case 'nome':
        va = String(a.nome || '').toLowerCase();
        vb = String(b.nome || '').toLowerCase();
        break;
      case 'codigo':
        va = String(a.codigo || '').toLowerCase();
        vb = String(b.codigo || '').toLowerCase();
        break;
      case 'categoria':
        va = String(a.categoria || '').toLowerCase();
        vb = String(b.categoria || '').toLowerCase();
        break;
      case 'estado':
        va = String(a.estado || '').toLowerCase();
        vb = String(b.estado || '').toLowerCase();
        break;
      case 'quantidade':
        va = Number(a.quantidade) || 0;
        vb = Number(b.quantidade) || 0;
        break;
      case 'custo':
        va = Number(a.custo) || 0;
        vb = Number(b.custo) || 0;
        break;
      case 'venda':
        va = Number(a.venda) || 0;
        vb = Number(b.venda) || 0;
        break;
      case 'lucro':
        va = (Number(a.venda) || 0) - (Number(a.custo) || 0);
        vb = (Number(b.venda) || 0) - (Number(b.custo) || 0);
        break;
      default:
        return 0;
    }

    if (typeof va === 'string') {
      return estoqueSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }

    return estoqueSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacao() {
  document.querySelectorAll('#tabela-estoque th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === estoqueSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = estoqueSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

/**
 * Renderiza a view de Estoque
 */
export function renderEstoque() {
  const termo = $('#busca-estoque').value.toLowerCase();
  let filtrados = State.produtos.filter(p =>
    p.nome.toLowerCase().includes(termo) ||
    (p.codigo && p.codigo.toLowerCase().includes(termo)) ||
    p.categoria.toLowerCase().includes(termo)
  );

  // Aplica ordenação se houver coluna selecionada
  filtrados = aplicarOrdenacaoEstoque(filtrados);

  const tbody = $('#tabela-estoque tbody');
  const empty = $('#empty-estoque');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacao();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(p => {
    const lucro = p.venda - p.custo;
    const margem = p.venda > 0 ? ((lucro / p.venda) * 100).toFixed(1) : '0,0';
    const lucroFormatado = Money.format(lucro);
    return `
    <tr>
      <td><strong>${escapeHtml(p.nome)}</strong></td>
      <td class="hide-mobile">${escapeHtml(p.codigo || '-')}</td>
      <td class="hide-mobile">${formatCategoriaProduto(p.categoria)}</td>
      <td class="hide-mobile">${formatEstadoProduto(p.estado)}</td>
      <td class="text-right">${p.unico
        ? (Number(p.quantidade) <= 0
          ? '<span class="stock-unico stock-esgotado">Esgotado</span>'
          : '<span class="stock-unico stock-disponivel">Único</span>')
        : p.quantidade}</td>
      <td class="text-right hide-mobile">${Money.format(p.custo)}</td>
      <td class="text-right hide-mobile">${Money.format(p.venda)}</td>
      <td class="text-right hide-mobile">${lucroFormatado} (${margem}%)</td>
      <td>
        <button class="btn btn-secondary btn-sm btn-edit" data-id="${p.id}" title="Editar">✎</button>
        <button class="btn btn-danger btn-sm btn-delete" data-id="${p.id}" title="Excluir">🗑</button>
      </td>
    </tr>
  `;
  }).join('');

  // Event listeners
  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openProdutoModal(parseInt(btn.dataset.id)));
  });
  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteProduto(parseInt(btn.dataset.id)));
  });

  atualizarIndicadoresOrdenacao();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Estoque
 */
export function initEstoqueSort() {
  document.querySelectorAll('#tabela-estoque th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleEstoqueSort(coluna);
      renderEstoque();
    });
  });
}

export async function openProdutoModal(id = null) {
  const form = $('#form-produto');
  form.reset();
  $('#produto-id').value = '';
  $('#modal-produto-title').textContent = id ? 'Editar Produto' : 'Novo Produto';
  $('#produto-unico').checked = false;
  $('#produto-quantidade-field').style.display = '';
  $('#produto-quantidade').required = true;

  // Carrega categorias dinâmicas (hierárquicas com indentação)
  const catSelect = $('#produto-categoria');
  catSelect.innerHTML = '<option value="">Selecione</option>' + Categorias.getOptionsHierarquico();

  if (id) {
    const p = await Produtos.get(id);
    if (!p) return;
    $('#produto-id').value = p.id;
    $('#produto-nome').value = p.nome;
    $('#produto-codigo').value = p.codigo || '';
    $('#produto-categoria').value = p.categoria;
    $('#produto-estado').value = p.estado;
    $('#produto-quantidade').value = p.quantidade;
    $('#produto-unico').checked = !!p.unico;
    $('#produto-quantidade-field').style.display = p.unico ? 'none' : '';
    $('#produto-quantidade').required = !p.unico;
    $('#produto-custo').value = Money.formatInput(p.custo);
    $('#produto-venda').value = Money.formatInput(p.venda);
    $('#produto-obs').value = p.obs || '';
  }

  Modal.open('modal-produto');
}

export async function confirmDeleteProduto(id) {
  const p = await Produtos.get(id);
  if (!p) return;
  Confirm.show(`Excluir "${p.nome}"? Esta ação é irreversível.`, async () => {
    try {
      await Produtos.delete(id);
      renderEstoque();
      renderDashboard();
      Toast.success('Produto excluído');
    } catch (err) {
      Toast.error(err.message);
    }
  });
}