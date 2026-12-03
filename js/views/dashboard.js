// js/views/dashboard.js
import { State } from '../core/state.js';
import { Produtos } from '../models/produtos.js';
import { Financeiro } from '../models/financeiro.js';
import { DateUtils } from '../utils/date-utils.js';
import { Money } from '../utils/money.js';
import { $, qs, escapeHtml, formatTipoFinanceiro } from '../utils/helpers.js';

/**
 * Calcula o lucro de uma venda baseando-se no custo dos produtos no momento da venda
 */
function calcularLucroVenda(venda) {
  let lucro = 0;
  for (const item of venda.itens) {
    const custoUnitario = Produtos.getValorCusto(item.produtoId) || 0;
    const precoVenda = item.precoUnitario || 0;
    lucro += (precoVenda - custoUnitario) * item.quantidade;
  }
  return lucro;
}

/**
 * Calcula métricas do dia atual
 */
function calcularMetricasHoje() {
  const hoje = DateUtils.todayInput();
  
  const comprasHoje = State.compras.filter(c => c.data === hoje).length;
  const vendasHoje = State.vendas.filter(v => v.data === hoje).length;

  let lucroHoje = 0;
  const vendasDoDia = State.vendas.filter(v => v.data === hoje);
  for (const v of vendasDoDia) {
    lucroHoje += calcularLucroVenda(v);
  }

  return { comprasHoje, vendasHoje, lucroHoje };
}

/**
 * Calcula lucro acumulado de um período
 */
function calcularLucroPeriodo(dataInicio, dataFim) {
  const vendasPeriodo = State.vendas.filter(v => v.data >= dataInicio && v.data <= dataFim);
  let lucro = 0;
  for (const v of vendasPeriodo) {
    lucro += calcularLucroVenda(v);
  }
  return lucro;
}

/**
 * Calcula ticket médio das vendas
 */
function calcularTicketMedio() {
  const vendasValidas = State.vendas.filter(v => v.total > 0);
  if (!vendasValidas.length) return 0;
  const totalVendas = vendasValidas.reduce((s, v) => s + (v.total || 0), 0);
  return totalVendas / vendasValidas.length;
}

/**
 * Gera dados para o gráfico semanal (Segunda a Domingo)
 */
function gerarDadosGraficoSemanal() {
  const hoje = new Date();
  const diaSemana = hoje.getDay(); // 0 = Domingo, 1 = Segunda, ...

  // Calcula a data da segunda-feira desta semana
  const diffParaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
  const segunda = new Date(hoje);
  segunda.setDate(hoje.getDate() + diffParaSegunda);

  const diasSemana = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const dados = [];

  // Helper para formatar Date como YYYY-MM-DD no horário LOCAL
  const toLocalDateStr = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const hojeStr = DateUtils.todayInput(); // já retorna local YYYY-MM-DD

  for (let i = 0; i < 7; i++) {
    const data = new Date(segunda);
    data.setDate(segunda.getDate() + i);
    const dataStr = toLocalDateStr(data);

    const lucro = calcularLucroPeriodo(dataStr, dataStr);
    const isHoje = dataStr === hojeStr;
    const isFuturo = data > hoje;

    dados.push({
      dia: diasSemana[i],
      data: dataStr,
      lucro,
      isHoje,
      isFuturo
    });
  }
  
  return dados;
}

/**
 * Renderiza o gráfico de barras semanal com escala linear e linha zero dinâmica
 */
