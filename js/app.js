// js/app.js - Ponto de entrada principal (Modular)
// Substitui o antigo app.js monolítico

import { State } from './core/state.js';
import { DB } from './database/db.js';
import { Money } from './utils/money.js';
import { DateUtils } from './utils/date-utils.js';
import { Toast } from './ui/toast.js';
import { Modal } from './ui/modal.js';
import { Confirm } from './ui/confirm.js';
import { initTheme, setTheme, toggleMode } from './ui/theme.js';
import { initNavigation, switchView, renderCurrentView } from './ui/navigation.js';
import { $, qs, escapeHtml, formatPagamento, formatTipoFinanceiro, formatCategoriaProduto, formatEstadoProduto, initQuantityControls, initDeleteMovDelegation, initEstornoDelegation } from './utils/helpers.js';

// Models
import { Produtos } from './models/produtos.js';
import { Compras } from './models/compras.js';
import { Vendas } from './models/vendas.js';
import { Catiras } from './models/catiras.js';
import { Rolos } from './models/rolos.js';
import { Financeiro } from './models/financeiro.js';
import { Categorias } from './models/categorias.js';

// Views
import { renderDashboard } from './views/dashboard.js';
import { renderEstoque, openProdutoModal, confirmDeleteProduto, initEstoqueSort } from './views/estoque.js';
import { renderCompras, openCompraModal, openEditarCompraModal, confirmDeleteCompra, handleNovoProdutoCompra, initComprasSort } from './views/compras.js';
import { renderVendas, openVendaModal, confirmDeleteVenda, initVendasSort } from './views/vendas.js';
import { renderCatira, openCatiraModal, confirmDeleteCatira, initCatiraSort } from './views/catira.js';
import { renderRolos, openRoloModal, confirmDeleteRolo, initRolosSort } from './views/rolos.js';
import { renderFinanceiro, openFinanceiroModal, renderBackup, initFinanceiroSort } from './views/financeiro.js';
import { exportarBackup, importarBackup, resetSistema } from './views/backup.js';

// Re-exportar funções para uso global (window) onde necessário
// Estes são necessários para delegação de eventos e callbacks inline
window.Confirm = Confirm;
window.Modal = Modal;
window.Toast = Toast;
window.State = State;
window.DB = DB;
window.Money = Money;
window.DateUtils = DateUtils;
window.Produtos = Produtos;
window.Compras = Compras;
window.Vendas = Vendas;
window.Catiras = Catiras;
window.Rolos = Rolos;
window.Financeiro = Financeiro;
window.Categorias = Categorias;
window.renderDashboard = renderDashboard;
window.renderEstoque = renderEstoque;
window.renderCompras = renderCompras;
window.renderVendas = renderVendas;
window.renderCatira = renderCatira;
window.renderRolos = renderRolos;
window.renderFinanceiro = renderFinanceiro;
window.renderBackup = renderBackup;
window.openProdutoModal = openProdutoModal;
window.confirmDeleteProduto = confirmDeleteProduto;
window.openCompraModal = openCompraModal;
window.openEditarCompraModal = openEditarCompraModal;
window.confirmDeleteCompra = confirmDeleteCompra;
window.handleNovoProdutoCompra = handleNovoProdutoCompra;
window.openVendaModal = openVendaModal;
window.confirmDeleteVenda = confirmDeleteVenda;
window.openCatiraModal = openCatiraModal;
window.confirmDeleteCatira = confirmDeleteCatira;
window.openRoloModal = openRoloModal;
window.confirmDeleteRolo = confirmDeleteRolo;
window.openFinanceiroModal = openFinanceiroModal;
window.exportarBackup = exportarBackup;
window.importarBackup = importarBackup;
window.resetSistema = resetSistema;
window.formatPagamento = formatPagamento;
window.formatTipoFinanceiro = formatTipoFinanceiro;
window.formatCategoriaProduto = formatCategoriaProduto;
window.formatEstadoProduto = formatEstadoProduto;
window.escapeHtml = escapeHtml;
window.$ = $;
window.qs = qs;
window.initTheme = initTheme;
window.setTheme = setTheme;
window.toggleMode = toggleMode;
window.switchView = switchView;

