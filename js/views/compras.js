// js/views/compras.js
import { State } from '../core/state.js';
import { Produtos } from '../models/produtos.js';
import { Compras } from '../models/compras.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { $, qs, escapeHtml, formatPagamento, formatCategoriaProduto } from '../utils/helpers.js';
import { Toast } from '../ui/toast.js';
import { Modal } from '../ui/modal.js';
import { Confirm } from '../ui/confirm.js';
import { renderEstoque } from './estoque.js';
import { renderDashboard } from './dashboard.js';
import { renderFinanceiro } from './financeiro.js';
import { initComprasListeners } from '../ui/render-compras.js';

// ========================================
// Estado de ordenação da tabela Compras
// ========================================
let comprasSortColuna = null;
let comprasSortDirecao = 'asc';

function toggleComprasSort(coluna) {
  if (comprasSortColuna === coluna) {
    comprasSortDirecao = comprasSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    comprasSortColuna = coluna;
    comprasSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoCompras(lista) {
  if (!comprasSortColuna) return lista;
  return [...lista].sort((a, b) => {
    let va, vb;
    switch (comprasSortColuna) {
      case 'data':
        va = new Date(a.data).getTime();
        vb = new Date(b.data).getTime();
        break;
      case 'produto':
        va = String(Produtos.getNome(a.produtoId) || '').toLowerCase();
        vb = String(Produtos.getNome(b.produtoId) || '').toLowerCase();
        break;
      case 'quantidade':
        va = Number(a.quantidade) || 0;
        vb = Number(b.quantidade) || 0;
        break;
      case 'valorTotal':
        va = Number(a.valorTotal) || 0;
        vb = Number(b.valorTotal) || 0;
        break;
      case 'fornecedor':
        va = String(a.fornecedor || '').toLowerCase();
        vb = String(b.fornecedor || '').toLowerCase();
        break;
      case 'pagamento':
        va = String(formatPagamento(a.pagamento) || '').toLowerCase();
        vb = String(formatPagamento(b.pagamento) || '').toLowerCase();
        break;
      default:
        return 0;
    }
    if (typeof va === 'string') {
      return comprasSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }
    return comprasSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacaoCompras() {
  document.querySelectorAll('#tabela-compras th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === comprasSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = comprasSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

export function renderCompras() {
  const termo = $('#busca-compras').value.toLowerCase();
  let filtrados = State.compras.filter(c => {
    const prod = Produtos.getNome(c.produtoId);
    return prod.toLowerCase().includes(termo) ||
           (c.fornecedor && c.fornecedor.toLowerCase().includes(termo)) ||
           c.data.includes(termo);
  });

  filtrados = aplicarOrdenacaoCompras(filtrados);

  const tbody = $('#tabela-compras tbody');
  const empty = $('#empty-compras');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacaoCompras();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(c => {
    const prod = Produtos.getNome(c.produtoId);
    return `
      <tr>
        <td>${DateUtils.format(c.data)}</td>
        <td>${escapeHtml(prod)}</td>
        <td>${c.quantidade}</td>
        <td class="text-right">${Money.format(c.valorTotal)}</td>
        <td class="hide-mobile">${escapeHtml(c.fornecedor || '-')}</td>
        <td class="hide-mobile">${escapeHtml(formatPagamento(c.pagamento))}</td>
        <td>
          <button class="btn btn-secondary btn-sm btn-edit" data-id="${c.id}" title="Editar">✎</button>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${c.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteCompra(parseInt(btn.dataset.id)));
  });
  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditarCompraModal(parseInt(btn.dataset.id)));
  });

  atualizarIndicadoresOrdenacaoCompras();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Compras
 */
export function initComprasSort() {
  document.querySelectorAll('#tabela-compras th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleComprasSort(coluna);
      renderCompras();
    });
  });
}

export function openEditarCompraModal(id) {
  const compra = State.compras.find(c => c.id === id);
  if (!compra) { Toast.error('Compra não encontrada'); return; }

  const form = $('#form-compra');
  form.reset();

  // Recarrega os produtos do estoque antes de selecionar o produto da compra
  const select = $('#compra-produto');
  select.innerHTML = '<option value="">Selecione um produto</option>' +
    '<option value="__novo__">+ Cadastrar novo item da compra</option>' +
    State.produtos.map(p => `<option value="${p.id}">${escapeHtml(p.nome)} (Estoque: ${p.quantidade})</option>`).join('');

  $('#compra-id').value = compra.id;
  $('#compra-data').value = compra.data;
  $('#compra-produto').value = String(compra.produtoId);
  $('#compra-quantidade').value = compra.quantidade;
  $('#compra-valor-total').value = Money.formatInput(compra.valorTotal);
  $('#compra-fornecedor').value = compra.fornecedor || '';
  $('#compra-pagamento').value = compra.pagamento;
  $('#compra-obs').value = compra.obs || '';
  // Manter categoria como não obrigatória ao editar se não for produto novo
  $('#compra-nova-categoria').required = false;

  // Se o produto for existente (não __novo__), selecioná-lo no select
  if (compra.produtoId && compra.produtoId !== '__novo__') {
    // O produto já foi selecionado acima via value
  }

  Modal.open('modal-compra');
  $('#modal-compra-title').textContent = 'Editar Compra';
}

export async function openCompraModal() {
  const form = $('#form-compra');
  form.reset();
  $('#compra-id').value = '';
  $('#compra-data').value = DateUtils.todayInput();
  $('#modal-compra-title').textContent = 'Nova Compra';

  // Popula select de produtos
  const select = $('#compra-produto');
  select.innerHTML = '<option value="">Selecione um produto</option>' +
    '<option value="__novo__">+ Cadastrar novo item da compra</option>' +
    State.produtos.map(p => `<option value="${p.id}">${escapeHtml(p.nome)} (Estoque: ${p.quantidade})</option>`).join('');

  // Controla display do campo de novo produto
  $('#compra-novo-produto').style.display = 'none';
  $('#compra-novo-nome').value = '';
  // A categoria só é obrigatória quando um produto novo é selecionado.
  $('#compra-nova-categoria').required = false;

  // Inicializa listeners do modal de compra (toggle novo produto, etc.)
  initComprasListeners();

  Modal.open('modal-compra');
}

export async function confirmDeleteCompra(id) {
  Confirm.show('Excluir esta compra? O estoque será revertido e será criado um estorno financeiro.', async () => {
    try {
      await Compras.delete(id);
      renderCompras();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Compra excluída');
    } catch (err) {
      Toast.error(err.message);
    }
  });
}

// Função auxiliar para cadastrar novo produto no momento da compra
export async function handleNovoProdutoCompra() {
  const novoNome = $('#compra-novo-nome').value.trim();
  const novaCategoria = $('#compra-nova-categoria').value;
  if (!novoNome) { Toast.error('Informe o nome do produto'); return; }
  if (!novaCategoria) { Toast.error('Selecione uma categoria'); return; }
  
  try {
    // Cria novo produto no estoque
    const novoProduto = {
      nome: novoNome,
      categoria: novaCategoria,
      estado: 'ativo',
      quantidade: 0,
      compra: 0,
      venda: 0
    };
    const produtoCriado = await Produtos.save(novoProduto);
    const id = produtoCriado.id;
    if (!id || !Number.isFinite(Number(id))) {
      throw new Error('Não foi possível obter o ID do novo produto');
    }
    await Produtos.loadAll();
    
    // Atualiza o select para incluir o novo produto
    const select = $('#compra-produto');
    const existingOption = select.querySelector(`option[value="__novo__"]`);
    if (existingOption) select.removeChild(existingOption);
    
    const newOption = document.createElement('option');
    newOption.value = id;
    newOption.textContent = escapeHtml(novoNome) + ' (Novo)';
    select.appendChild(newOption);
    
    // Seleciona o novo produto automaticamente
    select.value = id;
    $('#compra-novo-produto').style.display = 'none';
    
    Toast.success('Produto "' + novoNome + '" cadastrado e selecionado');
  } catch (err) {
    Toast.error('Erro ao cadastrar produto: ' + err.message);
  }
}