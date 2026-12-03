/**
 * Model Compras
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Money } from '../utils/money.js';
import { Produtos } from './produtos.js';
import { Financeiro } from './financeiro.js';
import { State } from '../core/state.js';

export const Compras = {
  async loadAll() {
    State.compras = await DB.getAll('compras');
    State.compras.sort((a, b) => new Date(b.data) - new Date(a.data));
    return State.compras;
  },

  async save(data) {
    const now = new Date().toISOString();
    const produtoId = parseInt(data.produtoId);
    const quantidade = parseInt(data.quantidade);
    const valorTotal = Money.parse(data.valorTotal);

    // Validações
    const produto = await Produtos.get(produtoId);
    if (!produto) throw new Error('Produto não encontrado');

    const payload = {
      ...data,
      produtoId,
      quantidade,
      valorTotal,
      data: data.data,
      createdAt: data.id ? data.createdAt : now,
      updatedAt: now
    };

    // Remove id se for null/undefined para autoIncrement funcionar
    if (!payload.id) delete payload.id;

    if (data.id) {
      payload.id = parseInt(data.id);
      // Atualiza financeiro existente
      await Financeiro.updateByOrigem('compra', payload.id, {
        tipo: 'saida',
        categoria: 'compra',
        valor: valorTotal,
        descricao: `Compra: ${produto.nome} (${quantidade}x)`,
        data: data.data
      });
      await DB.put('compras', payload);
    } else {
      const id = await DB.add('compras', payload);
      payload.id = id;

      // Atualiza estoque e custo unitário com base no valor total da compra
      await Produtos.adjustStock(produtoId, quantidade);
      const produtoAtualizado = await Produtos.get(produtoId);
      produtoAtualizado.custo = quantidade > 0
        ? valorTotal / quantidade
        : produtoAtualizado.custo;
      await DB.put('produtos', produtoAtualizado);
      await Produtos.loadAll();

      // Financeiro: saída (compra)
      await Financeiro.add({
        tipo: 'saida',
        categoria: 'compra',
        valor: valorTotal,
        descricao: `Compra: ${produto.nome} (${quantidade}x)`,
        origem: 'compra',
        origemId: payload.id,
        data: data.data
      });
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    const compraId = parseInt(id);
    const compra = State.compras.find(c => c.id === compraId || String(c.id) === String(id));
    if (!compra) throw new Error('Compra não encontrada');

    // Estorna estoque
    await Produtos.adjustStock(compra.produtoId, -compra.quantidade);

    // Estorna financeiro (cria estorno)
    await Financeiro.estornar({ tipo: 'compra', origemId: compra.id }, 'Exclusão de compra');

    await DB.delete('compras', parseInt(id));
    await this.loadAll();
  }
};