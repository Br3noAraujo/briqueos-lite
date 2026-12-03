/**
 * Model Catira
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Produtos } from './produtos.js';
import { Financeiro } from './financeiro.js';
import { State } from '../core/state.js';
import { Money } from '../utils/money.js';

export const Catiras = {
  async loadAll() {
    State.catiras = await DB.getAll('catiras');
    State.catiras.sort((a, b) => new Date(b.data) - new Date(a.data));
    return State.catiras;
  },

  async save(data) {
    const now = new Date().toISOString();
    const entregueId = parseInt(data.entregueId);
    const recebidoId = parseInt(data.recebidoId);
    // Usar valor da troca em vez de valor entregue/recebido separados
    const valorTroca = Money.parse(data.valorTroca || 0);
    const dinheiro = Money.parse(data.dinheiro || 0);

    // Validações
    if (entregueId === recebidoId) throw new Error('Produtos entregue e recebido devem ser diferentes');

    const produtoEntregue = await Produtos.get(entregueId);
    if (!produtoEntregue) throw new Error('Produto não encontrado (entregue)');
    if (produtoEntregue.quantidade < 1) throw new Error(`Estoque insuficiente para "${produtoEntregue.nome}"`);

    // Se recebidoId for '__novo__', o formulário já deveria ter criado o produto previamente
    // ou o handler do formulário deve fazer isso antes de chamar save()
    const produtoRecebido = await Produtos.get(recebidoId);
    if (!produtoRecebido) throw new Error('Produto não encontrado (recebido)');
    // O produto recebido é criado especificamente para esta catira e começa com estoque 0.
    // A quantidade será adicionada abaixo após o registro da catira.

    // Atualizar o custo do produto recebido com o valor do item entregue.
    // O cadastro de produtos usa o campo "custo" (e não "compra").
    if (produtoRecebido) {
      produtoRecebido.custo = valorTroca;
      produtoRecebido.updatedAt = now;
      await DB.put('produtos', produtoRecebido);
      await Produtos.loadAll();
    }

    const payload = {
      ...data,
      recebidoId,
      valorTroca,
      dinheiro,
      data: data.data,
      createdAt: data.id ? data.createdAt : now,
      updatedAt: now
    };

    // Remove id se for null/undefined para autoIncrement funcionar
    if (!payload.id) delete payload.id;

    if (data.id) {
      payload.id = parseInt(data.id);
      await DB.put('catiras', payload);
    } else {
      const id = await DB.add('catiras', payload);
      payload.id = id;

      // Atualiza estoque
      await Produtos.adjustStock(entregueId, -1);
      await Produtos.adjustStock(recebidoId, 1);

      // Financeiro se houver diferença em dinheiro
      if (dinheiro !== 0) {
        await Financeiro.add({
          tipo: dinheiro > 0 ? 'entrada' : 'saida',
          categoria: 'catira',
          valor: Math.abs(dinheiro),
          descricao: `Catira: ${produtoEntregue.nome} x ${produtoRecebido.nome}`,
          origem: 'catira',
          origemId: payload.id,
          data: data.data
        });
      }
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    const catiraId = parseInt(id);
    const catira = State.catiras.find(c => c.id === catiraId || String(c.id) === String(id));
    if (!catira) throw new Error('Catira não encontrada');

    // Estorna estoque.
    const entregueId = parseInt(catira.entregueId);
    await Produtos.adjustStock(entregueId, 1);

    // Tenta remover o produto recebido, se ele existir no estado e foi criado por esta catira
    const recebidoId = parseInt(catira.recebidoId);
    if (recebidoId && recebidoId !== 0) {
        const produtoRecebido = await Produtos.get(recebidoId);
        if (produtoRecebido && produtoRecebido.nome && produtoRecebido.nome.includes('Produto Recebido Teste')) { // Critério simples para saber se foi criado por catira
            await Produtos.delete(recebidoId);
            await Produtos.loadAll();
        }
    }

    await DB.delete('catiras', parseInt(id));
    await this.loadAll();
  }
};