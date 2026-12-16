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

// ========================================
// CRUD Categorias (enxuto) - Module Scope
// ========================================

// Estado de categorias expandidas (IDs)
const expandedCategorias = new Set();

/**
 * Renderiza a árvore de categorias com colapso/expansão.
 * Inicia colapsada (apenas raízes). Clique no ▶/▼ expande/colapsa.
 * Usa Categorias.getTree() que já calcula _produtos (contagem incluindo descendentes).
 */
function renderListaCategorias() {
  const container = $('#lista-categorias');
  if (!container) return;
  const arvore = Categorias.getTree({ maxDepth: 12 });

  const linhas = [];
  let draggedId = null;
  
  const renderNode = (nodo) => {
    const temFilhos = nodo.children && nodo.children.length > 0;
    const temProdutos = (nodo._produtos || 0) > 0;
    const podeExcluir = !temFilhos && !temProdutos;
    const isExpanded = expandedCategorias.has(nodo.id);
    const padding = nodo.depth * 16; // 16px por nível

    // Toggle se tem filhos
    const toggleBtn = temFilhos 
      ? `<button class="cat-btn cat-btn-toggle" data-id="${nodo.id}" title="${isExpanded ? 'Colapsar' : 'Expandir'}" style="width:24px;height:24px;min-width:24px;display:flex;align-items:center;justify-content:center;">${isExpanded ? '▼' : '▶'}</button>`
      : '<div style="width:24px;height:24px;min-width:24px;"></div>';

    // Grip para drag (ícone de arrastar) - SVG grip com 6 pontos
    const gripBtn = `<span class="cat-grip" title="Arrastar para reordenar" style="width:24px;height:24px;min-width:24px;display:flex;align-items:center;justify-content:center;cursor:grab;color:var(--text-muted);user-select:none;">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <circle cx="4" cy="4" r="1.5"/>
        <circle cx="4" cy="8" r="1.5"/>
        <circle cx="4" cy="12" r="1.5"/>
        <circle cx="12" cy="4" r="1.5"/>
        <circle cx="12" cy="8" r="1.5"/>
        <circle cx="12" cy="12" r="1.5"/>
      </svg>
    </span>`;

    linhas.push(`
      <div class="cat-row" data-id="${nodo.id}" data-depth="${nodo.depth}" data-parent="${nodo.parentId ?? ''}" draggable="true" style="display:flex;align-items:center;gap:0.5rem;padding:0.5rem 0.75rem;border-bottom:1px solid var(--border-color);background:${nodo.depth % 2 === 0 ? 'transparent' : 'color-mix(in srgb, var(--bg-secondary) 50%, transparent)'};">
        <div style="width:${padding}px;flex-shrink:0;"></div>
        ${gripBtn}
        ${toggleBtn}
        <span style="flex:1;font-weight:${nodo.depth === 0 ? '600' : '400'};color:${nodo.depth === 0 ? 'var(--text-primary)' : 'var(--text)'};">${escapeHtml(nodo.nome)}</span>
        ${temProdutos ? `<span class="cat-count" style="font-size:0.7rem;color:var(--text-muted);background:var(--bg-secondary);padding:0.1rem 0.4rem;border-radius:999px;">${nodo._produtos} prod.</span>` : ''}
        <div style="display:flex;gap:0.25rem;">
          <button class="cat-btn cat-btn-edit" data-id="${nodo.id}" title="Editar">✎</button>
          <button class="cat-btn cat-btn-up" data-id="${nodo.id}" title="Subir">▲</button>
          <button class="cat-btn cat-btn-down" data-id="${nodo.id}" title="Descer">▼</button>
          <button class="cat-btn cat-btn-del" data-id="${nodo.id}" title="${podeExcluir ? 'Excluir' : 'Não é possível excluir'}" ${!podeExcluir ? 'disabled' : ''}>🗑</button>
        </div>
      </div>
    `);

    // Se expandido, renderiza filhos recursivamente
    if (temFilhos && isExpanded) {
      for (const filho of nodo.children) {
        renderNode(filho);
      }
    }
  };

  for (const raiz of arvore) renderNode(raiz);

  if (linhas.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:0.875rem;padding:1rem;text-align:center;">Nenhuma categoria cadastrada.</p>';
  } else {
    container.innerHTML = linhas.join('');
  }

  // Bind eventos
  container.querySelectorAll('.cat-btn-edit').forEach(btn => {
    btn.onclick = () => abrirModalCategoria(Number(btn.dataset.id));
  });
  container.querySelectorAll('.cat-btn-del').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      await confirmExcluirCategoria(id);
    };
  });
  container.querySelectorAll('.cat-btn-up').forEach(btn => {
    btn.onclick = async () => {
      await reordenarCategoria(Number(btn.dataset.id), 'up');
    };
  });
  container.querySelectorAll('.cat-btn-down').forEach(btn => {
    btn.onclick = async () => {
      await reordenarCategoria(Number(btn.dataset.id), 'down');
    };
  });
  container.querySelectorAll('.cat-btn-toggle').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      if (expandedCategorias.has(id)) {
        expandedCategorias.delete(id);
      } else {
        expandedCategorias.add(id);
      }
      renderListaCategorias();
    };
  });

  // Drag and Drop para reordenar
  const rows = container.querySelectorAll('.cat-row');
  rows.forEach(row => {
    row.addEventListener('dragstart', (e) => {
      draggedId = Number(row.dataset.id);
      row.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedId);
      // Cursor grab -> grabbing
      row.style.cursor = 'grabbing';
    });
    row.addEventListener('dragend', (e) => {
      row.classList.remove('dragging');
      row.style.cursor = '';
      // Limpa indicadores visuais
      container.querySelectorAll('.cat-row.drag-over-top, .cat-row.drag-over-bottom').forEach(r => {
        r.classList.remove('drag-over-top', 'drag-over-bottom');
      });
      draggedId = null;
    });
    row.addEventListener('dragover', (e) => {
      e.preventDefault(); // Necessário para permitir drop
      e.dataTransfer.dropEffect = 'move';
      const targetId = Number(row.dataset.id);
      if (targetId === draggedId) return;
      // Determina se drop é acima ou abaixo baseado na posição do mouse
      const rect = row.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      row.classList.toggle('drag-over-top', e.clientY < midY);
      row.classList.toggle('drag-over-bottom', e.clientY >= midY);
    });
    row.addEventListener('dragleave', (e) => {
      // Só remove se realmente saiu do elemento (não entrou em filho)
      if (!row.contains(e.relatedTarget)) {
        row.classList.remove('drag-over-top', 'drag-over-bottom');
      }
    });
    row.addEventListener('drop', async (e) => {
      e.preventDefault();
      const targetId = Number(row.dataset.id);
      if (targetId === draggedId) {
        row.classList.remove('drag-over-top', 'drag-over-bottom');
        return;
      }
      const droppedAbove = e.clientY < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2;
      await reordenarCategoriaDrag(draggedId, targetId, droppedAbove);
      row.classList.remove('drag-over-top', 'drag-over-bottom');
    });
  });
}