// Função para confirmar exclusão de movimentação (necessária para delegação)
window.confirmDeleteMovimentacao = async function confirmDeleteMovimentacao(id, fromFinanceiroTab = false) {
  const numericId = typeof id === 'number' ? id : (typeof id === 'string' ? parseInt(id) : null);
  if (numericId === null || isNaN(numericId)) {
    Toast.error('ID inválido para exclusão');
    return;
  }

  const mov = State.financeiro.find(f => f.id === numericId || String(f.id) === String(numericId));
  const origem = mov ? mov.origem : null;

  if (!origem) {
    Toast.error('Movimentação não encontrada');
    return;
  }

  if (origem === 'estorno') {
    Confirm.show('Excluir este estorno? O registro financeiro será removido permanentemente.', async () => {
      await DB.delete('financeiro', numericId);
      await Financeiro.loadAll();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Estorno excluído');
    });
    return;
  }

  const confirmMsg = fromFinanceiroTab
    ? `Excluir esta ${origem}? O estoque será ajustado e a movimentação será removida da aba correspondente.`
    : `Excluir esta ${origem}?`;

  Confirm.show(confirmMsg, async () => {
    try {
      let origemId = mov ? mov.origemId : null;
      
      if (origem === 'venda' && origemId) {
        const vendaDoBD = await DB.get('vendas', origemId);
        if (vendaDoBD) {
          for (const item of vendaDoBD.itens) {
            await Produtos.adjustStock(item.produtoId, item.quantidade, { estorno: true });
          }
        }
        await DB.delete('vendas', origemId);
      } else if (origem === 'compra' && origemId) {
        const compraDoBD = await DB.get('compras', origemId);
        if (compraDoBD) {
          await Produtos.adjustStock(compraDoBD.produtoId, -compraDoBD.quantidade, { estorno: true });
        }
        await DB.delete('compras', origemId);
      } else if (origem === 'catira' && origemId) {
        const catiraDoBD = await DB.get('catiras', origemId);
        if (catiraDoBD) {
          if (catiraDoBD.entregueId) {
            const prodEntregue = await Produtos.get(parseInt(catiraDoBD.entregueId));
            if (prodEntregue) await Produtos.adjustStock(parseInt(catiraDoBD.entregueId), 1, { estorno: true });
          }
          if (catiraDoBD.recebidoId) {
            const prodRecebido = await Produtos.get(parseInt(catiraDoBD.recebidoId));
            if (prodRecebido && (Number(prodRecebido.quantidade) || 0) > 0) {
              await Produtos.adjustStock(parseInt(catiraDoBD.recebidoId), -1, { estorno: true });
            }
          }
        }
        await DB.delete('catiras', origemId);
      } else if (origem === 'rolo' && origemId) {
        const roloDoBD = await DB.get('rolos', origemId);
        if (roloDoBD) {
          for (const item of roloDoBD.entregues) {
            await Produtos.adjustStock(item.produtoId, item.quantidade, { estorno: true });
          }
          for (const item of roloDoBD.recebidos) {
            await Produtos.adjustStock(item.produtoId, -item.quantidade, { estorno: true });
          }
        }
        await DB.delete('rolos', origemId);
      }

      await DB.delete('financeiro', numericId);
      await Financeiro.loadAll();
      await Vendas.loadAll();
      await Compras.loadAll();
      await Catiras.loadAll();
      await Rolos.loadAll();

      renderDashboard();
      renderFinanceiro();
      
      if (origem === 'venda') renderVendas();
      else if (origem === 'compra') renderCompras();
      else if (origem === 'catira') renderCatira();
      else if (origem === 'rolo') renderRolos();
      
      Toast.success(`${origem === 'venda' ? 'Venda' : origem.charAt(0).toUpperCase() + origem} excluída`);
    } catch (err) {
      console.error('Erro ao excluir movimentação:', err);
      Toast.error('Erro ao excluir: ' + err.message);
    }
  });
};

