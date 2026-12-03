/**
 * Navegação entre views
 */
import { State } from '../core/state.js';
import { renderDashboard } from '../views/dashboard.js';
import { renderEstoque } from '../views/estoque.js';
import { renderCompras } from '../views/compras.js';
import { renderVendas } from '../views/vendas.js';
import { renderCatira } from '../views/catira.js';
import { renderRolos } from '../views/rolos.js';
import { renderFinanceiro, renderBackup } from '../views/financeiro.js';

export function initNavigation() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const view = tab.dataset.view;
      switchView(view);
    });
  });
}

export function switchView(viewName) {
  // Se for a view Financeiro, zera filtros para abrir sempre em branco
  if (viewName === 'financeiro') {
    document.getElementById('filtro-tipo').value = '';
    document.getElementById('filtro-data-inicio').value = '';
    document.getElementById('filtro-data-fim').value = '';
  }

  // Preserva a última tela acessada
  localStorage.setItem('briqueos-lite-current-view', viewName);

  // Update tabs
  document.querySelectorAll('.nav-tab').forEach(tab => {
    const active = tab.dataset.view === viewName;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', active);
  });

  // Update views
  document.querySelectorAll('.view').forEach(v => {
    v.classList.toggle('active', v.id === `view-${viewName}`);
  });

  State.currentView = viewName;
  renderCurrentView();
}

export function renderCurrentView() {
  switch (State.currentView) {
    case 'dashboard': renderDashboard(); break;
    case 'estoque': renderEstoque(); break;
    case 'compras': renderCompras(); break;
    case 'vendas': renderVendas(); break;
    case 'catira': renderCatira(); break;
    case 'rolos': renderRolos(); break;
    case 'financeiro': renderFinanceiro(); break;
    case 'backup': renderBackup(); break;
    case 'configuracoes': break; // Estática
  }
}
