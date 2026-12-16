/**
 * Model Produtos - Estoque
 * Comportamento idêntico à versão monolítica
 */
import { DB } from '../database/db.js';
import { Money } from '../utils/money.js';
import { State } from '../core/state.js';

export const Produtos = {
  async loadAll() {
    State.produtos = await DB.getAll('produtos');
    return State.produtos;
  },

  async get(id) {
    return await DB.get('produtos', id);
  },

  async save(data) {
    const now = new Date().toISOString();
    const payload = {
      ...data,
      custo: Money.parse(data.custo),
      venda: Money.parse(data.venda),
      unico: !!data.unico,
      // Um item único sempre nasce com uma unidade e não pode ser reposto.
      quantidade: data.unico ? 1 : (parseInt(data.quantidade) || 0),
      updatedAt: now
    };

    // Remove id se for novo (para autoIncrement funcionar)
    if (data.id) {
      payload.id = parseInt(data.id);
      payload.createdAt = data.createdAt || now;
      await DB.put('produtos', payload);
    } else {
      delete payload.id; // Importante: não incluir id para autoIncrement
      payload.createdAt = now;
      const id = await DB.add('produtos', payload);
      payload.id = id;
    }
    await this.loadAll();
    return payload;
  },

  async delete(id) {
    // Verifica se tem movimentações
    const compras = await DB.getByIndex('compras', 'produtoId', parseInt(id));
    const vendas = State.vendas.filter(v => v.itens.some(i => i.produtoId === parseInt(id)));
    const catiras = State.catiras.filter(c =>
      c.entregueId === parseInt(id) || c.recebidoId === parseInt(id)
    );
    const rolos = State.rolos.filter(r =>
      r.entregues.some(i => i.produtoId === parseInt(id)) ||
      r.recebidos.some(i => i.produtoId === parseInt(id))
    );

    if (compras.length || vendas.length || catiras.length || rolos.length) {
      throw new Error('Produto possui movimentações. Não pode ser excluído.');
    }

    await DB.delete('produtos', parseInt(id));
    await this.loadAll();
  },

  async adjustStock(produtoId, delta, options = {}) {
    const produto = await this.get(produtoId);
    if (!produto) throw new Error('Produto não encontrado');
    
    console.log(`[STOCK ADJUST] Produto ID ${produtoId} (Único: ${produto.unico}): Qtd Atual: ${produto.quantidade}, Delta: ${delta}, Estorno: ${!!options.estorno}`);
    
    // Um item único não pode ser reposto em uma nova movimentação. A única
    // exceção é o estorno da movimentação que o esgotou, pois ela é desfeita.
    if (produto.unico && (Number(produto.quantidade) || 0) <= 0 && delta > 0 && !options.estorno) {
      throw new Error(`O item único "${produto.nome}" está esgotado e não pode ser reposto`);
    }
    // Quantidade pode vir do IndexedDB como texto em cadastros antigos.
    // Normalizar evita casos como "0" + 1 e garante a restauração correta.
    const quantidadeAtual = Number(produto.quantidade) || 0;
    const novaQtd = quantidadeAtual + Number(delta);
    if (novaQtd < 0) throw new Error('Estoque não pode ficar negativo');
    produto.quantidade = novaQtd;
    produto.updatedAt = new Date().toISOString();
    await DB.put('produtos', produto);
    await this.loadAll();
    return produto;
  },

  getNome(id) {
    // IDs podem vir como string do formulário ou como número do IndexedDB.
    // Normalizar para Number() evita comparar string com número e exibir #ID.
    const idNormalizado = Number(id);
    const p = State.produtos.find(x => Number(x.id) === idNormalizado);
    return p ? p.nome : 'Produto removido';
  },

  getValorVenda(id) {
    const p = State.produtos.find(x => x.id === id);
    return p ? p.venda : 0;
  },

  getValorCusto(id) {
    const p = State.produtos.find(x => x.id === id);
    return p ? p.custo : 0;
  }
};