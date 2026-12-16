/**
 * Renderizador de árvore recursivo reutilizável.
 *
 * Renderiza estruturas hierárquicas (pai → filhos) como listas aninhadas
 * (<ul>/<li>), com indentação baseada na profundidade, toggle de colapso
 * e proteção contra profundidade excessiva.
 *
 * Uso genérico:
 *   renderTree({ container, nodes, renderNode, getChildren, idField = 'id' })
 *
 * Uso específico de categorias:
 *   renderCategoriaTree({ containerId: 'arvore-categorias' })
 */
export const Tree = {
  // Profundidade máxima permitida para renderização (evita pilha profunda).
  MAX_DEPTH: 20,

  /**
   * Renderiza uma árvore de forma recursiva dentro de um container.
   * @param {Object} opts
   * @param {HTMLElement|string} opts.container elemento ou id do container
   * @param {Array} opts.nodes nós raiz (já em formato de árvore com `children`)
   * @param {Function} opts.renderNode(nodo, depth, index) → HTML de um nó
   * @param {Function} [opts.getChildren] função para obter filhos (se não vier em nodo.children)
   * @param {string} [opts.idField] campo de identificação
   * @param {number} [opts.maxDepth] profundidade máxima
   * @param {boolean} [opts.collapsible] permite colapsar/expandir nós
   */
  render(opts = {}) {
    const container = typeof opts.container === 'string' ? document.getElementById(opts.container) : opts.container;
    if (!container || !Array.isArray(opts.nodes)) return;

    const {
      renderNode,
      getChildren = (n) => (Array.isArray(n.children) ? n.children : []),
      idField = 'id',
      maxDepth = this.MAX_DEPTH,
      collapsible = false
    } = opts;

    const ul = document.createElement('ul');
    ul.className = 'tree-root';
    ul.style.paddingLeft = '0';
    ul.style.listStyle = 'none';
    ul.style.margin = '0';

    const visit = (nodo, depth, parentUl) => {
      if (depth > maxDepth) return;
      const li = document.createElement('li');
      li.className = 'tree-node';
      li.style.position = 'relative';
      li.style.padding = '0.25rem 0';
      li.style.lineHeight = '1.4';

      // Indicador de profundidade (linha visual à esquerda)
      const depthMarker = document.createElement('span');
      depthMarker.className = 'tree-depth';
      depthMarker.style.position = 'absolute';
      depthMarker.style.left = '0';
      depthMarker.style.top = '0.45rem';
      depthMarker.style.width = '6px';
      depthMarker.style.height = '6px';
      depthMarker.style.borderRadius = '2px';
      depthMarker.style.background = depth === 0 ? 'var(--accent)' : 'var(--border-color)';
      li.appendChild(depthMarker);

      // Conteúdo do nó
      const content = document.createElement('span');
      content.className = 'tree-content';
      content.style.display = 'inline-flex';
      content.style.alignItems = 'center';
      content.style.gap = '0.5rem';
      content.style.paddingLeft = `${depth * 1.15 + 1}rem`;
      content.innerHTML = renderNode ? renderNode(nodo, depth) : String(nodo.nome || nodo);

      // Toggle de colapso
      let toggleBtn = null;
      const filhos = getChildren(nodo);
      if (collapsible && filhos.length > 0) {
        toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'tree-toggle';
        toggleBtn.setAttribute('aria-expanded', 'true');
        toggleBtn.style.background = 'none';
        toggleBtn.style.border = 'none';
        toggleBtn.style.cursor = 'pointer';
        toggleBtn.style.fontSize = '0.75rem';
        toggleBtn.style.lineHeight = '1';
        toggleBtn.style.padding = '0.125rem';
        toggleBtn.textContent = '▾';
        toggleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
          toggleBtn.setAttribute('aria-expanded', String(!expanded));
          toggleBtn.textContent = expanded ? '▸' : '▾';
          childUl.style.display = expanded ? 'none' : '';
        });
        content.prepend(toggleBtn);
      }

      li.appendChild(content);

      const childUl = document.createElement('ul');
      childUl.className = 'tree-children';
      childUl.style.paddingLeft = '1.5rem';
      childUl.style.margin = '0.25rem 0 0 0';
      childUl.style.borderLeft = '2px solid color-mix(in srgb, var(--border-color) 40%, transparent)';
      // Começa visível; o toggle de colapso controla a exibição após interação.
      childUl.style.display = '';

      for (let i = 0; i < filhos.length; i++) {
        visit(filhos[i], depth + 1, childUl);
      }

      if (filhos.length > 0) li.appendChild(childUl);
      parentUl.appendChild(li);    };

    container.innerHTML = '';
    for (let i = 0; i < opts.nodes.length; i++) {
      visit(opts.nodes[i], 0, ul);
    }
    container.appendChild(ul);
  },

  /**
   * Renderiza especificamente a árvore de categorias de State.categorias.
   */
  renderCategoriaTree(opts = {}) {
    const { containerId = 'arvore-categorias', collapsible = true } = opts;
    const container = document.getElementById(containerId);
    if (!container) return;

    const nodes = Categorias.getTree({ maxDepth: 12 });

    const renderNode = (nodo, depth) => {
      const nome = escapeHtml(nodo.nome || '');
      const totalProdutos = (nodo._produtos || 0);
      const sufixo = totalProdutos ? `<span class="tree-count" style="font-size:0.75rem;color:var(--text-muted);">(${totalProdutos})</span>` : '';
      const podeRemover = nodo.children.length === 0;
      const btns = `
        <button class="tree-btn tree-btn-edit" data-id="${nodo.id}" title="Editar">✎</button>
        <button class="tree-btn tree-btn-rem" data-id="${nodo.id}" title="${podeRemover ? 'Excluir' : 'Não é possível excluir (tem subcategorias ou produtos)'}" ${!podeRemover ? 'disabled' : ''}>🗑</button>
        <button class="tree-btn tree-btn-up" data-id="${nodo.id}" title="Subir ordem">▲</button>
        <button class="tree-btn tree-btn-down" data-id="${nodo.id}" title="Descer ordem">▼</button>
      `;
      return `<strong>${nome}</strong>${sufixo}<span style="float:right;">${btns}</span>`;
    };

    this.render({
      container,
      nodes,
      renderNode,
      collapsible,
      idField: 'id'
    });

    // Conecta eventos dos botões de ação da árvore
    this._bindTreeActions(container);

    // Mensagem quando não há hierarquia
    if (nodes.length === 0) {
      container.innerHTML = '<p class="tree-empty" style="color:var(--text-muted);font-size:0.875rem;padding:1rem;">Nenhuma categoria cadastrada.</p>';
    }
  },

  /**
   * Conecta os eventos de editar/remover/subir/descer nos botões da árvore.
   */
  _bindTreeActions(container) {
    container.querySelectorAll('.tree-btn-edit').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        if (window.abrirModalCategoria) window.abrirModalCategoria(id);
      };
    });
    container.querySelectorAll('.tree-btn-rem').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        const id = Number(btn.dataset.id);
        if (window.confirmExcluirCategoria) await window.confirmExcluirCategoria(id);
      };
    });
    container.querySelectorAll('.tree-btn-up').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        if (window.reordenarCategoria) await window.reordenarCategoria(id, 'up');
      };
    });
    container.querySelectorAll('.tree-btn-down').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        if (window.reordenarCategoria) await window.reordenarCategoria(id, 'down');
      };
    });
  }
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
