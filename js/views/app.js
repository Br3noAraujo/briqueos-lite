// js/views/app.js
// Agregador das views + operações globais de carregamento/renderização.
// As implementações ficam nos arquivos individuais de cada view.

import { Produtos } from '../models/produtos.js';
import { Compras } from '../models/compras.js';
import { Vendas } from '../models/vendas.js';
import { Catiras } from '../models/catiras.js';
import { Rolos } from '../models/rolos.js';
import { Financeiro } from '../models/financeiro.js';
import { Categorias } from '../models/categorias.js';

import { renderDashboard } from './dashboard.js';
import { renderEstoque } from './estoque.js';
import { renderCompras } from './compras.js';
import { renderVendas } from './vendas.js';
import { renderCatira } from './catira.js';
import { renderRolos } from './rolos.js';
import { renderFinanceiro, renderBackup } from './financeiro.js';

// Re-exporta todas as funções das views individuais
export * from './dashboard.js';
export * from './estoque.js';
export * from './compras.js';
export * from './vendas.js';
export * from './catira.js';
export * from './rolos.js';
export * from './financeiro.js';
export { exportarBackup, importarBackup, resetSistema } from './backup.js';

// ========================================
// Carregamento de Dados
// ========================================
export async function loadAllData() {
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