/**
 * Abre modal para criar/editar categoria.
 * @param {number|null} id - ID da categoria para editar, ou null para nova
 */
window.abrirModalCategoria = async function(id = null) {
  const form = $('#form-categoria');
  form.reset();
  $('#categoria-id').value = '';
  $('#modal-categoria-title').textContent = id ? 'Editar Categoria' : 'Nova Categoria';
  $('#categoria-nome').value = '';
  $('#categoria-pai').innerHTML = '<option value="">Nenhuma (categoria raiz)</option>';
  $('#categoria-ordem').value = '0';

  // Preenche select de pais com opções hierárquicas (exceto a própria categoria e seus descendentes)
  const excluir = new Set(id ? Categorias.getDescendants(id).map(d => d.id).concat([id]) : []);
  const opcoes = [];
  const visit = (nodo) => {
    if (!excluir.has(nodo.id)) {
      const indent = '&nbsp;&nbsp;&nbsp;&nbsp;'.repeat(nodo.depth);
      opcoes.push(`<option value="${nodo.id}">${indent}${escapeHtml(nodo.nome)}</option>`);
    }
    for (const filho of (nodo.children || [])) {
      visit(filho);
    }
  };
  for (const raiz of Categorias.getTree()) visit(raiz);
  $('#categoria-pai').innerHTML += opcoes.join('');

  if (id) {
    const cat = State.categorias.find(n => n.id === id);
    if (!cat) return;
    $('#categoria-id').value = cat.id;
    $('#categoria-nome').value = cat.nome;
    $('#categoria-pai').value = cat.parentId == null ? '' : String(cat.parentId);
    $('#categoria-ordem').value = cat.ordem != null ? cat.ordem : 0;
  }

  Modal.open('modal-categoria');
  // Foco no input nome
  setTimeout(() => $('#categoria-nome').focus(), 50);
};

