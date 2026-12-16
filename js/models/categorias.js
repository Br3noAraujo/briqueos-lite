/**
 * Model Categorias
 * Suporta hierarquia recursiva (pai/filho) com proteção contra ciclos
 * e limite de profundidade. Comportamento retrocompatível com o plano plano.
 */
import { DB } from '../database/db.js';
import { State } from '../core/state.js';
import { escapeHtml } from '../utils/helpers.js';

// Limite de profundidade da árvore para evitar estouro de pilha em estruturas profundas.
const MAX_DEPTH = 12;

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

    // Normaliza parentId: ausente/vazio → null (categoria raiz)
    if (payload.parentId === undefined || payload.parentId === '' || payload.parentId === null) {
      payload.parentId = null;
    } else {
      payload.parentId = Number(payload.parentId);
      if (!Number.isFinite(payload.parentId)) payload.parentId = null;
    }

    // Normaliza ordem: ausente → 0
    if (payload.ordem === undefined || payload.ordem === '' || payload.ordem === null) {
      payload.ordem = 0;
    } else {
      payload.ordem = Number(payload.ordem);
      if (!Number.isFinite(payload.ordem)) payload.ordem = 0;
    }

    // Protege contra ciclo: uma categoria não pode ser pai de si mesma nem de um ancestral.
    if (payload.id != null && payload.parentId != null) {
      const ciclo = this.detectarCiclo(Number(payload.parentId), Number(payload.id));
      if (ciclo) {
        throw new Error('Não é possível definir essa categoria como pai: criaria um ciclo na hierarquia.');
      }
    }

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
    const idNum = Number(id);
    // Verifica se há produtos vinculados a esta categoria ou a qualquer descendente.
    const desc = this.getDescendants(idNum).map(d => d.id);
    const idsParaVerificar = [idNum, ...desc];
    const produtosVinculados = State.produtos.filter(p => idsParaVerificar.includes(Number(p.categoria)));
    if (produtosVinculados.length > 0) {
      throw new Error('Não é possível excluir: existem produtos vinculados a esta categoria ou a suas subcategorias.');
    }
    // Verifica se não é a última categoria raiz (evita deixar o sistema sem categorias).
    const raizes = State.categorias.filter(n => n.parentId == null);
    if (raizes.length <= 1 && State.categorias.find(n => n.id === idNum).parentId == null) {
      throw new Error('Não é possível excluir a última categoria raiz.');
    }
    await DB.delete('categorias', idNum);
    await this.loadAll();
  },

  /**
   * Reordena uma categoria: altera seu campo `ordem` e, opcionalmente, seu pai.
   * @param {number} id id da categoria
   * @param {Object} opts { ordem?: number, parentId?: number|null }
   */
  async reordenar(id, opts = {}) {
    const idNum = Number(id);
    const node = State.categorias.find(n => n.id === idNum);
    if (!node) throw new Error('Categoria não encontrada.');

    // Preserva TODOS os campos do nó (inclui createdAt, updatedAt, etc.) e sobrescreve apenas o que muda
    const payload = { ...node };
    if (opts.ordem !== undefined) payload.ordem = Number(opts.ordem);
    if (opts.parentId !== undefined) {
      payload.parentId = opts.parentId == null ? null : Number(opts.parentId);
      // Protege contra ciclo ao mudar o pai
      if (payload.parentId != null) {
        const ciclo = this.detectarCiclo(payload.parentId, idNum);
        if (ciclo) throw new Error('Não é possível definir esse pai: criaria um ciclo na hierarquia.');
      }
    }

    // updatedAt será adicionado no save()
    await this.save(payload);
  },

  /**
   * Retorna as categorias organizadas em árvore (pai → filhos), de forma recursiva.
   * @param {Object} options
   * @param {number} options.maxDepth profundidade máxima (padrão 12)
   * @returns {Array} árvore de categorias com campo `children`, `depth` e `_produtos` (contagem)
   */
  getTree(options = {}) {
    const { maxDepth = MAX_DEPTH } = options;
    const nodes = State.categorias;

    // Pré-calcula contagem de produtos por categoria (inclui descendentes)
    const prodCount = new Map();
    for (const p of State.produtos) {
      const catId = Number(p.categoria);
      if (!catId) continue;
      // Conta para a categoria direta
      prodCount.set(catId, (prodCount.get(catId) || 0) + 1);
      // Conta para todos os ancestrais (subindo a árvore)
      let atual = catId;
      const visitados = new Set();
      while (atual && !visitados.has(atual)) {
        visitados.add(atual);
        const cat = nodes.find(n => n.id === atual);
        if (!cat || cat.parentId == null) break;
        atual = Number(cat.parentId);
        prodCount.set(atual, (prodCount.get(atual) || 0) + 1);
      }
    }

    const byId = new Map();
    for (const n of nodes) {
      byId.set(n.id, { ...n, children: [], depth: 0, _produtos: prodCount.get(n.id) || 0 });
    }

    const pais = new Map();   // childId -> parentId
    const raizes = [];
    for (const n of nodes) {
      const pid = n.parentId == null ? null : Number(n.parentId);
      if (pid === null || !byId.has(pid)) {
        raizes.push(n.id);
      } else {
        pais.set(n.id, pid);
      }
    }

    // Ordena raízes por ordem + nome (consistente com getChildren)
    raizes.sort((a, b) => {
      const na = byId.get(a);
      const nb = byId.get(b);
      if (na.ordem !== nb.ordem) return na.ordem - nb.ordem;
      return String(na.nome || '').localeCompare(nb.nome || '');
    });

    // Índice de filhos por pai (O(n))
    const filhos = new Map();
    for (const [cid, pid] of pais) {
      if (!filhos.has(pid)) filhos.set(pid, []);
      filhos.get(pid).push(cid);
    }

    const visit = (id, depth, ancestors) => {
      const node = byId.get(id);
      if (!node || ancestors.has(id)) return null; // nó ausente ou ciclo
      if (depth > maxDepth) {
        return { ...node, children: [], depth };
      }
      node.depth = depth;
      const novosAncestrais = new Set(ancestors);
      novosAncestrais.add(id);
      for (const cid of (filhos.get(id) || []).sort((a, b) => {
        const na = byId.get(a);
        const nb = byId.get(b);
        if (na.ordem !== nb.ordem) return na.ordem - nb.ordem;
        return String(na.nome || '').localeCompare(nb.nome || '');
      })) {
        const child = visit(cid, depth + 1, novosAncestrais);
        if (child) node.children.push(child);
      }
      return node;
    };

    const arvore = [];
    const raizVisitada = new Set();
    for (const id of raizes) {
      const node = visit(id, 0, raizVisitada);
      if (node) arvore.push(node);
    }
    return arvore;
  },

  /**
   * Retorna os filhos diretos de uma categoria (ou raízes se parentId for null).
   */
  getChildren(parentId = null) {
    const pid = parentId == null ? null : Number(parentId);
    return State.categorias
      .filter(n => {
        const nPid = n.parentId == null ? null : Number(n.parentId);
        return nPid === pid;
      })
      .sort((a, b) => {
        if (a.ordem !== b.ordem) return a.ordem - b.ordem;
        return String(a.nome || '').localeCompare(b.nome || '');
      });
  },

  /**
   * Retorna todos os descendentes de uma categoria, de forma recursiva.
   * @param {number} id id da categoria
   * @param {number} maxDepth profundidade máxima
   * @returns {Array}
   */
  getDescendants(id, maxDepth = MAX_DEPTH) {
    const idNum = Number(id);
    const resultado = [];
    const visit = (pid, depth, ancestors) => {
      if (depth > maxDepth) return;
      const filhos = this.getChildren(pid);
      for (const f of filhos) {
        if (ancestors.has(f.id)) continue; // protege contra ciclo
        resultado.push({ ...f, depth: depth + 1 });
        visit(f.id, depth + 1, new Set(ancestors).add(f.id));
      }
    };
    visit(idNum, 0, new Set([idNum]));
    return resultado;
  },

  /**
   * Retorna o caminho da raiz até a categoria informada (inclusive), recursivamente.
   * @returns {Array|null} lista da raiz para a categoria, ou null se não encontrar
   */
  getPath(id) {
    const idNum = Number(id);
    const node = State.categorias.find(n => n.id === idNum);
    if (!node) return null;
    const caminho = [];
    const visit = (atual, ancestors) => {
      if (!atual || ancestors.has(atual.id)) return false; // ciclo ou nó faltante
      caminho.unshift(atual);
      if (atual.parentId == null) return true; // chegou à raiz
      const pai = State.categorias.find(n => n.id === Number(atual.parentId));
      return visit(pai, new Set(ancestors).add(atual.id));
    };
    visit(node, new Set());
    return caminho.length ? caminho : null;
  },

  /**
   * Busca recursiva na árvore de categorias por termo (nome ou id).
   * Retorna os nós que correspondem, com o caminho até a raiz.
   */
  buscaRecursiva(termo) {
    const t = String(termo).toLowerCase().trim();
    if (!t) return [];
    const resultados = [];
    const arvore = this.getTree();
    const visit = (nodo, caminho) => {
      const nome = String(nodo.nome || '').toLowerCase();
      const corresponde = nome.includes(t) || String(nodo.id) === t;
      const novoCaminho = [...caminho, nodo];
      if (corresponde) {
        resultados.push({ nodo, caminho: novoCaminho.slice(0, -1), profundidade: nodo.depth });
      }
      for (const filho of (nodo.children || [])) {
        visit(filho, novoCaminho);
      }
    };
    for (const raiz of arvore) visit(raiz, []);
    return resultados;
  },

  /**
   * Detecta se definir `proposedParentId` como pai de `childId` criaria um ciclo.
   * Ciclo ocorre quando `childId` é ancestral de `proposedParentId` (ou é igual).
   * @returns {boolean}
   */
  detectarCiclo(proposedParentId, childId) {
    const ppid = Number(proposedParentId);
    const cid = Number(childId);
    if (ppid === cid) return true;
    // caminha do proposedParentId até a raiz; se encontrar childId → ciclo
    let atual = ppid;
    const visitados = new Set();
    while (atual != null && !visitados.has(atual)) {
      visitados.add(atual);
      const node = State.categorias.find(n => n.id === atual);
      if (!node) break;
      if (node.parentId == null) break;
      atual = Number(node.parentId);
      if (atual === cid) return true;
    }
    return false;
  },

  /**
   * Valida a integridade da hierarquia (detecta ciclos órfãos etc.).
   * @returns {Object} { valido: boolean, erros: string[] }
   */
  validateHierarchy() {
    const erros = [];
    const ids = new Set(State.categorias.map(n => n.id));
    for (const n of State.categorias) {
      if (n.parentId == null) continue;
      const pid = Number(n.parentId);
      if (!ids.has(pid)) {
        erros.push(`Categoria "${n.nome}" (id ${n.id}) referencia pai inexistente ${pid}.`);
      }
      if (this.detectarCiclo(pid, n.id)) {
        erros.push(`Categoria "${n.nome}" (id ${n.id}) forma ciclo com o pai ${pid}.`);
      }
    }
    return { valido: erros.length === 0, erros };
  },

  /**
   * Retorna <option>s com indentação visual da hierarquia para uso em <select>.
   */
  getOptionsHierarquico() {
    const linhas = [];
    const visit = (nodo, prefixo) => {
      linhas.push(`<option value="${nodo.id}">${prefixo}${escapeHtml(nodo.nome)}</option>`);
      for (const filho of (nodo.children || [])) {
        visit(filho, prefixo + '&nbsp;&nbsp;&nbsp;└ ');
      }
    };
    for (const raiz of this.getTree()) visit(raiz, '');
    return linhas.join('');
  },

  getNome(id) {
    const c = State.categorias.find(x => x.id === id);
    return c ? c.nome : 'Outros';
  },

  getOptions() {
    return State.categorias.map(c => `<option value="${c.id}">${escapeHtml(c.nome)}</option>`).join('');
  },

  async initDefaults() {
    // Categorias padrão se não existirem (todas raiz, sem pai)
    const existentes = await DB.getAll('categorias');
    if (existentes.length === 0) {
      const categoriasPadrao = [
        { nome: 'Celulares', tipo: 'produto', parentId: null, ordem: 1 },
        { nome: 'Veículos', tipo: 'produto', parentId: null, ordem: 2 },
        { nome: 'Elétricos', tipo: 'produto', parentId: null, ordem: 3 },
        { nome: 'Ferramentas', tipo: 'produto', parentId: null, ordem: 4 },
        { nome: 'Outros', tipo: 'produto', parentId: null, ordem: 5 }
      ];
      for (const cat of categoriasPadrao) {
        await DB.add('categorias', cat);
      }
      await this.loadAll();
    }
  }
};
