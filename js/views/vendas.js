// js/views/vendas.js
import { State } from '../core/state.js';
import { Produtos } from '../models/produtos.js';
import { Vendas } from '../models/vendas.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { $, qs, escapeHtml, formatPagamento } from '../utils/helpers.js';
import { Toast } from '../ui/toast.js';
import { Modal } from '../ui/modal.js';
import { Confirm } from '../ui/confirm.js';
import { renderEstoque } from './estoque.js';
import { renderDashboard } from './dashboard.js';
import { renderFinanceiro } from './financeiro.js';
import { initVendasListeners } from '../ui/render-vendas.js';

// ========================================
// Estado de ordenação da tabela Vendas
// ========================================
let vendasSortColuna = null;
let vendasSortDirecao = 'asc';

// Evita duplicar o listener de formatação de valor a cada abertura do modal
let vendaValorInputListenerAtivo = false;

function toggleVendasSort(coluna) {
  if (vendasSortColuna === coluna) {
    vendasSortDirecao = vendasSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    vendasSortColuna = coluna;
    vendasSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoVendas(lista) {
  if (!vendasSortColuna) return lista;
  return [...lista].sort((a, b) => {
    let va, vb;
    switch (vendasSortColuna) {
      case 'data':
        va = new Date(a.data).getTime();
        vb = new Date(b.data).getTime();
        break;
      case 'itens':
        va = String(a.itens.map(i => Produtos.getNome(i.produtoId)).join(' ')).toLowerCase();
        vb = String(b.itens.map(i => Produtos.getNome(i.produtoId)).join(' ')).toLowerCase();
        break;
      case 'subtotal':
        va = Number(a.subtotal) || 0;
        vb = Number(b.subtotal) || 0;
        break;
      case 'desconto':
        va = Number(a.desconto) || 0;
        vb = Number(b.desconto) || 0;
        break;
      case 'total':
        va = Number(a.total) || 0;
        vb = Number(b.total) || 0;
        break;
      case 'pagamento':
        va = String(formatPagamento(a.pagamento) || '').toLowerCase();
        vb = String(formatPagamento(b.pagamento) || '').toLowerCase();
        break;
      default:
        return 0;
    }
    if (typeof va === 'string') {
      return vendasSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }
    return vendasSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacaoVendas() {
  document.querySelectorAll('#tabela-vendas th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === vendasSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = vendasSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

export function renderVendas() {
  const termo = $('#busca-vendas').value.toLowerCase();
  let filtrados = State.vendas.filter(v => {
    const itensNomes = v.itens.map(i => Produtos.getNome(i.produtoId)).join(' ');
    return itensNomes.toLowerCase().includes(termo) || v.data.includes(termo);
  });

  filtrados = aplicarOrdenacaoVendas(filtrados);

  const tbody = $('#tabela-vendas tbody');
  const empty = $('#empty-vendas');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacaoVendas();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(v => {
    const itensStr = v.itens.map(i => {
      const nome = Produtos.getNome(i.produtoId);
      return `${i.quantidade}x ${nome}`;
    }).join(', ');
    return `
      <tr>
        <td>${DateUtils.format(v.data)}</td>
        <td>${escapeHtml(itensStr)}</td>
        <td class="text-right hide-mobile">${Money.format(v.subtotal)}</td>
        <td class="text-right hide-mobile">${v.desconto ? Money.format(v.desconto) : '-'}</td>
        <td class="text-right"><strong>${Money.format(v.total)}</strong></td>
        <td class="hide-mobile">${escapeHtml(formatPagamento(v.pagamento))}</td>
        <td>
          <button class="btn btn-secondary btn-sm btn-edit" data-id="${v.id}" title="Editar">✎</button>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${v.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openVendaModal(parseInt(btn.dataset.id)));
  });
  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteVenda(parseInt(btn.dataset.id)));
  });

  atualizarIndicadoresOrdenacaoVendas();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Vendas
 */
export function initVendasSort() {
  document.querySelectorAll('#tabela-vendas th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleVendasSort(coluna);
      renderVendas();
    });
  });
}

export async function openVendaModal(id = null) {
  const form = $('#form-venda');
  if (!form) { console.error('form-venda not found'); Toast.error('Erro ao abrir modal'); return; }
  form.reset();
  $('#venda-id').value = '';
  $('#venda-data').value = DateUtils.todayInput();
  $('#venda-desconto').value = '0,00';
  $('#modal-venda-title').textContent = id ? 'Editar Venda' : 'Nova Venda';
  State.vendaItens = [];

  // Se está editando, carrega a venda primeiro para saber quais produtos incluir
  let vendaParaEditar = null;
  if (id) {
    vendaParaEditar = await Vendas.get(id);
    if (!vendaParaEditar) { Toast.error('Venda não encontrada'); return; }
  }

  // Popula select de produtos
  const select = $('#venda-produto');
  const produtosDisponiveis = State.produtos.filter(p => Number(p.quantidade) > 0);
  
  // Se editando, adiciona os produtos da venda mesmo se estoque = 0
  let produtosExtras = [];
  if (vendaParaEditar) {
    for (const item of vendaParaEditar.itens) {
      const produto = State.produtos.find(p => p.id === item.produtoId);
      if (produto && !produtosDisponiveis.some(p => p.id === produto.id)) {
        produtosExtras.push(produto);
      }
    }
  }

  select.innerHTML = '<option value="">Selecione um produto</option>' +
    '<option value="__novo__">+ Cadastrar novo item da venda</option>' +
    [...produtosDisponiveis, ...produtosExtras]
      .map(p => `<option value="${p.id}">${escapeHtml(p.nome)} (Estoque: ${p.quantidade})${produtosExtras.some(e => e.id === p.id) ? ' *' : ''}</option>`)
      .join('');

  // Controla display do campo de novo produto
  $('#venda-novo-produto').style.display = 'none';
  $('#venda-novo-nome').value = '';

  // Inicializa listeners do modal de venda (toggle novo produto, etc.)
  initVendasListeners();

  // Formato automático do valor total (adicionado apenas uma vez para evitar vazamento de listener)
  const valorTotalInput = $('#venda-valor-total');
  if (!vendaValorInputListenerAtivo) {
    valorTotalInput.addEventListener('input', () => {
      let value = valorTotalInput.value;
      value = value.replace(/[^\d,.]/g, '');
      
      if (value && !value.includes(',') && !value.includes('.')) {
        value = value + ',00';
      }
      if (value.includes(',') && !value.includes('.') && !value.split(',')[1].includes('.')) {
        const parts = value.split(',');
        if (parts[1].length === 1) {
          value = value + '0';
        }
      }
      valorTotalInput.value = value;
    });
    vendaValorInputListenerAtivo = true;
  }

  if (id) {
    const venda = vendaParaEditar;
    $('#venda-id').value = venda.id;
    $('#venda-data').value = venda.data;
    $('#venda-pagamento').value = venda.pagamento;
    $('#venda-desconto').value = Money.formatInput(venda.desconto);
    $('#venda-obs').value = venda.obs || '';
    
    // Preenche campos do formulário com dados do item da venda
    const item = venda.itens[0];
    if (item) {
      $('#venda-produto').value = item.produtoId;
      $('#venda-quantidade').value = item.quantidade;
      $('#venda-valor-total').value = Money.formatInput(item.precoUnitario * item.quantidade);
    }
    
    State.vendaItens = venda.itens.map(item => ({
      produtoId: item.produtoId,
      quantidade: item.quantidade,
      precoUnitario: item.precoUnitario,
      desconto: item.desconto
    }));
  }

  updateVendaTotal();
  Modal.open('modal-venda');
}

function renderVendaItens() {
  State.vendaItens = [];
}

function updateVendaItem(idx) {
  const item = State.vendaItens[idx];
  if (!item) return;

  const select = $('#venda-produto');
  item.produtoId = select.value === '__novo__' ? null : parseInt(select.value);
  item.quantidade = parseInt($('#venda-quantidade').value) || 1;
  const valorTotal = Money.parse($('#venda-valor-total').value);
  item.precoUnitario = valorTotal > 0 ? valorTotal / item.quantidade : 0;
  item.desconto = Money.parse($('#venda-desconto').value || 0);

  updateVendaTotal();
}

function removeVendaItem(idx) {
  State.vendaItens.splice(idx, 1);
  if (State.vendaItens.length === 0) {
    State.vendaItens = [];
  }
  updateVendaTotal();
}

function updateVendaTotal() {
  let subtotal = 0;
  for (const item of State.vendaItens) {
    subtotal += item.precoUnitario * item.quantidade;
  }
  const desconto = Money.parse($('#venda-desconto').value);
  const total = subtotal - desconto;
  $('#venda-total-display').textContent = Money.format(total);
}

export async function confirmDeleteVenda(id) {
  Confirm.show('Excluir esta venda? O estoque será revertido e será criado um estorno financeiro.', async () => {
    try {
      await Vendas.delete(id);
      renderVendas();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Venda excluída');
    } catch (err) {
      Toast.error(err.message);
    }
  });
}

// Auto-preenche/atualiza valor de venda do produto selecionado no estoque
function autoFillVendaTotal(forceRecalc = false) {
  const select = $('#venda-produto');
  const valorTotalInput = $('#venda-valor-total');
  const quantidadeInput = $('#venda-quantidade');
  if (!select || select.value === '' || select.value === '__novo__') return;
  
  const produto = State.produtos.find(p => p.id === parseInt(select.value));
  if (produto && produto.venda && produto.venda > 0) {
    const qtd = parseInt(quantidadeInput.value) || 1;
    const valorTotal = produto.venda * qtd;
    const valorFormatado = Money.formatInput(valorTotal);
    
    const valorAtual = Money.parse(valorTotalInput.value);
    const podeAtualizar = forceRecalc || valorTotalInput.value.trim() === '' || valorAtual === 0 || Math.abs(valorAtual - valorTotal) < 0.01;
    
    if (podeAtualizar) {
      valorTotalInput.value = valorFormatado;
      updateVendaTotal();
      return true;
    }
  }
  return false;
}

// Mantém o total da venda sincronizado quando o app.js dispara
// o evento após alterar desconto/valor total.
window.addEventListener('venda-update-total', updateVendaTotal);