/**
 * Confirma e executa exclusão de categoria.
 * @param {number} id
 */
window.confirmExcluirCategoria = async function(id) {
  const cat = State.categorias.find(n => n.id === id);
  if (!cat) return;
  const desc = Categorias.getDescendants(id);
  const msg = desc.length
    ? `Excluir "${cat.nome}" e suas ${desc.length} subcategoria(s)? Produtos vinculados impedirão a exclusão.`
    : `Excluir "${cat.nome}"?`;
  Confirm.show(msg, async () => {
    try {
      await Categorias.delete(id);
      renderListaCategorias();
      Toast.success('Categoria excluída');
    } catch (err) { Toast.error(err.message); }
  });
};

/**
 * Reordena categoria (move up/down entre irmãos).
 * @param {number} id
 * @param {'up'|'down'} direcao
 */
window.reordenarCategoria = async function(id, direcao) {
  const cat = State.categorias.find(n => n.id === id);
  if (!cat) return;
  const pai = cat.parentId;
  const irmaos = Categorias.getChildren(pai).filter(n => n.id !== id);
  let alvo = null;
  if (direcao === 'up') {
    const acima = irmaos.filter(n => n.ordem < cat.ordem).sort((a,b) => b.ordem - a.ordem)[0];
    alvo = acima;
  } else {
    const abaixo = irmaos.filter(n => n.ordem > cat.ordem).sort((a,b) => a.ordem - b.ordem)[0];
    alvo = abaixo;
  }
  if (!alvo) return;
  const ordemCat = cat.ordem;
  const ordemAlvo = alvo.ordem;
  await Categorias.reordenar(cat.id, { ordem: ordemAlvo });
  await Categorias.reordenar(alvo.id, { ordem: ordemCat });
  renderListaCategorias();
  Toast.success('Ordem atualizada');
};

/**
 * Reordena categoria via drag-and-drop.
 * @param {number} draggedId - ID da categoria arrastada
 * @param {number} targetId - ID da categoria alvo (onde soltou)
 * @param {boolean} droppedAbove - true se soltou ACIMA do alvo, false se ABAIXO
 */