function renderGraficoSemanal() {
  const container = $('#chart-lucro-semanal');
  const legend = $('#chart-legend');
  if (!container) return;
  
  const dados = gerarDadosGraficoSemanal();
  
  // 1. Determinar domínio dos valores (com margem de 10%)
  const lucros = dados.map(d => d.lucro);
  const maxPositivo = Math.max(0, ...lucros);
  const minNegativo = Math.min(0, ...lucros);
  
  // Margem visual (10% do range total)
  const rangeTotal = maxPositivo - minNegativo;
  const margem = rangeTotal * 0.1 || (maxPositivo || Math.abs(minNegativo) || 1) * 0.1;
  
  const domainMax = maxPositivo + margem;
  const domainMin = minNegativo - margem;
  const domainRange = domainMax - domainMin;
  
  // 2. Calcular posição da linha zero (em % da altura do gráfico, a partir do fundo)
  // zeroY = (0 - domainMin) / domainRange * 100
  const zeroLinePercent = ((0 - domainMin) / domainRange) * 100;
  
  // 3. Encontrar melhor e pior dia (excluindo futuros)
  const diasPassados = dados.filter(d => !d.isFuturo);
  const melhorDia = diasPassados.reduce((best, d) => !best || d.lucro > best.lucro ? d : best, null);
  const piorDia = diasPassados.reduce((worst, d) => !worst || d.lucro < worst.lucro ? d : worst, null);
  
  // 4. Definir linha zero no container
  container.style.setProperty('--zero-line', `${zeroLinePercent}%`);
  
  // 5. Renderizar barras
  container.innerHTML = dados.map(d => {
    const isPositivo = d.lucro > 0;
    const isNegativo = d.lucro < 0;
    const isZero = d.lucro === 0;
    
    const classColuna = isZero ? 'chart-bar__column--zero' : (isPositivo ? 'chart-bar__column--positive' : 'chart-bar__column--negative');
    const classLabel = d.isHoje ? 'chart-bar__label--today' : (d === melhorDia ? 'chart-bar__label--best' : (d === piorDia ? 'chart-bar__label--worst' : ''));
    
    let bottomPercent = zeroLinePercent;
    let heightPercent = 0;
    
    if (d.lucro !== 0) {
      // Mapeamento linear: valueY = (value - domainMin) / domainRange * 100
      const valueY = ((d.lucro - domainMin) / domainRange) * 100;
      
      if (isPositivo) {
        // Barra positiva: cresce para CIMA a partir da linha zero
        bottomPercent = zeroLinePercent;
        heightPercent = valueY - zeroLinePercent;
      } else {
        // Barra negativa: cresce para BAIXO a partir da linha zero
        bottomPercent = valueY;
        heightPercent = zeroLinePercent - valueY;
      }
    }
    
    // Garantir altura mínima visual para valores não-zero (1px mínimo)
    if (d.lucro !== 0 && heightPercent < 0.5) {
      heightPercent = 0.5;
    }
    
    const columnStyle = `bottom: ${bottomPercent}%; height: ${heightPercent}%;`;
    
    return `
      <div class="chart-bar" title="${d.dia}: ${Money.format(d.lucro)}">
        <span class="chart-bar__value">${d.lucro !== 0 ? Money.format(d.lucro) : ''}</span>
        <div class="chart-bar__column ${classColuna}" style="${columnStyle}"></div>
        <span class="chart-bar__label ${classLabel}">${d.dia}</span>
      </div>
    `;
  }).join('');
  
  // Legenda
  if (legend) {
    legend.innerHTML = `
      <span class="chart-legend__item">
        <span class="chart-legend__dot chart-legend__dot--positive"></span>
        Lucro positivo
      </span>
      <span class="chart-legend__item">
        <span class="chart-legend__dot chart-legend__dot--negative"></span>
        Prejuízo
      </span>
    `;
  }
  
  // Label do período
  const periodLabel = $('#chart-period-label');
  if (periodLabel) {
    const primeira = dados[0].data;
    const ultima = dados[6].data;
    periodLabel.textContent = `${DateUtils.format(primeira)} a ${DateUtils.format(ultima)}`;
  }
}


/**
 * Renderiza o Dashboard
 */
