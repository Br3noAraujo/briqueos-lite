# BriqueOS Lite

Sistema local para quem vive de brique: estoque, compras, vendas, catira, rolos e caixa — tudo no navegador, sem servidor e sem internet.

Os dados ficam no IndexedDB da máquina. Nada é enviado para fora. Abra o `index.html` e o banco é criado no primeiro uso.

---

## Como usar

1. Coloque a pasta do projeto em qualquer lugar.
2. Abra o `index.html` no Chrome, Firefox, Edge ou Safari.
3. Cadastre os produtos e registre compras, vendas e trocas.

O arquivo que o navegador executa é `js/app.js` (módulo ES). O `app.js` na raiz é a versão antiga, em um arquivo só, e não entra na tela atual.

> Modo anônimo e alguns bloqueios de armazenamento podem impedir o IndexedDB. Se a tela avisar “Erro ao inicializar”, abra numa janela normal.

---

## O que ele faz

| Área | O que acontece |
|------|----------------|
| **Dashboard** | Produtos, valor do estoque, vendas, compras, saldo e movimentações do dia. As dez últimas lançamentos ficam logo abaixo. |
| **Estoque** | Nome, código, categoria, estado, quantidade, custo, preço e observações. Busca por nome, código ou categoria. |
| **Compras** | Entra quantidade no estoque e lança a saída no caixa, no mesmo passo. |
| **Vendas** | Vários itens, preço e desconto por item, desconto da venda. Baixa o estoque e lança a entrada. Recusa se faltar peça. |
| **Catira** | Troca 1×1. Sai um item, entra outro. A diferença em dinheiro vira lançamento (positivo = recebeu, negativo = pagou). |
| **Rolos** | Troca N×M. Listas de entregues e recebidos, cada um com quantidade e valor. A diferença em dinheiro segue a mesma regra da catira. |
| **Financeiro** | Entradas e saídas manuais, filtro por tipo e período, totais e saldo. Estorno de lançamento automático cria o movimento oposto e preserva o histórico. |
| **Backup** | Exporta um JSON com todas as stores. Importar substitui os dados atuais, depois de confirmação e de uma checagem básica do arquivo. |

Atalhos: `Esc` fecha o modal aberto. `Ctrl+N` abre um novo registro da aba ativa.

---

## Regras

- Valores em **centavos** (inteiros), para não depender de ponto flutuante.
- Estoque **nunca fica negativo**. Venda, catira e rolo param se faltar item.
- Estoque e financeiro andam juntos: uma operação atualiza os dois.
- Movimentação automática não some. O estorno fica registrado.
- Código de produto, quando preenchido, é único.
- Campos obrigatórios são validados antes de gravar.

---

## Arquitetura

HTML, CSS e JavaScript puro. Sem framework, sem build e sem dependência.

```
index.html          telas e modais
style.css           tema escuro (variáveis no :root)
js/
  app.js            inicialização
  db.js             IndexedDB (BriqueOSLite, versão 1)
  state.js          caches em memória e estado da UI
  models/           produtos, compras, vendas, catiras, rolos, financeiro
  ui/               navegação, toast, modal, confirmação e um render por aba
  utils/            dinheiro, datas e formatação
```

O fluxo é direto: `db.init()` abre o banco, os models carregam as stores para o `State`, e a UI desenha a aba atual a partir desses caches.

| Store | Conteúdo |
|-------|----------|
| `produtos` | Catálogo e quantidade atual |
| `compras` | Entradas de estoque |
| `vendas` | Saídas, com a lista de itens |
| `catiras` | Trocas 1×1 |
| `rolos` | Trocas N×M |
| `financeiro` | Automáticos, manuais e estornos |

---

## Backup

O JSON traz as seis stores e um `_meta` com data e versão. Valores continuam em centavos.

```json
{
  "produtos": [
    {
      "id": 1,
      "nome": "Mesa antiga",
      "codigo": "M001",
      "categoria": "moveis",
      "estado": "bom",
      "quantidade": 2,
      "custo": 15000,
      "venda": 35000,
      "obs": ""
    }
  ],
  "compras": [],
  "vendas": [],
  "catiras": [],
  "rolos": [],
  "financeiro": [],
  "_meta": { "exportedAt": "2025-01-21T10:30:00.000Z", "version": 1 }
}
```

`15000` é R$ 150,00. Para importar, o arquivo precisa das seis stores.

---

## Personalizar

Cores em `style.css`:

```css
:root {
  --accent: #00d4aa;
  --danger: #ff6b6b;
  --warning: #ffd93d;
  --success: #6bcb77;
  --bg-primary: #1a1a2e;
  --bg-secondary: #16213e;
  --bg-card: #1e1e3f;
  --text-primary: #eaeaea;
}
```

Categorias e estados de conservação estão no `<select>` correspondente do `index.html` e nos mapas `formatCategoriaProduto` e `formatEstadoProduto` em `js/utils/helpers.js`.

Categorias atuais: móveis, decoração, livros, roupas, eletrônicos, brinquedos, ferramentas, outros.  
Estados: novo, como novo, bom, regular, ruim.

---

## Se algo falhar

| Sintoma | O que verificar |
|---------|-----------------|
| Erro ao inicializar | O navegador precisa de IndexedDB. Janela anônima costuma bloquear. |
| Dados sumiram | DevTools → Application → IndexedDB → `BriqueOSLite`. |
| Backup não importa | O JSON precisa de `produtos`, `compras`, `vendas`, `catiras`, `rolos` e `financeiro`. |
| Ficou lento | Exporte o backup, limpe o IndexedDB e importe de novo. |

---

Uso livre, pessoal ou comercial. Sem garantias.

Feito para ficar simples: sem framework, sem build, JavaScript moderno e código que dá para ler.