window.reordenarCategoriaDrag = async function(draggedId, targetId, droppedAbove) {
  const dragged = State.categorias.find(n => n.id === draggedId);
  const target = State.categorias.find(n => n.id === targetId);
  if (!dragged || !target) return;
  
  // Só permite reordenar dentro do mesmo pai (mesmo nível hierárquico)
  if (dragged.parentId !== target.parentId) {
    Toast.error('Não é possível mover entre níveis diferentes');
    return;
  }
  
  const pai = dragged.parentId;
  // Irmãos ordenados por ordem atual
  const irmaos = Categorias.getChildren(pai);
  
  // Constrói nova ordem: array de IDs na ordem desejada
  const novaOrdemIds = [];
  for (const irmao of irmaos) {
    if (irmao.id === targetId) {
      if (droppedAbove) novaOrdemIds.push(draggedId);
      novaOrdemIds.push(targetId);
      if (!droppedAbove) novaOrdemIds.push(draggedId);
    } else if (irmao.id !== draggedId) {
      novaOrdemIds.push(irmao.id);
    }
  }
  // Fallback se não inseriu (target não encontrado nos irmãos - não deveria acontecer)
  if (!novaOrdemIds.includes(draggedId)) {
    if (droppedAbove) novaOrdemIds.unshift(draggedId);
    else novaOrdemIds.push(draggedId);
  }
  
  // Atualiza ordem de cada categoria sequencialmente (0, 1, 2, ...)
  for (let i = 0; i < novaOrdemIds.length; i++) {
    const catId = novaOrdemIds[i];
    const cat = State.categorias.find(n => n.id === catId);
    if (cat && cat.ordem !== i) {
      await Categorias.reordenar(catId, { ordem: i });
    }
  }
  
  renderListaCategorias();
  Toast.success('Ordem atualizada');
};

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
  // Garante as categorias fixas mesmo em banco recém-criado
  await Categorias.initDefaults();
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

  // 11b. Categorias (CRUD enxuto)
  $('#btn-nova-categoria').addEventListener('click', () => window.abrirModalCategoria(null));
  $('#form-categoria').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#categoria-id').value || null;
    const nome = $('#categoria-nome').value.trim();
    const pai = $('#categoria-pai').value || null;
    const ordem = $('#categoria-ordem').value;
    if (!nome) { Toast.error('Informe o nome da categoria.'); $('#categoria-nome').focus(); return; }
    try {
      await Categorias.save({ id, nome, tipo: 'produto', parentId: pai, ordem });
      Modal.close('modal-categoria');
      renderListaCategorias();
      Toast.success(id ? 'Categoria atualizada' : 'Categoria criada');
    } catch (err) { Toast.error(err.message); }
  });

  // 12. Atalhos de teclado
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      Modal.closeAll();
      closeNavDrawer();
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

  // Logo clicável -> Dashboard
  const logo = $('#logo');
  if (logo) {
    logo.style.cursor = 'pointer';
    logo.addEventListener('click', (e) => {
      e.preventDefault();
      window.switchView('dashboard');
    });
  }

  // Header fixo no mobile com compensação de altura
  initMobileFixedHeader();
}

// ========================================
// Mobile Fixed Header - compensação de altura via ResizeObserver
// ========================================
function initMobileFixedHeader() {
  const header = document.querySelector('.header');
  if (!header) return;

  // Só aplica no mobile
  const isMobile = window.matchMedia('(max-width: 768px)');
  if (!isMobile.matches) return;

  // Define a variável CSS inicial
  const updateHeight = () => {
    const height = header.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--mobile-header-height', `${height}px`);
  };

  // Atualiza imediatamente
  updateHeight();

  // Observa mudanças de altura (ex: rotação, abertura de teclado, mudança de tema)
  const ro = new ResizeObserver(updateHeight);
  ro.observe(header);

  // Reavalia ao mudar breakpoint
  const handleChange = (e) => {
    if (e.matches) {
      // Entrou no mobile
      updateHeight();
      ro.observe(header);
      document.body.style.paddingTop = `var(--mobile-header-height)`;
    } else {
      // Saiu do mobile
      ro.unobserve(header);
      document.documentElement.style.removeProperty('--mobile-header-height');
      document.body.style.paddingTop = '';
    }
  };

  isMobile.addEventListener ? isMobile.addEventListener('change', handleChange) : isMobile.addListener(handleChange);

  // Aplica padding inicial
  document.body.style.paddingTop = `var(--mobile-header-height)`;
}

// ========================================
// Mobile Navigation Drawer & FAB (module scope)
// ========================================
function initNavDrawer() {
  const hamburger = $('#nav-hamburger');
  const navTabs = $('#nav-tabs');
  const navOverlay = $('#nav-overlay');
  
  if (!hamburger || !navTabs || !navOverlay) return;
  
  hamburger.addEventListener('click', toggleNavDrawer);
  navOverlay.addEventListener('click', closeNavDrawer);
  
  // Fechar drawer ao clicar em uma tab
  navTabs.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      closeNavDrawer();
    });
  });
}

