# BriqueOS Lite

Sistema local de gestão para quem vive de brique: estoque, compras, vendas, catira, rolos e caixa — tudo no navegador, sem servidor e sem internet.

Os dados ficam armazenados no **IndexedDB** da sua máquina. Nada é enviado para fora. Abra o `index.html` e o banco é criado no primeiro uso.

> **Modo anônimo e alguns bloqueios de armazenamento podem impedir o IndexedDB.** Se a tela avisar "Erro ao inicializar", abra numa janela normal do navegador.

---

## 🚀 Como usar

1. Baixe ou clone este repositório.
2. Abra o `index.html` no Chrome, Firefox, Edge ou Safari.
   - Precisa ser servido via HTTP (por causa de ES Modules + IndexedDB):
     ```bash
     python3 -m http.server 3000
     # ou
     npx serve .
     ```
   - Depois acesse `http://localhost:3000/index.html`
3. Cadastre os produtos e registre compras, vendas, trocas (catira/rolo) e movimentações financeiras.

---

## 📦 O que ele faz

| Área | O que acontece |
|------|----------------|
| **Dashboard** | Cards de resumo (estoque, vendas, compras, saldo, movimentações hoje), métricas do dia, gráfico semanal de lucro com escala linear e linha zero dinâmica, últimas 10 movimentações. |
| **Estoque** | Nome, código, categoria, estado, quantidade, custo, preço de venda e observações. Busca por nome, código ou categoria. Indicador de item único (disponível/esgotado). |
| **Compras** | Entra quantidade no estoque e lança a saída no caixa, no mesmo passo. Custo unitário calculado automaticamente. Opção de cadastrar produto novo na hora da compra. |
| **Vendas** | Vários itens, preço e desconto por item, desconto da venda. Baixa o estoque e lança a entrada no caixa. Recusa se faltar peça. |
| **Catira** | Troca 1×1. Sai um item, entra outro (sempre produto novo cadastrado na hora). A diferença em dinheiro vira lançamento (positivo = recebeu, negativo = pagou). |
| **Rolos** | Troca N×M. Listas de entregues e recebidos, cada um com quantidade e valor. A diferença em dinheiro segue a mesma regra da catira. |
| **Financeiro** | Entradas e saídas manuais, filtro por tipo e período, totais e saldo. Estorno de lançamento cria o movimento oposto e preserva o histórico. Botão de reparar valores corrompidos. |
| **Backup** | Exporta um JSON com todas as stores. Importar substitui os dados atuais, depois de confirmação e checagem básica do arquivo. |
| **Configurações** | 9 temas visuais × modo claro/escuro (18 combinações), reset completo do sistema. |

**Atalhos de teclado:**
- `Esc` — fecha o modal aberto
- `Ctrl+N` — abre um novo registro da aba ativa
- `Ctrl+Shift+T` — alterna modo claro/escuro

---

## 📐 Arquitetura

HTML, CSS e JavaScript puro. Sem framework, sem build e sem dependência.

```
index.html          telas e modais
style.css           tema + 9 famílias × 2 modos (claro/escuro)
js/
  app.js            inicialização (ES Module)
  db.js             IndexedDB wrapper legado (compatibilidade)
  state.js          state global legado (compatibilidade)
  core/
    state.js        estado global único
    navigation.js   navegação entre views
  database/
    db.js           IndexedDB Wrapper (singleton)
  models/
    produtos.js     CRUD produtos + adjustStock (itens únicos)
    compras.js      CRUD compras + estoque + financeiro
    vendas.js       CRUD vendas + itens + desconto + financeiro
    catiras.js      CRUD catira + estoque + financeiro
    rolos.js        CRUD rolos + itens entregues/recebidos
    financeiro.js   CRUD financeiro + resumo + estorno
    categorias.js   categorias fixas (5)
  ui/
    modal.js        sistema de modais
    toast.js        notificações
    confirm.js      confirmação + estorno
    theme.js        sistema de temas
    helpers.js      seletores, formatadores, delegações de evento
  views/
    dashboard.js    dashboard + gráfico semanal
    estoque.js      view estoque
    compras.js      view compras
    vendas.js       view vendas
    catira.js       view catira
    rolos.js        view rolos
    financeiro.js   view financeiro + backup
    backup.js       exportar/importar/reset
```

O fluxo é direto: `db.init()` abre o banco, os models carregam as stores para o `State`, e a UI desenha a aba atual a partir desses caches.

### Stores do IndexedDB (banco `BriqueOSLite`, versão 2)

| Store | Conteúdo |
|-------|----------|
| `produtos` | Catálogo e quantidade atual |
| `compras` | Entradas de estoque |
| `vendas` | Saídas, com a lista de itens |
| `catiras` | Trocas 1×1 |
| `rolos` | Trocas N×M |
| `financeiro` | Automáticos, manuais e estornos |
| `categorias` | 5 categorias fixas |

---

## 💰 Regras de negócio

- Valores em **reais** (não centavos) — `Money.parse("15")` = 15 reais, `Money.parse("15,50")` = 15,50 reais.
- Estoque **nunca fica negativo**. Venda, catira e rolo param se faltar item.
- Estoque e financeiro andam juntos: uma operação atualiza os dois.
- Item **único**: quantidade sempre 1, não pode ser reposto (exceto estorno da venda que o esgotou).
- Código de produto, quando preenchido, é único.
- Campos obrigatórios são validados antes de gravar.
- Movimentação automática não some. O estorno fica registrado no financeiro.
- Exclusão de movimentação reverte o estoque conforme a origem (venda/compra/catira/rolo).

---

## 🎨 Temas

9 famílias × 2 modos (claro/escuro) = 18 combinações:

1. **Default** — azul/verde escuro (original BriqueOS)
2. **Solarized** — equilíbrio cromático (Ethan Schoonover)
3. **Old Money** — elegância clássica, serif, dourado
4. **Monokai** — vibrante, IDE
5. **Nord** — minimalismo ártico
6. **Tokyo Night** — cyberpunk noturno
7. **Dracula** — gótico moderno
8. **Neon** — cyberpunk futurista
9. **Dollar** — gravura monetária vintage

Alterne no botão de tema no cabeçalho ou na aba Configurações. A escolha é salva no `localStorage`.

---

## 💾 Backup

O JSON traz as sete stores e um `_meta` com data e versão. Valores continuam em reais.

```json
{
  "produtos": [...],
  "compras": [...],
  "vendas": [...],
  "catiras": [...],
  "rolos": [...],
  "financeiro": [...],
  "categorias": [...],
  "_meta": { "exportedAt": "2026-11-28T03:02:00.000Z", "version": 2 }
}
```

Para importar, o arquivo precisa das sete stores.

---

## 🛠️ Desenvolvimento

Não há build. Não há dependências. É só abrir o `index.html` em um servidor HTTP local.

```bash
# Rodar localmente
python3 -m http.server 3000
# ou
npx serve .

# Abrir no navegador
http://localhost:3000/index.html
```

Após alterar JS/CSS, use **Hard Refresh** (`Ctrl+Shift+R`) por causa do cache do navegador.

---

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

Uso livre, pessoal ou comercial. Sem garantias.

---

Feito para ficar simples: sem framework, sem build, JavaScript moderno e código que dá para ler.