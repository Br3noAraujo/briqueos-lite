/**
 * Model Rolos
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Produtos } from './produtos.js';
import { Financeiro } from './financeiro.js';
import { State } from '../core/state.js';
import { Money } from '../utils/money.js';

export const Rolos = {
  async loadAll() {
    State.rolos = await DB.getAll('rolos');
    State.rolos.sort((a, b) => new Date(b.data) - new Date(a.data));
    return State.rolos;
  },

  async save(data) {
    const now = new Date().toISOString();
    const entregues = data.entregues.map(item => ({
      produtoId: parseInt(item.produtoId),
      quantidade: parseInt(item.quantidade),
      valor: Money.parse(item.valor)
    }));
    const recebidos = data.recebidos.map(item => ({
      produtoId: item.produtoId ? parseInt(item.produtoId) : null,
      nome: String(item.nome || '').trim(),
      quantidade: parseInt(item.quantidade),
      valor: Money.parse(item.valor)
    }));
    const dinheiro = Money.parse(data.dinheiro || 0);

    // Validações
    if (!entregues.length || !recebidos.length) {
      throw new Error('Informe ao menos um item de cada lado');
    }
    if (recebidos.some(item => !item.nome)) {
      throw new Error('Informe o nome de cada item recebido');
    }

    // Verifica estoque para itens entregues
    for (const item of entregues) {
      const produto = await Produtos.get(item.produtoId);
      if (!produto) throw new Error(`Produto não encontrado: ${item.produtoId}`);
      if (produto.quantidade < item.quantidade) {
        throw new Error(`Estoque insuficiente para "${produto.nome}". Disponível: ${produto.quantidade}`);
      }
    }

    const totalEntregue = entregues.reduce((s, i) => s + i.valor * i.quantidade, 0);
    const totalRecebido = recebidos.reduce((s, i) => s + i.valor * i.quantidade, 0);

    const payload = {
      ...data,
      entregues,
      recebidos,
      totalEntregue,
      totalRecebido,
      dinheiro,
      data: data.data,
      createdAt: data.id ? data.createdAt : now,
      updatedAt: now
    };

    // Remove id se for null/undefined para autoIncrement funcionar
    if (!payload.id) delete payload.id;

    if (data.id) {
      payload.id = parseInt(data.id);
      await DB.put('rolos', payload);
    } else {
      const id = await DB.add('rolos', payload);
      payload.id = id;

      // Atualiza estoque
      for (const item of entregues) {
        await Produtos.adjustStock(item.produtoId, -item.quantidade);
      }
      for (const item of recebidos) {
        // Item recebido em um rolo sempre é um novo produto, pois ele não
        // pertence ao estoque antes desta negociação.
        const novoProduto = await Produtos.save({
          nome: item.nome,
          categoria: 5, // Outros
          estado: 'ativo',
          quantidade: 0,
          custo: item.valor,
          venda: 0
        });
        item.produtoId = novoProduto.id;
        await Produtos.adjustStock(novoProduto.id, item.quantidade);
      }
      // Salva os IDs dos novos produtos criados nos itens recebidos.
      await DB.put('rolos', payload);

      // Financeiro se houver diferença
      if (dinheiro !== 0) {
        await Financeiro.add({
          tipo: dinheiro > 0 ? 'entrada' : 'saida',
          categoria: 'rolo',
          valor: Math.abs(dinheiro),
          descricao: `Rolo: ${entregues.length} item(s) entregues, ${recebidos.length} recebidos`,
          origem: 'rolo',
          origemId: payload.id,
          data: data.data
        });
      }
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    const roloId = parseInt(id);
    const rolo = State.rolos.find(r => r.id === roloId || String(r.id) === String(id));
    if (!rolo) throw new Error('Rolo não encontrado');

    // Estorna estoque. Itens entregues voltam ao estado que tinham antes do
    // rolo, inclusive itens únicos que ficaram esgotados nessa operação.
    for (const item of rolo.entregues) {
      await Produtos.adjustStock(item.produtoId, item.quantidade, { estorno: true });
    }
    for (const item of rolo.recebidos) {
      await Produtos.adjustStock(item.produtoId, -item.quantidade, { estorno: true });
    }

    // Estorna financeiro
    if (rolo.dinheiro !== 0) {
      await Financeiro.estornar({ tipo: 'rolo', origemId: rolo.id }, 'Exclusão de rolo');
    }

    await DB.delete('rolos', parseInt(id));
    await this.loadAll();
  }
};