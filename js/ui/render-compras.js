/**
 * Render Compras
 */
import { State } from '../core/state.js';
import { DB } from '../database/db.js';
import { Compras } from '../models/index.js';
import { Produtos, Categorias } from '../models/index.js';
import { Money } from '../utils/index.js';
import { DateUtils } from '../utils/index.js';
import { escapeHtml } from '../utils/index.js';
import { qs, $ } from '../utils/index.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { Confirm } from './confirm.js';
import { renderDashboard } from './render-dashboard.js';
import { renderEstoque } from './render-estoque.js';
import { renderFinanceiro } from './render-financeiro.js';

export function renderCompras() {
  const termo = $('busca-compras').value.toLowerCase();
  const filtrados = State.compras.filter(c => {
    const prod = Produtos.getNome(c.produtoId);
    return prod.toLowerCase().includes(termo) ||
           (c.fornecedor && c.fornecedor.toLowerCase().includes(termo)) ||
           c.data.includes(termo);
  });

  const tbody = qs('#tabela-compras tbody');
  const empty = qs('#empty-compras');

  if (!filtrados.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = filtrados.map(c => {
    const prod = Produtos.getNome(c.produtoId);
    return `
      <tr>
        <td>${DateUtils.format(c.data)}</td>
        <td>${escapeHtml(prod)}</td>
        <td>${c.quantidade}</td>
        <td class="text-right">${Money.format(c.valorTotal)}</td>
        <td class="hide-mobile">${escapeHtml(c.fornecedor || '-')}</td>
        <td class="hide-mobile">${escapeHtml(c.pagamento)}</td>
        <td>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${c.id}" title="Excluir">🗑</button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteCompra(parseInt(btn.dataset.id)));
  });
}

export function openCompraModal() {
  const form = $('form-compra');
  form.reset();
  $('compra-id').value = '';
  $('compra-data').value = DateUtils.todayInput();
  $('modal-compra-title').textContent = 'Nova Compra';

  const select = $('compra-produto');
  select.innerHTML = '<option value="">Selecione um produto</option>' +
    '<option value="__novo__">+ Cadastrar novo item da compra</option>' +
    State.produtos.map(p => `<option value="${p.id}">${escapeHtml(p.nome)} (Estoque: ${p.quantidade})</option>`).join('');
  $('compra-novo-produto').style.display = 'none';
  $('compra-novo-nome').value = '';
  $('compra-sugestao-venda').style.display = 'none';
  $('compra-sugestoes').innerHTML = '';

  Modal.open('modal-compra');
}

/**
 * Calcula preço de venda com base na margem desejada (Opção B: margem sobre preço)
 * preco = custo / (1 - margem/100)
 */
function calcPrecoPorMargem(custo, margemPct) {
  if (margemPct >= 100) return null; // margem 100% ou mais = preço infinito
  return custo / (1 - margemPct / 100);
}

/**
 * Mostra sugestão de preço de venda após a compra (usando margem sobre preço)
 */
function showSugestaoPosCompra(produtoId, custoUnitario) {
  const produto = State.produtos.find(p => p.id === Number(produtoId));
  if (!produto) return;
  const box = $('compra-pos-venda');
  $('compra-pos-venda-info').innerHTML = `Produto: <strong>${escapeHtml(produto.nome)}</strong>`;
  
  // Margens sugeridas (sobre preço de venda)
  const margens = [20, 25, 30, 35, 40];
  $('compra-pos-venda-botoes').innerHTML = margens.map(margem => {
    const preco = calcPrecoPorMargem(custoUnitario, margem);
    if (!preco) return '';
    const lucro = preco - custoUnitario;
    return `<button type="button" class="btn btn-secondary btn-sm" data-margem="${margem}" data-preco="${preco}" title="Lucro: ${Money.format(lucro)}/un">Margem ${margem}% = ${Money.format(preco)}</button>`;
  }).join('');
  
  $('compra-pos-venda-botoes').querySelectorAll('button').forEach(btn => {
    btn.onclick = () => aplicarPrecoVendaPos(Number(btn.dataset.preco), Number(btn.dataset.margem), produto.id);
  });
  
  const input = $('compra-pct-custom-pos');
  const preview = $('compra-preview-custom');
  input.value = '';
  input.oninput = () => {
    const margem = parseFloat(input.value);
    if (!margem || margem < 1 || margem >= 100) { preview.textContent = ''; return; }
    const preco = calcPrecoPorMargem(custoUnitario, margem);
    const lucro = preco - custoUnitario;
    preview.textContent = `${Money.format(preco)} (Lucro: ${Money.format(lucro)}/un | Margem: ${margem}%)`;
  };
  $('btn-aplicar-custom-pos').onclick = () => {
    const margem = parseFloat(input.value);
    if (!margem || margem < 1 || margem >= 100) { Toast.error('Informe uma margem válida (1-99%)'); return; }
    const preco = calcPrecoPorMargem(custoUnitario, margem);
    aplicarPrecoVendaPos(preco, margem, produto.id);
  };
  $('btn-fechar-pos-venda').onclick = () => { box.style.display = 'none'; };
  box.style.display = 'block';
}

async function aplicarPrecoVendaPos(preco, margem, produtoId) {
  const produto = State.produtos.find(p => p.id === Number(produtoId));
  if (!produto) return;
  produto.venda = preco;
  try { 
    await DB.put('produtos', produto); 
    await Produtos.loadAll(); 
    renderEstoque(); 
    $('compra-pos-venda').style.display = 'none'; 
    Toast.success(`Preço atualizado: ${Money.format(preco)} (Margem ${margem}%)`); 
  }
  catch (err) { Toast.error('Erro ao atualizar: ' + err.message); }
}

async function handleNovoProdutoCompra() {
  const novoNome = $('compra-novo-nome').value.trim();
  const novaCategoria = $('compra-nova-categoria').value;
  if (!novoNome) { Toast.error('Informe o nome do produto'); return; }
  if (!novaCategoria) { Toast.error('Selecione uma categoria'); return; }
  
  try {
    // Cria novo produto no estoque
    const novoProduto = {
      nome: novoNome,
      codigo: null,
      categoria: novaCategoria,
      estado: 'ativo',
      quantidade: 1,
      compra: 0,
      venda: 0
    };
    const id = await Produtos.save(novoProduto);
    await Produtos.loadAll();
    
    // Atualiza o select para incluir o novo produto
    const select = $('compra-produto');
    const existingOption = select.querySelector(`option[value="__novo__"]`);
    if (existingOption) select.removeChild(existingOption);
    
    const newOption = document.createElement('option');
    newOption.value = id;
    newOption.textContent = escapeHtml(novoNome) + ' (Novo)';
    select.appendChild(newOption);
    
    // Seleciona o novo produto automaticamente
    select.value = id;
    $('compra-novo-produto').style.display = 'none';
    
    Toast.success('Produto "' + novoNome + '" cadastrado e selecionado');
  } catch (err) {
    Toast.error('Erro ao cadastrar produto: ' + err.message);
  }
}

async function confirmDeleteCompra(id) {
  Confirm.show('Excluir esta compra? O estoque será revertido e será criado um estorno financeiro.', async () => {
    try {
      await Compras.delete(id);
      renderCompras();
      renderEstoque();
      renderDashboard();
      renderFinanceiro();
      Toast.success('Compra excluída');
    } catch (err) { Toast.error(err.message); }
  });
}

export function initComprasListeners() {
  $('compra-produto').addEventListener('change', () => {
    $('compra-novo-produto').style.display = $('compra-produto').value === '__novo__' ? 'block' : 'none';
  });

  // Auto-calcula custo unitário ao digitar quantidade e valor total
  function updateCustoUnitario() {
    const qtd = parseInt($('compra-quantidade').value) || 1;
    const total = Money.parse($('compra-valor-total').value);
    if (qtd > 0 && total > 0) {
      const unitario = total / qtd;
      // Apenas atualiza estoque, não exibe mais custo unitário na interface
      $('compra-custo-unitario').textContent = 'R$ 0,00';
      $('compra-sugestao-venda').style.display = 'none';
    }
  }

  function showSugestoesVenda(custoUnitario) {
    const container = $('compra-sugestoes');
    const sugestoes = [20, 25, 30, 35, 40].map(margem => {
      const preco = calcPrecoPorMargem(custoUnitario, margem);
      const lucro = preco - custoUnitario;
      return `<button type="button" class="btn btn-secondary btn-sm btn-sugestao" data-preco="${preco}" data-margem="${margem}" style="font-size:.75rem; padding:.25rem .5rem;">
        Margem ${margem}% = ${Money.format(preco)}
      </button>`;
    }).join('');

    container.innerHTML = sugestoes + `
      <div style="display:flex; align-items:center; gap:.5rem; margin-left:auto;">
        <label style="font-size:.75rem; color:var(--muted);">Personalizado:</label>
        <input type="number" id="compra-pct-custom" min="1" max="500" step="1" placeholder="%" style="width:60px; padding:.2rem; font-size:.75rem;">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-aplicar-pct-custom" style="font-size:.75rem; padding:.25rem .5rem;">Aplicar</button>
      </div>
    `;

    // Botões de sugestão fixa
    container.querySelectorAll('.btn-sugestao').forEach(btn => {
      btn.addEventListener('click', () => aplicarPrecoVenda(parseInt(btn.dataset.preco), parseInt(btn.dataset.margem)));
    });

    // Botão personalizado
    $('btn-aplicar-pct-custom').addEventListener('click', () => {
      const margem = parseFloat($('compra-pct-custom').value);
      if (!margem || margem < 1 || margem >= 100) { Toast.error('Informe uma margem válida (1-99%)'); return; }
      const preco = calcPrecoPorMargem(custoUnitario, margem);
      aplicarPrecoVenda(preco, margem);
    });

    $('compra-sugestao-venda').style.display = 'block';
  }

  // Modifica aplicarPrecoVenda para aceitar __novo__
  async function aplicarPrecoVenda(preco, margem) {
    const produtoId = $('compra-produto').value;
    if (!produtoId) {
      Toast.error('Selecione um produto');
      return;
    }
    if (produtoId === '__novo__') {
      await handleNovoProdutoCompra();
      return;
    }
    const produto = State.produtos.find(p => p.id === Number(produtoId));
    if (!produto) return;

    produto.venda = preco;
    try {
      await DB.put('produtos', produto);
      await Produtos.loadAll();
      renderEstoque();
      Toast.success(`Preço de venda atualizado: ${Money.format(preco)} (Margem ${margem}%)`);
    }
    catch (err) { Toast.error('Erro ao atualizar: ' + err.message); }
  }

  $('btn-nova-compra').addEventListener('click', openCompraModal);
  $('busca-compras').addEventListener('input', renderCompras);
}