async function confirmDeleteAllMovimentacoes() {
  if (State.financeiro.length === 0) {
    Toast.info('Não há movimentações para excluir');
    return;
  }
  Confirm.show(`⚠️ Isso apagará TODAS as ${State.financeiro.length} movimentações financeiras (vendas, compras, catiras, rolos, entradas/saídas manuais). Os estoques NÃO serão alterados. Tem certeza?`, async () => {
    try {
      await Financeiro.clear();
      State.financeiro = [];
      renderDashboard();
      renderFinanceiro();
      Toast.success('Histórico financeiro limpo');
    } catch (err) { Toast.error('Erro ao limpar histórico: ' + err.message); }
  });
}

// Badge styles inline (mantido do original)
const styleBadge = document.createElement('style');
styleBadge.textContent = `
  .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; }
  .badge-entrada { background: var(--success); color: var(--bg-primary); }
  .badge-saida { background: var(--danger); color: white; }
  .badge-despesa { background: var(--warning); color: var(--bg-primary); }
  .badge-receita { background: var(--accent); color: var(--bg-primary); }
  .badge-venda { background: var(--success); color: var(--bg-primary); }
  .badge-compra { background: var(--danger); color: white; }
  .badge-catira { background: var(--accent); color: var(--bg-primary); }
  .badge-rolo { background: #6b8cff; color: white; }
  .badge-estorno { background: var(--text-muted); color: var(--text-primary); }
`;
document.head.appendChild(styleBadge);

const styleMargem = document.createElement('style');
styleMargem.textContent = `
  .btn-margem.active, .btn-margem.selecionado {
    background: var(--accent);
    color: var(--bg-primary);
    border-color: var(--accent);
    font-weight: 700;
    box-shadow: 0 0 0 2px rgba(255,255,255,.2);
  }
`;
document.head.appendChild(styleMargem);

// ========================================
// Carregamento de Dados
// ========================================
async function loadAllData() {
  await Promise.all([
    Produtos.loadAll(),
    Compras.loadAll(),
    Vendas.loadAll(),
    Catiras.loadAll(),
    Rolos.loadAll(),
    Financeiro.loadAll(),
    Categorias.loadAll(),
  ]);
}

// ========================================
// Renderização Global
// ========================================
function renderAll() {
  renderDashboard();
  renderEstoque();
  renderCompras();
  renderVendas();
  renderCatira();
  renderRolos();
  renderFinanceiro();
  renderBackup();
}

