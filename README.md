# 🏪 BriqueOS Lite

### Seu brique organizado. Seu negócio sob controle.

Um sistema leve e intuitivo para gerenciar compras, vendas, estoque, catiras, rolos e financeiro.

Tudo em um só lugar. **100% offline, sem servidor e sem dependências externas.**

<p align="center">
  <a href="https://briqueos-lite.vercel.app/">🚀 ACESSAR BRIQUEOS LITE</a>
</p>

---

## ✨ O que é o BriqueOS Lite?

O BriqueOS Lite é um sistema de gerenciamento desenvolvido para quem trabalha com compra, venda, troca e revenda de produtos.

Criado para simplificar a rotina de pequenos comerciantes, permite controlar toda a operação do negócio sem depender de planilhas, sistemas pagos ou conexão com a internet.

**Simples de usar. Leve para executar. Seu, de verdade.**

## 🚀 Funcionalidades

|     | Módulo         | Descrição                                                 |
| :-: | -------------- | --------------------------------------------------------- |
|  📊 | **Dashboard**  | Visão geral do negócio, estoque, vendas, compras e saldo. |
|  📦 | **Estoque**    | Cadastre, organize, pesquise e controle seus produtos.    |
|  🛒 | **Compras**    | Registre aquisições e atualize automaticamente o estoque. |
|  💰 | **Vendas**     | Venda produtos, aplique descontos e controle as saídas.   |
|  🔄 | **Catiras**    | Gerencie trocas diretas de produtos (1×1).                |
|  🤝 | **Rolos**      | Organize negociações com múltiplos produtos (N×M).        |
|  💵 | **Financeiro** | Acompanhe entradas, saídas, movimentações e saldo.        |
|  🔐 | **Backup**     | Exporte e restaure seus dados através de arquivos JSON.   |

## 🎯 Feito para a realidade do brique

Não é apenas um controle de estoque.

O BriqueOS Lite foi pensado para operações comerciais que envolvem dinheiro, produtos e negociações.

- 📥 Comprou? O estoque é atualizado.
- 📤 Vendeu? O estoque é baixado.
- 🔄 Fez uma catira? Os produtos são movimentados.
- 🤝 Fez um rolo? Todos os itens são contabilizados.
- 💰 Recebeu ou pagou uma diferença? O financeiro registra.
- 📊 Quer conferir o negócio? Consulte o dashboard.

Tudo integrado, evitando lançamentos duplicados e divergências entre estoque e financeiro.

---

## 🔒 Privacidade em primeiro lugar

**Seus dados ficam no seu dispositivo.**

O BriqueOS Lite utiliza IndexedDB, o armazenamento nativo dos navegadores modernos.

<details>
<summary>🛡️ Como funciona?</summary>

- 🚫 Sem servidores externos.
- 🚫 Sem necessidade de cadastro.
- 🚫 Sem banco de dados remoto.
- 🚫 Sem dependência de conexão com a internet.
- ✅ Armazenamento local no navegador.
- ✅ Exportação e restauração dos dados.
- ✅ Controle sobre seus próprios registros.

**Importante:** os dados ficam vinculados ao navegador, perfil e origem utilizados. Limpar os dados do navegador ou trocar de dispositivo pode causar perda de acesso aos registros. Faça backups regularmente.

</details>

---

## ⚡ Como começar?

### 🌐 Opção 1 — Acessar online

Não precisa instalar nada!

