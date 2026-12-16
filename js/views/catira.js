// js/views/catira.js
import { State } from '../core/state.js';
import { Produtos } from '../models/produtos.js';
import { Catiras } from '../models/catiras.js';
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
// Estado de ordenação da tabela Catira
// ========================================
let catiraSortColuna = null;
let catiraSortDirecao = 'asc';

// Evita duplicar o listener de custo a cada abertura do modal
let catiraEntregueListenerAtivo = false;

function toggleCatiraSort(coluna) {
  if (catiraSortColuna === coluna) {
    catiraSortDirecao = catiraSortDirecao === 'asc' ? 'desc' : 'asc';
  } else {
    catiraSortColuna = coluna;
    catiraSortDirecao = 'asc';
  }
}

function aplicarOrdenacaoCatira(lista) {
  if (!catiraSortColuna) return lista;
  return [...lista].sort((a, b) => {
    let va, vb;
    switch (catiraSortColuna) {
      case 'data':
        va = new Date(a.data).getTime();
        vb = new Date(b.data).getTime();
        break;
      case 'entregue':
        va = String(Produtos.getNome(a.entregueId) || '').toLowerCase();
        vb = String(Produtos.getNome(b.entregueId) || '').toLowerCase();
        break;
      case 'recebido':
        va = String(Produtos.getNome(a.recebidoId) || '').toLowerCase();
        vb = String(Produtos.getNome(b.recebidoId) || '').toLowerCase();
        break;
      case 'dinheiro':
        va = Number(a.dinheiro) || 0;
        vb = Number(b.dinheiro) || 0;
        break;
      default:
        return 0;
    }
    if (typeof va === 'string') {
      return catiraSortDirecao === 'asc'
        ? va.localeCompare(vb)
        : vb.localeCompare(va);
    }
    return catiraSortDirecao === 'asc' ? va - vb : vb - va;
  });
}

function atualizarIndicadoresOrdenacaoCatira() {
  document.querySelectorAll('#tabela-catira th[data-sort]').forEach(th => {
    const col = th.dataset.sort;
    const indicator = th.querySelector('.sort-indicator');
    if (col === catiraSortColuna) {
      th.classList.add('sort-active');
      indicator.textContent = catiraSortDirecao === 'asc' ? ' ▲' : ' ▼';
    } else {
      th.classList.remove('sort-active');
      indicator.textContent = '';
    }
  });
}

export function renderCatira() {
  const termo = $('#busca-catira').value.toLowerCase();
  let filtrados = State.catiras.filter(c => {
    const entregue = Produtos.getNome(c.entregueId);
    const recebido = Produtos.getNome(c.recebidoId);
    return entregue.toLowerCase().includes(termo) ||
           recebido.toLowerCase().includes(termo) ||
           c.data.includes(termo);
  });

  filtrados = aplicarOrdenacaoCatira(filtrados);

  const tbody = $('#tabela-catira tbody');
  const empty = $('#empty-catira');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    atualizarIndicadoresOrdenacaoCatira();
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(c => {
    const entregue = Produtos.getNome(c.entregueId);
    const recebido = Produtos.getNome(c.recebidoId);
    
    // Normalizar c.dinheiro
    let dinheiroRaw = c.dinheiro !== undefined && c.dinheiro !== null ? c.dinheiro : 0;
    if (typeof dinheiroRaw === 'string') {
      dinheiroRaw = dinheiroRaw.replace(',', '.');
    }
    const dinheiroValue = (Number(dinheiroRaw) || 0);
    if (isNaN(dinheiroValue)) dinheiroValue = 0;
    
    const dinheiroClass = dinheiroValue > 0 ? 'text-success' : (dinheiroValue < 0 ? 'text-danger' : '');
    const dinheiroSign = dinheiroValue > 0 ? '+' : (dinheiroValue < 0 ? '-' : '');
    
    return `
      <tr>
        <td>${DateUtils.format(c.data)}</td>
        <td>${escapeHtml(entregue)}</td>
        <td>${escapeHtml(recebido)}</td>
        <td class="text-right ${dinheiroClass}">${dinheiroSign}${Money.format(Math.abs(dinheiroValue))}</td>
        <td>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${c.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteCatira(parseInt(btn.dataset.id)));
  });

  atualizarIndicadoresOrdenacaoCatira();
}

/**
 * Inicializa os listeners de ordenação nos cabeçalhos da tabela Catira
 */
export function initCatiraSort() {
  document.querySelectorAll('#tabela-catira th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const coluna = th.dataset.sort;
      toggleCatiraSort(coluna);
      renderCatira();
    });
  });
}

export function openCatiraModal() {
  const form = $('#form-catira');
  form.reset();
  $('#catira-id').value = '';
  $('#catira-data').value = DateUtils.todayInput();
  $('#catira-dinheiro').value = '0,00';
  $('#modal-catira-title').textContent = 'Nova Catira';

  // Select "Produto Entregue" com lista de produtos do estoque
  const opts = State.produtos.filter(p => p.quantidade > 0).map(p =>
    `<option value="${p.id}">${escapeHtml(p.nome)} (Est: ${p.quantidade})</option>`
  ).join('');

  $('#catira-entregue').innerHTML = '<option value="">Selecione</option>' + opts;

  // Evento: ao mudar o produto entregue, pegar valor de custo do produto
  // (adicionado apenas uma vez para evitar vazamento de listener)
  if (!catiraEntregueListenerAtivo) {
    $('#catira-entregue').addEventListener('change', function() {
      const prodId = parseInt(this.value);
      const produto = State.produtos.find(p => p.id === prodId);
      if (produto && produto.custo >= 0) {
        $('#catira-valor-entregue').value = Money.format(produto.custo);
      } else {
        $('#catira-valor-entregue').value = '0';
      }
    });
    catiraEntregueListenerAtivo = true;
  }

  // Campo "Produto Recebido" agora é APENAS um input de texto
  $('#catira-recebido').value = '';

  Modal.open('modal-catira');
}

export async function confirmDeleteCatira(id) {
  Confirm.show('Excluir esta catira? O estoque será revertido.', async () => {
    try {
      await Catiras.delete(id);
      renderCatira();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Catira excluída');
    } catch (err) {
      Toast.error(err.message);
    }
  });
}