// ========================================
// Setup Event Listeners
// ========================================
function setupEventListeners() {
  // 1. Controles de quantidade (+/−)
  initQuantityControls();

  // 2. Delegação única para excluir movimentações (Dashboard e Financeiro)
  initDeleteMovDelegation();

  // 3. Delegação única para estornar movimentações
  initEstornoDelegation();

  // 4. Produtos
  $('#form-produto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      id: $('#produto-id').value || null,
      nome: $('#produto-nome').value.trim(),
      codigo: $('#produto-codigo').value.trim() || null,
      categoria: $('#produto-categoria').value,
      estado: $('#produto-estado').value,
      quantidade: $('#produto-quantidade').value,
      custo: $('#produto-custo').value,
      venda: $('#produto-venda').value,
      obs: $('#produto-obs').value.trim(),
      unico: $('#produto-unico').checked
    };
    if (!data.nome) { 
      $('#produto-nome').setCustomValidity('Informe o nome do produto.'); 
      $('#produto-nome').reportValidity(); 
      $('#produto-nome').focus(); 
      setTimeout(() => $('#produto-nome').setCustomValidity(''), 3000); 
      return; 
    }
    if (!data.categoria) { 
      $('#produto-categoria').setCustomValidity('Selecione uma categoria.'); 
      $('#produto-categoria').reportValidity(); 
      $('#produto-categoria').focus(); 
      setTimeout(() => $('#produto-categoria').setCustomValidity(''), 3000); 
      return; 
    }
    if (!data.estado) { 
      $('#produto-estado').setCustomValidity('Selecione o estado do produto.'); 
      $('#produto-estado').reportValidity(); 
      $('#produto-estado').focus(); 
      setTimeout(() => $('#produto-estado').setCustomValidity(''), 3000); 
      return; 
    }
    if (Money.parse(data.custo) < 0) { Toast.error('Custo não pode ser negativo'); return; }
    if (Money.parse(data.venda) < 0) { Toast.error('Preço de venda não pode ser negativo'); return; }
    try {
      await Produtos.save(data);
      Modal.close('modal-produto');
      renderEstoque();
      renderDashboard();
      Toast.success(data.id ? 'Produto atualizado' : 'Produto criado');
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-novo-produto').addEventListener('click', () => openProdutoModal());
  $('#busca-estoque').addEventListener('input', renderEstoque);
  initEstoqueSort();
  initComprasSort();
  initVendasSort();
  initCatiraSort();
  initRolosSort();
  initFinanceiroSort();

  // Item único: a quantidade é sempre 1 até ser vendido
  $('#produto-unico').addEventListener('change', function() {
    const isUnico = this.checked;
    $('#produto-quantidade-field').style.display = isUnico ? 'none' : '';
    $('#produto-quantidade').required = !isUnico;
    if (isUnico) $('#produto-quantidade').value = 1;
  });

  // 5. Compras
  $('#compra-produto').addEventListener('change', () => {
    $('#compra-novo-produto').style.display = $('#compra-produto').value === '__novo__' ? 'block' : 'none';
    $('#compra-nova-categoria').required = $('#compra-produto').value === '__novo__';
  });

  $('#form-compra').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if ($('#compra-produto').value === '__novo__') {
      await handleNovoProdutoCompra();
    }
    
    const data = {
      id: $('#compra-id').value || null,
      produtoId: $('#compra-produto').value,
      quantidade: $('#compra-quantidade').value,
      valorTotal: $('#compra-valor-total').value,
      data: $('#compra-data').value,
      fornecedor: $('#compra-fornecedor').value.trim(),
      pagamento: $('#compra-pagamento').value,
      obs: $('#compra-obs').value.trim()
    };
    if (!data.produtoId) { Toast.error('Selecione um produto'); return; }
    if (parseInt(data.quantidade) < 1) { Toast.error('Quantidade deve ser >= 1'); return; }
    if (Money.parse(data.valorTotal) <= 0) { Toast.error('Valor total deve ser > 0'); return; }
    if (!data.data) { Toast.error('Data é obrigatória'); return; }
    try {
      await Compras.save(data);
      Modal.close('modal-compra');
      renderCompras();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Compra registrada');
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-nova-compra').addEventListener('click', openCompraModal);
  $('#busca-compras').addEventListener('input', renderCompras);

  // 6. Vendas
  $('#venda-desconto').addEventListener('input', () => {
    // updateVendaTotal precisa ser acessível - definido localmente na view
    // Como exportamos openVendaModal, precisamos de uma forma de acessar updateVendaTotal
    // Para simplicidade, disparar evento customizado
    window.dispatchEvent(new CustomEvent('venda-update-total'));
  });
  
  // Auto-preenche/atualiza valor de venda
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
        // Dispara atualização do total display
        window.dispatchEvent(new CustomEvent('venda-update-total'));
        return true;
      }
    }
    return false;
  }

  $('#venda-produto').addEventListener('change', () => autoFillVendaTotal(false));
  $('#venda-quantidade').addEventListener('input', () => autoFillVendaTotal(true));

  State.vendaItens = [];

  $('#form-venda').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const isEditando = $('#venda-id').value !== '';
    if (!isEditando) {
      autoFillVendaTotal();
    }
    
    const produtoId = $('#venda-produto').value;
    const quantidade = $('#venda-quantidade').value;
    let valorTotal = $('#venda-valor-total').value;
    const desconto = $('#venda-desconto').value;
    
    if (!produtoId || produtoId === '__novo__') { Toast.error('Selecione um produto válido'); return; }
    if (parseInt(quantidade) < 1) { Toast.error('Quantidade deve ser >= 1'); return; }
    if (!$('#venda-data').value) { Toast.error('Data é obrigatória'); return; }
    
    if (Money.parse(valorTotal) <= 0) {
      const produto = State.produtos.find(p => p.id === parseInt(produtoId));
      if (produto && produto.venda && produto.venda > 0) {
        const qtd = parseInt(quantidade) || 1;
        valorTotal = Money.formatInput(produto.venda * qtd);
        $('#venda-valor-total').value = valorTotal;
        window.dispatchEvent(new CustomEvent('venda-update-total'));
      } else {
        Toast.error('Informe o valor total ou cadastre preço de venda no produto');
        return;
      }
    }
    
    if (produtoId === '__novo__') {
      const novoNome = $('#venda-novo-nome').value.trim();
      if (!novoNome) { Toast.error('Informe o nome do produto'); return; }
      const produtoSimplificado = {
        nome: novoNome,
        codigo: null,
        categoria: 'Eletricos',
        estado: 'ativo',
        quantidade: 1,
        compra: 0,
        venda: Money.parse(valorTotal)
      };
      try {
        await Produtos.save(produtoSimplificado);
        await Produtos.loadAll();
      } catch (err) {
        Toast.error('Erro ao cadastrar produto: ' + err.message);
        return;
      }
    }
    
    const produtoIdNum = parseInt(produtoId);
    const produto = State.produtos.find(p => p.id === produtoIdNum);
    if (!produto) { Toast.error('Produto não encontrado'); return; }
    
    if (!isEditando && produto.quantidade < parseInt(quantidade)) {
      Toast.error(`Estoque insuficiente para "${produto.nome}"`);
      return;
    }
    
    let valorTotalLimpo = $('#venda-valor-total').value;
    if (valorTotalLimpo && !valorTotalLimpo.includes(',') && !valorTotalLimpo.includes('.')) {
      valorTotalLimpo = valorTotalLimpo + ',00';
    }
    
    const precoUnitario = Money.parse(valorTotalLimpo) / parseInt(quantidade);
    
    const data = {
      id: $('#venda-id').value || null,
      itens: [{
        produtoId: produtoIdNum,
        quantidade: parseInt(quantidade),
        precoUnitario: precoUnitario,
        desconto: Money.parse(desconto)
      }],
      desconto: Money.parse(desconto),
      pagamento: $('#venda-pagamento').value,
      data: $('#venda-data').value,
      obs: $('#venda-obs').value.trim()
    };
    if (!data.data) { Toast.error('Data é obrigatória'); return; }
    try {
      await Vendas.save(data);
      Modal.close('modal-venda');
      renderVendas();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Venda registrada');
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-nova-venda').addEventListener('click', () => openVendaModal());
  $('#busca-vendas').addEventListener('input', renderVendas);

  // 7. Catira
  $('#form-catira').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nomeProdutoRecebido = $('#catira-recebido').value.trim();

    if (!nomeProdutoRecebido) { Toast.error('Informe o nome do produto recebido'); return; }

    const valorCustoEntregue = Money.parse($('#catira-valor-entregue').value || 0);

    const novoProduto = {
      nome: nomeProdutoRecebido,
      categoria: 5,
      estado: 'ativo',
      quantidade: 0,
      custo: valorCustoEntregue,
      venda: 0
    };
    const produtoCriado = await Produtos.save(novoProduto);
    const recebidoId = produtoCriado.id;

    const data = {
      id: $('#catira-id').value || null,
      entregueId: $('#catira-entregue').value,
      recebidoId: recebidoId,
      valorTroca: $('#catira-valor-entregue').value,
      dinheiro: $('#catira-dinheiro').value,
      data: $('#catira-data').value,
      obs: $('#catira-obs').value.trim()
    };
    if (!data.entregueId || !data.recebidoId) { Toast.error('Selecione ambos os produtos'); return; }
    if (data.entregueId === data.recebidoId) { Toast.error('Produtos devem ser diferentes'); return; }
    if (!data.data) { Toast.error('Data é obrigatória'); return; }
    try {
      await Catiras.save(data);
      Modal.close('modal-catira');
      renderCatira();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Catira registrada');
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-nova-catira').addEventListener('click', openCatiraModal);

  // 8. Rolos
  $('#btn-add-entregue').addEventListener('click', () => {
    State.roloEntregues.push({ produtoId: null, quantidade: 1, valor: 0 });
    // Precisamos chamar as funções de render que estão na view de rolos
    // Como estão no escopo da view, importamos e usamos
    import('./views/rolos.js').then(m => {
      m.renderRoloEntregues();
      m.updateRoloTotals();
    });
  });
  $('#btn-add-recebido').addEventListener('click', () => {
    State.roloRecebidos.push({ produtoId: null, nome: '', quantidade: 1, valor: 0 });
    import('./views/rolos.js').then(m => {
      m.renderRoloRecebidos();
      m.updateRoloTotals();
    });
  });
  $('#rolo-dinheiro').addEventListener('input', () => {
    import('./views/rolos.js').then(m => m.updateRoloTotals());
  });

  $('#form-rolo').addEventListener('submit', async (e) => {
    e.preventDefault();
    const entreguesValidos = State.roloEntregues.filter(i => i.produtoId && i.quantidade > 0 && i.valor > 0);
    const recebidosValidos = State.roloRecebidos.filter(i => i.nome && i.quantidade > 0 && i.valor > 0);
    if (!entreguesValidos.length || !recebidosValidos.length) { Toast.error('Adicione ao menos um item válido de cada lado'); return; }
    for (const item of entreguesValidos) {
      const prod = State.produtos.find(p => p.id === item.produtoId);
      if (!prod || prod.quantidade < item.quantidade) { Toast.error(`Estoque insuficiente para "${prod?.nome || item.produtoId}"`); return; }
    }
    const data = {
      id: $('#rolo-id').value || null,
      entregues: entreguesValidos,
      recebidos: recebidosValidos,
      dinheiro: $('#rolo-dinheiro').value,
      data: $('#rolo-data').value,
      obs: $('#rolo-obs').value.trim()
    };
    if (!data.data) { Toast.error('Data é obrigatória'); return; }
    try {
      await Rolos.save(data);
      Modal.close('modal-rolo');
      renderRolos();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Rolo registrado');
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-novo-rolo').addEventListener('click', openRoloModal);
  $('#busca-rolos').addEventListener('input', renderRolos);

  // 9. Financeiro
  $('#form-financeiro').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipo = $('#fin-tipo').value;
    const data = {
      tipo,
      categoria: $('#fin-categoria').value,
      valor: $('#fin-valor').value,
      descricao: $('#fin-descricao').value.trim(),
      origem: 'manual',
      origemId: null,
      data: $('#fin-data').value
    };
    if (!data.categoria) { Toast.error('Selecione uma categoria'); return; }
    if (Money.parse(data.valor) <= 0) { Toast.error('Valor deve ser > 0'); return; }
    if (!data.descricao) { Toast.error('Descrição é obrigatória'); return; }
    if (!data.data) { Toast.error('Data é obrigatória'); return; }
    try {
      await Financeiro.addManual(data);
      Modal.close('modal-financeiro');
      renderFinanceiro();
      renderDashboard();
      Toast.success(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} registrada`);
    } catch (err) { Toast.error(err.message); }
  });
  $('#btn-nova-entrada').addEventListener('click', () => openFinanceiroModal('entrada'));
  $('#btn-nova-saida').addEventListener('click', () => openFinanceiroModal('saida'));
  $('#btn-reparar-financeiro').addEventListener('click', async () => {
    const { Confirm } = await import('./ui/confirm.js');
    const { Toast } = await import('./ui/toast.js');
    const { Repair } = await import('./utils/repair.js');
    
    const confirmado = await Confirm.show({
      title: 'Reparar Financeiro',
      message: 'Isso vai corrigir valores corrompidos (ex: 279 → 27,90) causados por um bug antigo no parse de moeda. Deseja continuar?',
      confirmText: 'Reparar',
      cancelText: 'Cancelar'
    });
    
    if (!confirmado) return;
    
    const resultado = await Repair.corrigirTodosFinanceiro();
    if (resultado.corrigidos > 0) {
      Toast.success(`${resultado.corrigidos} registro(s) corrigido(s)`);
      // Recarrega estado e re-renderiza
      await Financeiro.loadAll();
      renderFinanceiro();
      renderDashboard();
      // Mostra detalhes no console
      console.table(resultado.detalhes);
    } else {
      Toast.info('Nenhum valor corrompido encontrado');
    }
  });
  $('#filtro-tipo').addEventListener('change', renderFinanceiro);
  $('#filtro-data-inicio').addEventListener('change', renderFinanceiro);
  $('#filtro-data-fim').addEventListener('change', renderFinanceiro);
  $('#btn-limpar-filtros').addEventListener('click', () => {
    $('#filtro-tipo').value = '';
    $('#filtro-data-inicio').value = '';
    $('#filtro-data-fim').value = '';
    renderFinanceiro();
  });
  $('#btn-limpar-historico').addEventListener('click', confirmDeleteAllMovimentacoes);

  // 10. Backup
  $('#btn-exportar').addEventListener('click', exportarBackup);
  $('#btn-importar').addEventListener('click', () => $('#input-importar').click());
  $('#input-importar').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    await importarBackup(file);
    e.target.value = '';
  });

  // 11. Reset Sistema
  $('#btn-reset-sistema').addEventListener('click', () => Modal.open('modal-reset'));
  $('#btn-cancel-reset').addEventListener('click', () => {
    Modal.close('modal-reset');
    $('#reset-confirmacao').value = '';
  });
  $('#btn-confirm-reset').addEventListener('click', async () => {
    const confirmacao = $('#reset-confirmacao').value.trim();
    await resetSistema(confirmacao);
  });

  // 12. Atalhos de teclado
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      Modal.closeAll();
    }
    if (e.ctrlKey && e.key === 'n') {
      e.preventDefault();
      switch (State.currentView) {
        case 'estoque': openProdutoModal(); break;
        case 'compras': openCompraModal(); break;
        case 'vendas': openVendaModal(); break;
        case 'catira': openCatiraModal(); break;
        case 'rolos': openRoloModal(); break;
        case 'financeiro': openFinanceiroModal('entrada'); break;
      }
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'T') {
      e.preventDefault();
      toggleMode();
    }
  });
}

// ========================================
// Inicialização
// ========================================
let initialized = false;

export async function init() {
  if (initialized) return;
  initialized = true;
  try {
    // Inicializa DB
    await DB.init();
    
    // Carrega dados
    await loadAllData();

    // Inicializa UI
    Toast.init();
    Modal.init();
    initNavigation();
    setupEventListeners();

    // Restaura a última aba válida
    const savedView = localStorage.getItem('briqueos-lite-current-view');
    const validViews = ['dashboard', 'estoque', 'compras', 'vendas', 'catira', 'rolos', 'financeiro', 'configuracoes'];
    if (validViews.includes(savedView)) {
      State.currentView = savedView;
    }

    // Inicializa tema
    initTheme();

    // Render inicial
    renderAll();
    switchView(State.currentView);

    // Define data padrão para hoje nos inputs de data
    document.querySelectorAll('input[type="date"]').forEach(input => {
      if (!input.value) input.value = DateUtils.todayInput();
    });

    console.log('BriqueOS Lite inicializado com sucesso');
  } catch (err) {
    initialized = false;
    console.error('Erro na inicialização:', err);
    Toast.error('Erro ao inicializar: ' + err.message);
  }
}

document.addEventListener('DOMContentLoaded', init);