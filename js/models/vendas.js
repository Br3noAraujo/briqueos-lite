/**
 * Model Vendas
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Produtos } from './produtos.js';
import { Financeiro } from './financeiro.js';
import { State } from '../core/state.js';
import { Money } from '../utils/money.js';

export const Vendas = {
  async loadAll() {
    State.vendas = await DB.getAll('vendas');
    State.vendas.sort((a, b) => new Date(b.data) - new Date(a.data));
    return State.vendas;
  },

  async get(id) {
    return await DB.get('vendas', id);
  },

  async save(data) {
    const now = new Date().toISOString();
    const itens = data.itens.map(item => ({
      produtoId: parseInt(item.produtoId),
      quantidade: parseInt(item.quantidade),
      precoUnitario: Money.parse(item.precoUnitario),
      desconto: Money.parse(item.desconto || 0)
    }));

    const subtotal = itens.reduce((s, i) => s + i.precoUnitario * i.quantidade, 0);
    const descontoTotal = Money.parse(data.desconto);
    const total = subtotal - descontoTotal;

    const payload = {
      ...data,
      itens,
      subtotal,
      desconto: descontoTotal,
      total,
      data: data.data,
      createdAt: data.id ? data.createdAt : now,
      updatedAt: now
    };

    // Remove id se for null/undefined para autoIncrement funcionar
    if (!payload.id) delete payload.id;

    if (data.id) {
      payload.id = parseInt(data.id);
      // Edição de venda: reverte estoque antigo, aplica novo
      const vendaAntiga = await Vendas.get(payload.id);
      if (!vendaAntiga) throw new Error('Venda original não encontrada');

      // 1. Estorna estoque dos itens antigos. Isso também restaura itens únicos
      // que haviam ficado esgotados pela venda original.
      for (const item of vendaAntiga.itens) {
        await Produtos.adjustStock(item.produtoId, item.quantidade, { estorno: true });
      }

      // 2. Valida estoque para novos itens (já com o antigo devolvido)
      for (const item of itens) {
        const produto = await Produtos.get(item.produtoId);
        if (!produto) throw new Error(`Produto não encontrado: ${item.produtoId}`);
        if (produto.quantidade < item.quantidade) {
          throw new Error(`Estoque insuficiente para "${produto.nome}". Disponível: ${produto.quantidade}`);
        }
      }

      // 3. Aplica baixa dos novos itens
      for (const item of itens) {
        await Produtos.adjustStock(item.produtoId, -item.quantidade);
      }

      // 4. Atualiza financeiro: atualiza a entrada existente (não cria estorno)
      const nomesVenda = itens.map(i => {
        const prod = Produtos.getNome(i.produtoId);
        return `${prod} (${i.quantidade}x)`;
      }).join(', ');
      await Financeiro.updateByOrigem('venda', payload.id, {
        tipo: 'entrada',
        categoria: 'venda',
        valor: total,
        descricao: `Venda: ${nomesVenda}`,
        data: data.data
      });

      await DB.put('vendas', payload);
    } else {
      // NOVA VENDA: valida estoque antes de baixar
      for (const item of itens) {
        const produto = await Produtos.get(item.produtoId);
        if (!produto) throw new Error(`Produto não encontrado: ${item.produtoId}`);
        if (produto.quantidade < item.quantidade) {
          throw new Error(`Estoque insuficiente para "${produto.nome}". Disponível: ${produto.quantidade}`);
        }
      }
      const id = await DB.add('vendas', payload);
      payload.id = id;

      // Atualiza estoque (baixa)
      for (const item of itens) {
        await Produtos.adjustStock(item.produtoId, -item.quantidade);
      }

      // Financeiro: entrada (venda)
      const nomesVenda = itens.map(i => {
        const prod = Produtos.getNome(i.produtoId);
        return `${prod} (${i.quantidade}x)`;
      }).join(', ');
      await Financeiro.add({
        tipo: 'entrada',
        categoria: 'venda',
        valor: total,
        descricao: `Venda: ${nomesVenda}`,
        origem: 'venda',
        origemId: payload.id,
        data: data.data
      });
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    const vendaId = parseInt(id);
    const venda = State.vendas.find(v => v.id === vendaId || String(v.id) === String(id));
    if (!venda) throw new Error('Venda não encontrada');

    console.log('[VENDAS DELETE] Iniciando exclusão da venda', vendaId, 'Itens:', venda.itens);

    // Estorna estoque. A exclusão desfaz a venda e restaura inclusive o
    // item único que ficou esgotado por esta movimentação.
    for (const item of venda.itens) {
      console.log('[VENDAS DELETE] Ajustando estoque para produto', item.produtoId, 'Delta:', item.quantidade, 'Estorno: true');
      await Produtos.adjustStock(item.produtoId, item.quantidade, { estorno: true });
    }

    // Estorna financeiro
    await Financeiro.estornar({ tipo: 'venda', origemId: venda.id }, 'Exclusão de venda');

    await DB.delete('vendas', parseInt(id));
    await this.loadAll();
  }
};