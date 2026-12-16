/**
 * Model Financeiro
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Money } from '../utils/money.js';
import { DateUtils } from '../utils/date-utils.js';
import { State } from '../core/state.js';

export const Financeiro = {
  async loadAll() {
    State.financeiro = await DB.getAll('financeiro');
    State.financeiro.sort((a, b) => new Date(b.data) - new Date(a.data));
    return State.financeiro;
  },

  getResumo() {
    let entradas = 0, saidas = 0;
    for (const f of State.financeiro) {
      if (f.tipo === 'entrada') entradas += f.valor;
      else saidas += f.valor;
    }
    return { entradas, saidas, saldo: entradas - saidas };
  },

  getFiltered(tipo, dataInicio, dataFim) {
    return State.financeiro.filter(f => {
      if (tipo && f.tipo !== tipo) return false;
      if (dataInicio && f.data < dataInicio) return false;
      if (dataFim && f.data > dataFim) return false;
      return true;
    });
  },

  async add(data) {
    const now = new Date().toISOString();
    const payload = {
      ...data,
      valor: Money.parse(data.valor),
      createdAt: now
    };
    delete payload.id;
    const id = await DB.add('financeiro', payload);
    payload.id = id;
    await this.loadAll();
    return payload;
  },

  async addManual(data) {
    const now = new Date().toISOString();
    const payload = {
      ...data,
      valor: Money.parse(data.valor),
      createdAt: now
    };
    delete payload.id;
    const id = await DB.add('financeiro', payload);
    payload.id = id;
    await this.loadAll();
    return payload;
  },

  async updateByOrigem(origem, origemId, updates) {
    // Procura registro financeiro existente com essa origem
    const existing = State.financeiro.find(f => f.origem === origem && f.origemId === origemId);
    if (existing) {
      const updated = {
        ...existing,
        ...updates,
        valor: Money.parse(updates.valor !== undefined ? updates.valor : existing.valor),
        updatedAt: new Date().toISOString()
      };
      await DB.put('financeiro', updated);
      await this.loadAll();
      return updated;
    }
    // Se não existir, cria novo (fallback)
    return this.add({
      tipo: updates.tipo,
      categoria: updates.categoria,
      valor: updates.valor,
      descricao: updates.descricao,
      origem,
      origemId,
      data: updates.data || DateUtils.todayInput()
    });
  },

  async estornar(origemInfo, motivo) {
    // origemInfo: { tipo: 'venda'|'compra'|'catira'|'rolo', origemId: number }
    const { tipo, origemId } = origemInfo;
    const mapaTipo = {
      venda: { tipo: 'saida', categoria: 'estorno' },
      compra: { tipo: 'entrada', categoria: 'estorno' },
      catira: { tipo: 'saida', categoria: 'estorno' },
      rolo: { tipo: 'saida', categoria: 'estorno' }
    };
    const tipoEstorno = mapaTipo[tipo] || { tipo: 'saida', categoria: 'estorno' };

    // Busca valor original
    const original = State.financeiro.find(f => f.origem === tipo && f.origemId === origemId);
    const valor = original ? original.valor : 0;

    const now = new Date().toISOString();
    const payload = {
      tipo: tipoEstorno.tipo,
      categoria: tipoEstorno.categoria,
      valor,
      descricao: `Estorno: ${motivo}`,
      origem: 'estorno',
      origemId,
      data: DateUtils.todayInput(),
      createdAt: now
    };
    delete payload.id;
    await DB.add('financeiro', payload);
    await this.loadAll();
  },

  async deleteAll() {
    await DB.clear('financeiro');
    State.financeiro = [];
  },

  async clear() {
    // Alias para deleteAll - compatibilidade
    await this.deleteAll();
  },

  async delete(id) {
    await DB.delete('financeiro', id);
    await this.loadAll();
  },

  db: DB
};