export function renderDashboard() {
  // Stats básicos
  const totalProdutos = State.produtos.reduce((s, p) => s + p.quantidade, 0);
  const valorEstoque = State.produtos.reduce((s, p) => s + p.venda * p.quantidade, 0);
  
  // Resumo geral (financeiro)
  const { entradas: todasEntradas, saidas: todasSaidas, saldo } = Financeiro.getResumo();

  // Total de Vendas: apenas categoria 'venda'
  const totalVendas = State.financeiro
    .filter(f => f.tipo === 'entrada' && f.categoria === 'venda')
    .reduce((s, f) => s + f.valor, 0);

  // Total de Compras: apenas categoria 'compra'
  const totalCompras = State.financeiro
    .filter(f => f.tipo === 'saida' && f.categoria === 'compra')
    .reduce((s, f) => s + f.valor, 0);

  // Movimentações hoje
  const hoje = DateUtils.todayInput();
  const movHoje = State.financeiro.filter(f => f.data === hoje).length;

  // Novas métricas do dia
  const { comprasHoje, vendasHoje, lucroHoje } = calcularMetricasHoje();
  
  // Dados semanais (calculados uma vez)
  const dadosSemanais = gerarDadosGraficoSemanal();
  const lucroSemanal = calcularLucroPeriodo(dadosSemanais[0].data, dadosSemanais[6].data);
  
  // Mês atual (formato local YYYY-MM-DD)
  const agora = new Date();
  const toLocalDateStr = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const inicioMes = toLocalDateStr(new Date(agora.getFullYear(), agora.getMonth(), 1));
  const fimMes = toLocalDateStr(new Date(agora.getFullYear(), agora.getMonth() + 1, 0));
  const lucroMensal = calcularLucroPeriodo(inicioMes, fimMes);
  
  const ticketMedio = calcularTicketMedio();

  // Helper para ajustar font-size baseado no comprimento do texto
  const ajustarFontSize = (id, valor) => {
    const el = $(id);
    el.textContent = valor;
    const len = valor.length;
    if (len > 14) el.style.fontSize = '1.1rem';
    else if (len > 11) el.style.fontSize = '1.3rem';
    else if (len > 8) el.style.fontSize = '1.5rem';
    else el.style.fontSize = '1.75rem';
  };

  // Atualiza cards básicos
  $('#stat-produtos').textContent = totalProdutos;
  const produtosDistintos = State.produtos.filter(p => p.quantidade > 0).length;
  $('#stat-produtos-distintos').textContent = produtosDistintos;
  ajustarFontSize('stat-valor-estoque', Money.format(valorEstoque));
  ajustarFontSize('stat-total-vendas', Money.format(totalVendas));
  ajustarFontSize('stat-total-compras', Money.format(totalCompras));
  ajustarFontSize('stat-saldo', Money.format(saldo));
  $('#stat-saldo').classList.toggle('positive', saldo >= 0);
  $('#stat-saldo').classList.toggle('negative', saldo < 0);
  $('#stat-mov-hoje').textContent = movHoje;

  // Novos cards de hoje
  $('#stat-compras-hoje').textContent = comprasHoje;
  $('#stat-vendas-hoje').textContent = vendasHoje;
  ajustarFontSize('stat-lucro-hoje', Money.format(lucroHoje));
  $('#stat-lucro-hoje').classList.toggle('positive', lucroHoje >= 0);
  $('#stat-lucro-hoje').classList.toggle('negative', lucroHoje < 0);

  // Cards de resumo
  ajustarFontSize('stat-lucro-semanal', Money.format(lucroSemanal));
  $('#stat-lucro-semanal').classList.toggle('positive', lucroSemanal >= 0);
  $('#stat-lucro-semanal').classList.toggle('negative', lucroSemanal < 0);

  ajustarFontSize('stat-lucro-mensal', Money.format(lucroMensal));
  $('#stat-lucro-mensal').classList.toggle('positive', lucroMensal >= 0);
  $('#stat-lucro-mensal').classList.toggle('negative', lucroMensal < 0);
  
  ajustarFontSize('stat-ticket-medio', Money.format(ticketMedio));

  // Renderiza gráfico semanal
  renderGraficoSemanal();

  // Últimas movimentações (últimas 10)
  const ultimas = State.financeiro.slice(0, 10);
  const tbody = $('#tabela-movimentacoes tbody');
  const empty = $('#empty-movimentacoes');

  if (!ultimas.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = ultimas.map(f => `
    <tr>
      <td>${DateUtils.format(f.data)}</td>
      <td><span class="badge badge-${f.tipo}">${formatTipoFinanceiro(f.tipo)}</span></td>
      <td>${formatTipoFinanceiro(f.categoria)}</td>
      <td>${escapeHtml(f.descricao)}</td>
      <td class="text-right ${f.tipo === 'entrada' ? 'text-success' : 'text-danger'}">
        ${f.tipo === 'entrada' ? '+' : '-'}${Money.format(f.valor)}
      </td>
      <td>${escapeHtml(f.origem || '-')}${f.origemId ? ` #${f.origemId}` : ''}</td>
      <td>
        <button class="btn btn-danger btn-sm btn-delete-mov" data-id="${f.id}" title="Excluir movimentação">🗑</button>
      </td>
    </tr>
  `).join('');

  // O handler do botão "limpar histórico" é registrado em setupEventListeners()
  // (js/app.js), evitando duplicidade de listeners.
}