/**
 * Render Dashboard
 */
import { State } from '../core/state.js';
import { Money } from '../utils/index.js';
import { Financeiro } from '../models/index.js';
import { DateUtils } from '../utils/index.js';
import { formatTipoFinanceiro } from '../utils/index.js';
import { escapeHtml } from '../utils/index.js';
import { qs } from '../utils/index.js';
import { Confirm } from './confirm.js';
import { Toast } from './toast.js';

export function renderDashboard() {
  const totalProdutos = State.produtos.reduce((s, p) => s + p.quantidade, 0);
  const valorEstoque = State.produtos.reduce((s, p) => s + p.venda * p.quantidade, 0);
  const { entradas, saidas, saldo } = Financeiro.getResumo();

  const hoje = DateUtils.todayInput();
  const movHoje = State.financeiro.filter(f => f.data === hoje).length;

  qs('#stat-produtos').textContent = totalProdutos;
  qs('#stat-valor-estoque').textContent = Money.format(valorEstoque);
  qs('#stat-total-vendas').textContent = Money.format(entradas);
  qs('#stat-total-compras').textContent = Money.format(saidas);
  qs('#stat-saldo').textContent = Money.format(saldo);
  qs('#stat-saldo').classList.toggle('positive', saldo >= 0);
  qs('#stat-saldo').classList.toggle('negative', saldo < 0);
  qs('#stat-mov-hoje').textContent = movHoje;

  const ultimas = State.financeiro.slice(0, 10);
  const tbody = qs('#tabela-movimentacoes tbody');
  const empty = qs('#empty-movimentacoes');

  if (!ultimas.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = ultimas.map(f => `
    <tr>
      <td>${DateUtils.format(f.data)}</td>
      <td><span class="badge badge-${f.tipo}">${formatTipoFinanceiro(f.tipo)}</span></td>
      <td>${escapeHtml(f.descricao)}</td>
      <td class="text-right ${f.tipo === 'entrada' ? 'text-success' : 'text-danger'}">
        ${f.tipo === 'entrada' ? '+' : '-'}${Money.format(f.valor)}
      </td>
      <td>
        <button class="btn btn-danger btn-sm btn-delete-mov" data-id="${f.id}" title="Excluir movimentação">🗑</button>
      </td>
    </tr>
  `).join('');

  // Event listeners para exclusão individual (ultimas movimentacoes)
  tbody.querySelectorAll('.btn-delete-mov').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteMovimentacao(parseInt(btn.dataset.id)));
  });

  // Botão para apagar todas as movimentações
  const btnDeleteAll = qs('#btn-limpar-historico');
  if (btnDeleteAll) {
    btnDeleteAll.onclick = confirmDeleteAllMovimentacoes;
  }
}

async function confirmDeleteMovimentacao(id) {
  Confirm.show('Excluir esta movimentação financeira?', async () => {
    try {
      await Financeiro.delete(id);
      renderDashboard();
      Toast.success('Movimentação excluída');
    } catch (err) { Toast.error('Erro ao excluir: ' + err.message); }
  });
}

async function confirmDeleteAllMovimentacoes() {
  if (State.financeiro.length === 0) {
    Toast.info('Não há movimentações para excluir');
    return;
  }
  Confirm.show(`Excluir TODAS as ${State.financeiro.length} movimentações financeiras? Esta ação é irreversível.`, async () => {
    try {
      await Financeiro.deleteAll();
      renderDashboard();
      Toast.success('Todas as movimentações foram excluídas');
    } catch (err) { Toast.error('Erro ao excluir: ' + err.message); }
  });
}