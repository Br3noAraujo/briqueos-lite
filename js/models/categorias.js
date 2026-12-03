/**
 * Model Categorias
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { State } from '../core/state.js';

export const Categorias = {
  async loadAll() {
    State.categorias = await DB.getAll('categorias');
    return State.categorias;
  },

  async save(data) {
    const now = new Date().toISOString();
    const payload = {
      ...data,
      updatedAt: now
    };

    if (!payload.id) {
      delete payload.id;
      const id = await DB.add('categorias', payload);
      payload.id = id;
    } else {
      payload.id = parseInt(data.id);
      await DB.put('categorias', payload);
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    // Versão simplificada: não permite excluir as categorias fixas
    throw new Error('Exclusão de categorias fixas não permitida. Use as categorias: Celulares, Veiculos, Eletricos, Ferramentas, Outros');
  },

  getNome(id) {
    const c = State.categorias.find(x => x.id === id);
    return c ? c.nome : 'Outros';
  },

  getOptions() {
    return State.categorias.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
  },

  async initDefaults() {
    // Categorias padrão se não existirem
    const existentes = await DB.getAll('categorias');
    if (existentes.length === 0) {
      const categoriasPadrao = [
        { nome: 'Celulares', tipo: 'produto' },
        { nome: 'Veiculos', tipo: 'produto' },
        { nome: 'Eletricos', tipo: 'produto' },
        { nome: 'Ferramentas', tipo: 'produto' },
        { nome: 'Outros', tipo: 'produto' }
      ];
      for (const cat of categoriasPadrao) {
        await DB.add('categorias', cat);
      }
      await this.loadAll();
    }
  }
};