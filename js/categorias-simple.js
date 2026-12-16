/**
 * Categorias CRUD Simples
 * - Armazena em localStorage
 * - Árvore plana com parentId
 * - Interface minimalista
 */
const CategoriasSimple = {
  STORAGE_KEY: 'briqueos_categorias',
  nextId: 1,

  // ----- Core Data -----
  getAll() {
    return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '[]');
  },

  saveAll(list) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(list));
  },

  getNextId(list) {
    return list.length ? Math.max(...list.map(c => c.id)) + 1 : 1;
  },

  // ----- CRUD -----
  create(nome, parentId = null) {
    const list = this.getAll();
    const cat = {
      id: this.getNextId(list),
      nome: nome.trim(),
      parentId,
      createdAt: new Date().toISOString()
    };
    list.push(cat);
    this.saveAll(list);
    return cat;
  },

  read(id) {
    return this.getAll().find(c => c.id === id);
  },

  update(id, data) {
    const list = this.getAll();
    const idx = list.findIndex(c => c.id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...data };
    this.saveAll(list);
    return list[idx];
  },

  delete(id) {
    const list = this.getAll();
    // não permite excluir se tem filhos
    const temFilhos = list.some(c => c.parentId === id);
    if (temFilhos) throw new Error('Categoria tem subcategorias');
    const filtered = list.filter(c => c.id !== id);
    this.saveAll(filtered);
    return true;
  },

  // ----- Tree Helpers -----
  getTree() {
    const list = this.getAll();
    const roots = list.filter(c => !c.parentId);
    const build = (parentId) => 
      list
        .filter(c => c.parentId === parentId)
        .map(c => ({ ...c, children: build(c.id) }));
    return roots.map(r => ({ ...r, children: build(r.id) }));
  },

  getOptions(selectId, excludeId = null) {
    const list = this.getAll();
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = '<option value="">— Nenhuma (raiz) —</option>';
    const walk = (cats, prefix = '') => {
      cats.forEach(c => {
        if (c.id !== excludeId) {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = `${prefix}${c.nome}`;
          select.appendChild(opt);
        }
        const filhos = list.filter(x => x.parentId === c.id);
        if (filhos.length) walk(filhos, prefix + '  └ ');
      });
    };
    walk(list.filter(c => !c.parentId));
  },

  // ----- UI -----
  renderTree(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const tree = this.getTree();
    const render = (nodes, depth = 0) => nodes.map(n => `
      <div class="cat-node" style="padding-left: ${depth * 20}px">
        <span>${n.nome}</span>
        <div class="cat-actions">
          <button onclick="CategoriasSimple.edit(${n.id})">✎</button>
          <button onclick="CategoriasSimple.remove(${n.id})" ${n.children?.length ? 'disabled' : ''}>🗑</button>
        </div>
      </div>
      ${n.children?.length ? render(n.children, depth + 1) : ''}
    `).join('');
    container.innerHTML = render(tree);
  },

  openModal(id = null) {
    const cat = id ? this.read(id) : null;
    const html = `
      <div class="modal-overlay active" onclick="CategoriasSimple.closeModal(event)">
        <div class="modal" onclick="event.stopPropagation()">
          <h3>${cat ? 'Editar' : 'Nova'} Categoria</h3>
          <input id="cat-nome" value="${cat?.nome || ''}" placeholder="Nome" required>
          <select id="cat-pai"></select>
          <div class="modal-btns">
            <button onclick="CategoriasSimple.save(${cat?.id || 0})">Salvar</button>
            <button onclick="CategoriasSimple.closeModal()">Cancelar</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    this.getOptions('cat-pai', cat?.id);
    if (cat) document.getElementById('cat-pai').value = cat.parentId || '';
    document.getElementById('cat-nome').focus();
  },

  closeModal(e) {
    if (e && e.target !== e.currentTarget) return;
    document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
  },

  save(id) {
    const nome = document.getElementById('cat-nome').value.trim();
    const parentId = document.getElementById('cat-pai').value || null;
    if (!nome) return alert('Nome obrigatório');
    try {
      id ? this.update(id, { nome, parentId: Number(parentId) }) : this.create(nome, Number(parentId));
      this.closeModal();
      this.renderTree('cat-tree');
    } catch (err) {
      alert(err.message);
    }
  },

  edit(id) {
    this.openModal(id);
  },

  remove(id) {
    if (!confirm('Excluir esta categoria?')) return;
    try {
      this.delete(id);
      this.renderTree('cat-tree');
    } catch (err) {
      alert(err.message);
    }
  },

  init(treeId, btnId) {
    this.renderTree(treeId);
    document.getElementById(btnId)?.addEventListener('click', () => this.openModal());
  }
};

// Expor globalmente
window.CategoriasSimple = CategoriasSimple;