👉 [**Abrir BriqueOS Lite**](https://briqueos-lite.vercel.app/)

### 💻 Opção 2 — Executar localmente

Clone o repositório:

```bash
git clone https://github.com/Br3noAraujo/briqueos-lite.git
```

Entre na pasta:

```bash
cd briqueos-lite
```

Abra o arquivo `index.html` em um navegador moderno.

Pronto! O banco de dados será inicializado automaticamente no primeiro acesso.

> 💡 Caso ocorram problemas ao abrir diretamente o arquivo, utilize um servidor HTTP local. Evite utilizar o modo anônimo, pois ele pode impedir o funcionamento do armazenamento.

---

## 🧠 Regras inteligentes

O sistema possui mecanismos para manter a consistência das operações:

| Regra                 | Proteção                                                |
| --------------------- | ------------------------------------------------------- |
| 💲 Valores monetários | Armazenados em centavos para evitar imprecisão decimal. |
| 📦 Estoque            | Não permite quantidades negativas.                      |
| 🚫 Vendas             | Bloqueadas quando não há estoque suficiente.            |
| 🔄 Catiras e rolos    | Validam os produtos envolvidos.                         |
| 🔗 Integração         | Operações comerciais atualizam o financeiro.            |
| 📝 Histórico          | Estornos preservam o registro da movimentação original. |
| 🏷️ Identificação     | Códigos de produtos não podem ser duplicados.           |

---

## 💾 Backup e restauração

Seus dados são importantes. Por isso, o sistema permite exportar e importar todas as informações.

**O backup inclui:**

- 📦 Produtos
- 🛒 Compras
- 💰 Vendas
- 🔄 Catiras
- 🤝 Rolos
- 💵 Financeiro

O arquivo é gerado em formato JSON.

<details>
<summary>📄 Ver estrutura de um backup</summary>

```json
{
  "produtos": [],
  "compras": [],
  "vendas": [],
  "catiras": [],
  "rolos": [],
  "financeiro": [],
  "_meta": {
    "exportedAt": "2025-01-21T10:30:00.000Z",
    "version": 1
  }
}
```

</details>

⚠️ **Atenção:** importar um backup substitui os dados atuais após confirmação. Preserve uma cópia antes de restaurar.

---

## 🛠️ Tecnologias utilizadas

O projeto utiliza tecnologias nativas da Web, priorizando simplicidade, desempenho e facilidade de manutenção.

| Tecnologia    | Utilização               |
| ------------- | ------------------------ |
| 🌐 HTML5      | Estrutura                |
| 🎨 CSS3       | Interface e estilização  |
| ⚙️ JavaScript | Lógica e funcionalidades |
| 🗄️ IndexedDB | Banco de dados local     |
| 📄 JSON       | Backup e restauração     |

**Filosofia técnica:**

- Sem frameworks.
- Sem processo obrigatório de build.
- Sem backend.
- Sem dependências externas obrigatórias.
- Código modular com JavaScript ES Modules.

---

## 📁 Estrutura do projeto

```text
briqueos-lite/
│
├── 📂 assets/
│
├── 📂 js/
│   ├── app.js
│   ├── db.js
│   ├── state.js
│   │
│   ├── 📂 models/
│   │   ├── produtos
│   │   ├── compras
│   │   ├── vendas
│   │   ├── catiras
│   │   ├── rolos
│   │   └── financeiro
│   │
│   ├── 📂 ui/
│   │
│   └── 📂 utils/
│
├── 📄 index.html
├── 🎨 style.css
├── 📄 package.json
├── 📘 README.md
└── 📜 LICENSE
```

> ℹ️ O `app.js` da pasta `js/` é o ponto de inicialização da aplicação atual. O `app.js` da raiz é uma implementação monolítica anterior.

---

## ⌨️ Atalhos de teclado

| Atalho     | Ação                       |
| ---------- | -------------------------- |
| `ESC`      | Fechar modal aberto        |
| `CTRL + N` | Novo registro na aba ativa |

---

## ❓ Problemas frequentes

<details>
<summary>⚠️ Erro ao inicializar</summary>

Verifique se o navegador permite IndexedDB. Evite janelas anônimas e configurações que bloqueiem o armazenamento local.

</details>

<details>
<summary>📭 Meus dados desapareceram</summary>

Confira se está utilizando o mesmo navegador, perfil e endereço de acesso. Se necessário, restaure um backup.

</details>

<details>
<summary>📂 Não consigo importar meu backup</summary>

Verifique se o arquivo JSON contém as seis estruturas obrigatórias: produtos, compras, vendas, catiras, rolos e financeiro.

</details>

<details>
<summary>🐢 O sistema está lento</summary>

Faça um backup antes de qualquer procedimento de limpeza do armazenamento local.

</details>

---

## 🤝 Contribua com o projeto

Encontrou um problema ou tem alguma ideia para melhorar o BriqueOS Lite?

Sua contribuição é bem-vinda!

- 🐛 [Reportar um problema](https://github.com/Br3noAraujo/briqueos-lite/issues)
- 💡 [Sugerir uma funcionalidade](https://github.com/Br3noAraujo/briqueos-lite/issues)
- ⭐ [Dar uma estrela no GitHub](https://github.com/Br3noAraujo/briqueos-lite)
- 🔧 Enviar um Pull Request

---

## 📜 Licença

O BriqueOS Lite é um software de código aberto distribuído sob a **Licença MIT**.

Você pode utilizar, copiar, modificar, distribuir, sublicenciar e comercializar o software, desde que mantenha o aviso de copyright e o texto da licença nas cópias ou partes substanciais do software.

Consulte o arquivo [`LICENSE`](LICENSE) para conhecer os termos completos.

---

## 👨‍💻 Desenvolvedor

**Br3noAraujo**

🔗 [GitHub](https://github.com/Br3noAraujo)

📦 [Repositório do projeto](https://github.com/Br3noAraujo/briqueos-lite)

🚀 [Acessar aplicação](https://briqueos-lite.vercel.app/)

---

<p align="center">

# 🏪 BriqueOS Lite

**Menos burocracia. Mais negócios.**

Feito para quem compra, vende, troca e vive de brique. 🤝

</p>

<sub>Licenciado sob MIT. Software fornecido sem garantias.</sub>
