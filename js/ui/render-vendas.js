/**
 * Render Vendas - UI simplificada estilo Compras
 */
import { State } from '../core/state.js';
import { Vendas } from '../models/index.js';
import { Produtos, Categorias } from '../models/index.js';
import { Money } from '../utils/index.js';
import { DateUtils } from '../utils/index.js';
import { escapeHtml } from '../utils/index.js';
import { qs, $ } from '../utils/index.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { Confirm } from './confirm.js';
import { renderEstoque } from './render-estoque.js';
import { renderDashboard } from './render-dashboard.js';
import { renderFinanceiro } from './render-financeiro.js';
import { confirmDeleteVenda } from '../views/vendas.js';

export function renderVendas() {
  const termo = $('busca-vendas').value.toLowerCase();
  const filtrados = State.vendas.filter(v => {
    const itensNomes = v.itens.map(i => Produtos.getNome(i.produtoId)).join(' ');
    return itensNomes.toLowerCase().includes(termo) || v.data.includes(termo);
  });

  const tbody = qs('#tabela-vendas tbody');
  const empty = qs('#empty-vendas');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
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
        <td class="hide-mobile">${escapeHtml(v.pagamento)}</td>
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
}

export async function openVendaModal(id = null) {
  const form = $('form-venda');
  if (!form) { Toast.error('Erro ao abrir modal'); return; }
  form.reset();
  $('venda-id').value = '';
  $('venda-data').value = DateUtils.todayInput();
  $('venda-desconto').value = '0,00';
  $('venda-valor-total').value = '';
  $('venda-quantidade').value = 1;
  $('modal-venda-title').textContent = id ? 'Editar Venda' : 'Nova Venda';

  // Preenche select de produtos
  const select = $('venda-produto');
  select.innerHTML = '<option value="">Selecione um produto</option>' +
    State.produtos.filter(p => p.quantidade > 0).map(p =>
      `<option value="${p.id}">${escapeHtml(p.nome)} (Est: ${p.quantidade})</option>`
    ).join('') +
    '<option value="__novo__">+ Cadastrar novo item da venda</option>';
  $('venda-novo-produto').style.display = 'none';
  $('venda-novo-nome').value = '';

  if (id) {
    const venda = await Vendas.get(id);
    if (!venda) { Toast.error('Venda não encontrada'); return; }
    $('venda-id').value = venda.id;
    $('venda-data').value = venda.data;
    $('venda-pagamento').value = venda.pagamento;
    $('venda-desconto').value = Money.formatInput(venda.desconto);
    $('venda-obs').value = venda.obs || '';

    // Para edição, assume primeiro item (compatibilidade com venda antiga multi-item)
    if (venda.itens.length > 0) {
      const item = venda.itens[0];
      $('venda-produto').value = item.produtoId;
      $('venda-quantidade').value = item.quantidade;
      $('venda-valor-total').value = Money.formatInput(item.precoUnitario * item.quantidade);
      updateValorUnitario();
    }
  }

  Modal.open('modal-venda');
}

function updateValorUnitario() {
  const qtd = parseInt($('venda-quantidade').value) || 1;
  const total = Money.parse($('venda-valor-total').value);
  if (qtd > 0 && total > 0) {
    const unitario = total / qtd;
    // Valor unitário calculado mas não mais exibido na interface
    $('venda-valor-unitario').textContent = 'Valor unitário: R$ 0,00';
  } else {
    $('venda-valor-unitario').textContent = 'Valor unitário: R$ 0,00';
  }
  updateTotalDisplay();
}

function updateTotalDisplay() {
  const total = Money.parse($('venda-valor-total').value);
  const desconto = Money.parse($('venda-desconto').value);
  const final = total - desconto;
  $('venda-total-display').textContent = Money.format(final);
}

export function initVendasListeners() {
  // Toggle novo produto
  $('venda-produto').addEventListener('change', () => {
    const select = $('venda-produto');
    $('venda-novo-produto').style.display = select.value === '__novo__' ? 'block' : 'none';

    // Preenche valor de venda do produto selecionado
    if (select.value && select.value !== '__novo__') {
      const produtoId = parseInt(select.value);
      const produto = State.produtos.find(p => p.id === produtoId);
      if (produto && produto.venda > 0) {
        const qtd = parseInt($('venda-quantidade').value) || 1;
        const total = produto.venda * qtd;
        $('venda-valor-total').value = Money.formatInput(total);
        updateValorUnitario();
      }
    }
  });

  // Auto-calcula valor unitário
  $('venda-quantidade').addEventListener('input', () => {
    // Se há produto selecionado com preço de venda, recalcula o total
    const select = $('venda-produto');
    if (select.value && select.value !== '__novo__') {
      const produtoId = parseInt(select.value);
      const produto = State.produtos.find(p => p.id === produtoId);
      if (produto && produto.venda > 0) {
        const qtd = parseInt($('venda-quantidade').value) || 1;
        const total = produto.venda * qtd;
        $('venda-valor-total').value = Money.formatInput(total);
      }
    }
    updateValorUnitario();
  });
  $('venda-valor-total').addEventListener('input', updateValorUnitario);

  // Atualiza total ao mudar desconto
  $('venda-desconto').addEventListener('input', updateTotalDisplay);

  $('btn-nova-venda').addEventListener('click', () => openVendaModal());

}

