/**
 * Utilitário de Reparação de Dados Corrompidos
 * Corrige valores financeiros que foram multiplicados por 10/100 devido ao bug do Money.parse
 */
import { DB } from '../database/db.js';
import { Money } from './money.js';

export const Repair = {
  /**
   * Detecta e corrige valores corrompidos na tabela financeiro
   * O bug: Money.parse(27.9) virava 279 (removia o ponto decimal)
   * Critério: valores de 'compra' (saida) que parecem 10x maiores que o esperado
   */
  async corrigirFinanceiroCompras() {
    const todos = await DB.getAll('financeiro');
    let corrigidos = 0;
    const detalhes = [];

    for (const f of todos) {
      // Só olha saídas de compra (não estornos)
      if (f.tipo === 'saida' && f.categoria === 'compra' && f.origem !== 'estorno') {
        const valor = f.valor;
        
        // Heurística: se o valor é inteiro e > 100, e o último dígito não é 0,
        // provavelmente era um decimal (ex: 279 era 27.9, 2599 era 25.99)
        if (Number.isInteger(valor) && valor > 100 && valor % 10 !== 0) {
          // Tenta dividir por 10
          const candidato1 = valor / 10;
          // Tenta dividir por 100
          const candidato2 = valor / 100;
          
          // Escolhe o que faz mais sentido (tem 2 casas decimais ou 1)
          let valorCorrigido = null;
          if (Number.isInteger(candidato1 * 100)) {
            // 279 -> 27.9 (1 casa decimal) ou 2599 -> 25.99 (2 casas)
            valorCorrigido = Math.round(candidato1 * 100) / 100;
          } else if (Number.isInteger(candidato2 * 100)) {
            valorCorrigido = Math.round(candidato2 * 100) / 100;
          }
          
          if (valorCorrigido && valorCorrigido < valor) {
            const original = f.valor;
            f.valor = valorCorrigido;
            await DB.put('financeiro', f);
            corrigidos++;
            detalhes.push({ id: f.id, original, corrigido: valorCorrigido, descricao: f.descricao });
          }
        }
      }
    }

    return { corrigidos, detalhes };
  },

  /**
   * Corrige todos os valores que parecem corrompidos (heurística ampla)
   */
  async corrigirTodosFinanceiro() {
    const todos = await DB.getAll('financeiro');
    let corrigidos = 0;
    const detalhes = [];

    for (const f of todos) {
      const valor = f.valor;
      
      // Se é inteiro grande e não múltiplo de 10, provavelmente corrompido
      if (Number.isInteger(valor) && valor > 100 && valor % 10 !== 0) {
        const candidato1 = valor / 10;
        const candidato2 = valor / 100;
        
        let valorCorrigido = null;
        if (Number.isInteger(candidato1 * 100)) {
          valorCorrigido = Math.round(candidato1 * 100) / 100;
        } else if (Number.isInteger(candidato2 * 100)) {
          valorCorrigido = Math.round(candidato2 * 100) / 100;
        }
        
        if (valorCorrigido && valorCorrigido < valor) {
          const original = f.valor;
          f.valor = valorCorrigido;
          await DB.put('financeiro', f);
          corrigidos++;
          detalhes.push({ id: f.id, original, corrigido: valorCorrigido, descricao: f.descricao, tipo: f.tipo, categoria: f.categoria });
        }
      }
    }

    return { corrigidos, detalhes };
  },

  /**
   * Mostra relatório de valores suspeitos sem alterar
   */
  async diagnosticarFinanceiro() {
    const todos = await DB.getAll('financeiro');
    const suspeitos = [];

    for (const f of todos) {
      const valor = f.valor;
      if (Number.isInteger(valor) && valor > 100 && valor % 10 !== 0) {
        suspeitos.push({
          id: f.id,
          valor,
          tipo: f.tipo,
          categoria: f.categoria,
          descricao: f.descricao,
          origem: f.origem,
          sugestao10: valor / 10,
          sugestao100: valor / 100
        });
      }
    }

    return suspeitos;
  }
};

// Disponibiliza no window para uso no console do navegador
if (typeof window !== 'undefined') {
  window.Repair = Repair;
}