// js/views/backup.js
import { DB } from '../database/db.js';
import { State } from '../core/state.js';
import { loadAllData, renderAll } from './app.js';
import { Toast } from '../ui/toast.js';
import { Categorias } from '../models/categorias.js';

export function renderBackup() {
  // Nada dinâmico por enquanto
}

// Exportar backup
export async function exportarBackup() {
  try {
    const data = await DB.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briqueos-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.success('Backup exportado com sucesso');
  } catch (err) { 
    Toast.error('Erro ao exportar: ' + err.message); 
  }
}

// Importar backup
export async function importarBackup(file) {
  if (!file) return;
  try {
    Toast.info('Lendo arquivo...');
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || !data.produtos || !Array.isArray(data.produtos)) { 
      throw new Error('Arquivo de backup inválido'); 
    }
    Toast.info('Importando...');
    await DB.importAll(data);
    await loadAllData();
    renderAll();
    Toast.success('Backup importado com sucesso');
  } catch (err) {
    Toast.error('Erro ao importar: ' + err.message);
  }
}

// Reset sistema
export async function resetSistema(confirmacao) {
  if (confirmacao !== 'RESETAR') {
    Toast.error('Digite "RESETAR" exatamente para confirmar');
    return;
  }
  try {
    await DB.clearAll();
    State.produtos = [];
    State.compras = [];
    State.vendas = [];
    State.catiras = [];
    State.rolos = [];
    State.financeiro = [];
    State.categorias = [];
    await Categorias.initDefaults();
    renderAll();
    Toast.success('Sistema resetado completamente');
  } catch (err) {
    Toast.error('Erro ao resetar: ' + err.message);
  }
}