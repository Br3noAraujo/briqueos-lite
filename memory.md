# BriqueOS Lite — Memory para OpenCode

> **Última atualização:** 2026-12-16  
> **Versão:** 1.2.0  
> **Branch:** main | **Tag:** v1.2.0  
> **GitHub:** https://github.com/Br3noAraujo/briqueos-lite  
> **Local:** http://localhost:3000/

---

## 🎯 Estado Atual do Projeto

### ✅ Funcionalidades Implementadas
- **CRUD de Categorias** (hierárquico, drag-and-drop desktop)
- **Lançamentos** (entrada/saída, categorias, anexos)
- **Rolos** (catira/brique, dois lados, totais)
- **Dashboard** (cards, gráficos, filtros)
- **Busca global** (Ctrl+K)
- **Temas** (9 opções + modo Claro/Escuro separado, persistente)
- **Header sticky** (desktop: `position:sticky`; mobile: `position:fixed` + ResizeObserver)
- **Drawer mobile** (z-index ajustado quando aberto)
- **Grip SVG** (6 pontos, grade 2×3) — **oculto no mobile**
- **Backup local** (versions/ + ToGit/)

---

## 🔑 Decisões de Arquitetura

| Tópico | Decisão |
|--------|---------|
| **Header Desktop** | `.header { position: sticky; top: 0; z-index: 9999; }` |
| **Header Mobile** | `.header { position: fixed; top: 0; left: 0; right: 0; }` + `ResizeObserver` define `--mobile-header-height` → `body { padding-top: var(--mobile-header-height); }` |
| **Tema** | 9 temas no seletor visual (header) + select Claro/Escuro (Configurações). Persistência: `localStorage` (`briqueos-theme`, `briqueos-mode`) |
| **Drag & Drop** | Desktop apenas (HTML5 Drag API). Mobile: grip oculto (`.cat-grip { display: none !important }` @media ≤768px) |
| **Ícones** | SVG inline (grip, header actions). Sem font-awesome/externo |
| **Build** | Nenhum (vanilla JS/CSS/HTML). Servidor: `npx serve .` |

---

## 📁 Estrutura de Arquivos Relevante

```
/home/breno/Projetos/BriqueOS-Lite/
├── index.html          # HTML principal (~2000 linhas)
├── style.css           # Estilos (~4800 linhas)
├── js/
│   ├── app.js          # Lógica principal (~1500 linhas)
│   ├── ui/
│   │   └── theme.js    # Tema/modo (inicialização, seletores, persistência)
│   └── ...
├── assets/             # Ícones, manifest
├── package.json        # v1.2.0
├── README.md           # Sem referências a vercel.app
├── LICENSE             # MIT
├── versions/           # Backups .tar.gz timestampados
└── ToGit/              # Mirror para git push (fora do repo principal)
```

---

## 🎨 CSS Mobile — Categorias (≤768px)

```css
/* Grip oculto — drag não é touch-friendly */
@media (max-width: 768px) {
  .cat-grip { display: none !important; }
}

/* Botões padrão 28×28px, linha horizontal flex */
.cat-btn { width: 28px; height: 28px; min-width: 28px; }
.cat-btn-group { display: flex; gap: 0.25rem; }

/* Linha: indent(16px/nível) + grip + toggle + nome(flex:1) + badge + botões */
.cat-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; }

/* Lista com scroll interno */
#lista-categorias { max-height: 340px; overflow: auto; }
```

---

## 🔧 Comandos Úteis

```bash
# Dev server
npx serve .                    # porta 3000

# Backup versionado
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
tar -czf versions/briqueos-lite-${TIMESTAMP}.tar.gz index.html style.css js assets package.json README.md LICENSE

# Push para GitHub (via ToGit mirror)
cp index.html style.css js/app.js ToGit/
cd ToGit && git add . && git commit -m "msg" && git push origin main

# Ver versão no package.json
cat package.json | grep version
```

---

## ⚠️ Pontos de Atenção / Known Issues

1. **Drag-and-drop mobile** — Desabilitado intencionalmente (grip oculto). Touch DnD requer biblioteca ou Pointer Events customizados.
2. **Header mobile fixed** — `ResizeObserver` no `initMobileFixedHeader()` (js/app.js) recalcula altura em rotação/resize.
3. **Tema select sync** — Header (ícone sol/lua) ↔ Configurações (selects) sincronizados via `updateModoSelect()` + `setTheme()`.
4. **ToGit outside repo** — Pasta espelho para push; não é worktree.
5. **IndexedDB** — Dados persistem no navegador (`briqueos-*` stores). Limpar: DevTools → Application → IndexedDB → Delete.

---

## 📋 Próximos Passos Sugeridos

- [ ] Touch drag-and-drop para categorias (Pointer Events + sort)
- [ ] Export/Import JSON (backup manual)
- [ ] PWA (manifest + service worker)
- [ ] Testes automatizados (Playwright/Vitest)
- [ ] Documentação de API interna (js/app.js functions)

---

## 🔗 Links Rápidos

- **GitHub Repo:** https://github.com/Br3noAraujo/briqueos-lite
- **GitHub Releases:** https://github.com/Br3noAraujo/briqueos-lite/releases
- **Local Dev:** http://localhost:3000/
- **Backup Local:** `/home/breno/Projetos/BriqueOS-Lite/versions/`

---

## 💡 Como Restaurar Contexto no OpenCode

1. Abra este arquivo: `memory.md`
2. Rode: `npx serve .` (inicia localhost:3000)
3. Verifique `git log --oneline -5` no ToGit/
4. Leia `js/app.js` (renderNode, initMobileFixedHeader, tema)
5. Leia `style.css` (@media 768px, .cat-*, .header)

---

*Gerado automaticamente — atualize conforme o projeto evoluir.*