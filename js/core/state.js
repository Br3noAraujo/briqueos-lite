/**
 * Estado global da aplicação
 */
export const State = {
  currentView: 'dashboard',
  editingId: null,
  editingType: null,
  estornoTarget: null,
  confirmCallback: null,
  vendaItens: [],
  roloEntregues: [],
  roloRecebidos: [],

  // Caches
  produtos: [],
  compras: [],
  vendas: [],
  catiras: [],
  rolos: [],
  financeiro: [],
  categorias: []
};