function toggleNavDrawer() {
  const hamburger = $('#nav-hamburger');
  const navTabs = $('#nav-tabs');
  const navOverlay = $('#nav-overlay');
  const header = document.querySelector('.header');
  
  const isOpen = navTabs.classList.toggle('open');
  navOverlay.classList.toggle('visible', isOpen);
  hamburger.classList.toggle('active', isOpen);
  hamburger.setAttribute('aria-expanded', isOpen);
  hamburger.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  
  // Bloquear scroll do body quando drawer aberto
  document.body.style.overflow = isOpen ? 'hidden' : '';
  
  // Mobile: ajustar z-index do header para ficar ABAIXO do drawer quando aberto
  // O header tem z-index: 9999, o drawer tem z-index: 210, mas estão no mesmo stacking context
  if (header && window.matchMedia('(max-width: 768px)').matches) {
    if (isOpen) {
      header.style.zIndex = '100'; // Abaixo do drawer (210) e overlay (200)
    } else {
      header.style.zIndex = ''; // Restaura o z-index do CSS (9999)
    }
  }
}

function closeNavDrawer() {
  const hamburger = $('#nav-hamburger');
  const navTabs = $('#nav-tabs');
  const navOverlay = $('#nav-overlay');
  const header = document.querySelector('.header');
  
  navTabs.classList.remove('open');
  navOverlay.classList.remove('visible');
  hamburger.classList.remove('active');
  hamburger.setAttribute('aria-expanded', 'false');
  hamburger.setAttribute('aria-label', 'Abrir menu');
  document.body.style.overflow = '';
  
  // Restaurar z-index do header no mobile
  if (header && window.matchMedia('(max-width: 768px)').matches) {
    header.style.zIndex = '';
  }
}

// 14. FAB - Menu Dropdown (Nova Venda / Nova Compra)
function initFAB() {
  const fab = $('#fab-nova-venda');
  const menu = $('#fab-menu');
  const menuVenda = $('#fab-menu-venda');
  const menuCompra = $('#fab-menu-compra');
  const wrapper = $('#fab-wrapper');
  
  if (!fab || !menu) return;
  
  let menuOpen = false;
  
  const openMenu = () => {
    menu.classList.add('open');
    fab.setAttribute('aria-expanded', 'true');
    menuOpen = true;
    // Fecha menu ao clicar fora
    document.addEventListener('click', closeMenuOutside);
  };
  
  const closeMenu = () => {
    menu.classList.remove('open');
    fab.setAttribute('aria-expanded', 'false');
    menuOpen = false;
    document.removeEventListener('click', closeMenuOutside);
  };
  
  const toggleMenu = () => {
    if (menuOpen) closeMenu();
    else openMenu();
  };
  
  const closeMenuOutside = (e) => {
    if (!wrapper.contains(e.target)) {
      closeMenu();
    }
  };
  
  // Toggle menu no clique do FAB
  fab.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMenu();
  });
  
  // Nova Venda
  menuVenda.addEventListener('click', () => {
    closeMenu();
    if (State.currentView !== 'vendas') {
      window.switchView('vendas');
      setTimeout(() => openVendaModal(), 100);
    } else {
      openVendaModal();
    }
  });
  
  // Nova Compra
  menuCompra.addEventListener('click', () => {
    closeMenu();
    if (State.currentView !== 'compras') {
      window.switchView('compras');
      setTimeout(() => openCompraModal(), 100);
    } else {
      openCompraModal();
    }
  });
  
  // Fecha menu com ESC
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) {
      closeMenu();
      fab.focus();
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
    initNavDrawer();
    initFAB();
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

    // Renderiza a lista de categorias nas Configurações
    renderListaCategorias();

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