/** 
 * Render Backup 
 */
import { db } from '../database/db.js';
import { State } from '../core/state.js';
import { Produtos, Compras, Vendas, Catiras, Rolos, Financeiro, Categorias } from '../models/index.js';
import { renderAll } from '../views/app.js';
import { $, qs } from '../utils/helpers.js';
import { Toast } from './toast.js';
import { Modal } from './modal.js';
import { escapeHtml } from '../utils/helpers.js';

export function renderBackup() {
  renderCategoriasList();
}

function renderCategoriasList() {
  const container = $('lista-categorias');
  if (!container) return;

  // Handle empty state
  if (State.categorias.length === 0) {
    container.innerHTML = `
      <div style="padding:2rem; text-align:center; color:var(--text-muted);">
        Nenhuma categoria cadastrada.
        <br><small>Clique em "+ Adicionar Categoria" para criar a primeira.</small>
      </div>
    `;
    return;
  }

  const produtoCats = State.categorias.filter(c => c.tipo === 'produto' || c.tipo === 'ambos');

  container.innerHTML = produtoCats.map(c => `
    <div class="categoria-item" style="display:flex;align-items:center;gap:.5rem;padding:.5rem;border-bottom:1px solid var(--border);">
      <span style="flex:1; min-width:120px; font-size:0.875rem;">${escapeHtml(c.nome)}</span>
      <span style="font-size:0.75rem; color:var(--text-muted);">(${c.tipo})</span>
      <button class="btn btn-danger btn-sm btn-cat-delete" data-id="${c.id}" title="Excluir">🗑</button>
    </div>
  `).join('');

  // Attach edit listeners - use double-click to edit
  attachCategoriaEditListeners();
}

function attachCategoriaEditListeners() {
  const container = $('lista-categorias');
  if (!container) return;

  // Add double-click to edit functionality
  container.querySelectorAll('.categoria-item').forEach(item => {
    item.addEventListener('dblclick', () => openCategoriaEditModal(item));
  });
}

async function openCategoriaEditModal(itemElement) {
  const catId = parseInt(itemElement.dataset.id);
  const cat = State.categorias.find(c => c.id === catId);
  if (!cat) return;

  // Prompt for new name
  const editName = prompt('Editar categoria:', cat.nome);
  if (editName === null || editName.trim() === '') {
    // User cancelled or entered empty - keep current
    renderCategoriasList();
    return;
  }

  try {
    await Categorias.save({ id: catId, nome: editName.trim(), tipo: cat.tipo });
    await Categorias.loadAll();
    renderCategoriasList();
    Toast.success('Categoria atualizada: ' + editName.trim());
  } catch (err) {
    Toast.error(err.message);
    renderCategoriasList();
  }
}

async function loadAllData() {
  await Produtos.loadAll();
  await Compras.loadAll();
  await Vendas.loadAll();
  await Catiras.loadAll();
  await Rolos.loadAll();
  await Financeiro.loadAll();
}

export function initBackupListeners() {
  $('btn-nova-categoria').addEventListener('click', async () => {
    const nome = $('nova-categoria-nome').value.trim();
    if (!nome) { Toast.error('Informe o nome da categoria'); return; }
    try {
      await Categorias.save({ nome, tipo: 'ambos' });
      await Categorias.loadAll();
      $('nova-categoria-nome').value = '';
      renderCategoriasList();
      Toast.success('Categoria adicionada');
    } catch (err) { Toast.error('Erro ao adicionar categoria: ' + err.message); }
  });

  $('btn-reset-sistema').addEventListener('click', () => {
    Modal.open('modal-reset');
  });

  $('btn-exportar').addEventListener('click', async () => {
    try {
      const data = await db.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `briqueos-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.success('Backup exportado com sucesso');
    } catch (err) { Toast.error('Erro ao exportar: ' + err.message); }
  });

  $('btn-importar').addEventListener('click', () => { $('input-importar').click(); });

  $('input-importar').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const status = $('import-status');
    status.textContent = 'Lendo arquivo...';
    status.className = 'text-muted';

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data || !data.produtos || !Array.isArray(data.produtos)) {
        throw new Error('Arquivo de backup inválido');
      }

      status.textContent = 'Importando...';
      await db.importAll(data);

      // Recarrega tudo
      await loadAllData();
      renderAll();

      status.textContent = '✓ Backup importado com sucesso!';
      status.className = 'text-success';
      Toast.success('Backup importado com sucesso');
    } catch (err) {
      status.textContent = '✗ Erro: ' + err.message;
      status.className = 'text-danger';
      Toast.error('Erro ao importar: ' + err.message);
    }

    e.target.value = '';
  });
}