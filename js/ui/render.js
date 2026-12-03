/**
 * Main render orchestrator
 */
import { renderDashboard } from './render-dashboard.js';
import { renderEstoque } from './render-estoque.js';
import { renderCompras } from './render-compras.js';
import { renderVendas } from './render-vendas.js';
import { renderCatira } from './render-catira.js';
import { renderRolos } from './render-rolos.js';
import { renderFinanceiro } from './render-financeiro.js';
import { renderBackup } from './render-backup.js';

export function renderAll() {
  renderDashboard();
  renderEstoque();
  renderCompras();
  renderVendas();
  renderCatira();
  renderRolos();
  renderFinanceiro();
  renderBackup();
}