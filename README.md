
# 🍰 Eldorado — Order Management System

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)

## 📌 Sobre o projeto

O Eldorado Order Management System é um sistema web desenvolvido para automatizar o gerenciamento de encomendas, clientes, produtos, pagamentos e processos de produção de uma panificadora.

O projeto surgiu a partir de uma necessidade empresarial real, buscando substituir processos manuais por uma solução centralizada, organizada e segura.

Este repositório apresenta uma versão demonstrativa do sistema, utilizando exclusivamente dados fictícios para fins de portfólio profissional.

## 🎯 Objetivos

- Automatizar o gerenciamento de encomendas.
- Centralizar informações de clientes e produtos.
- Facilitar o controle financeiro.
- Organizar a produção e a agenda de retiradas.
- Reduzir erros operacionais.
- Garantir rastreabilidade das operações.
- Proteger os dados por meio de autenticação e controle de acesso.

## 🚀 Funcionalidades

### Gerenciamento de encomendas

- Cadastro, consulta e edição de encomendas.
- Múltiplos produtos em uma única encomenda.
- Personalização individual dos produtos.
- Controle de quantidades, pesos e valores.
- Acompanhamento do status de produção.
- Cancelamento restrito ao administrador.

### Gerenciamento de clientes

- Cadastro de clientes.
- Edição e exclusão de registros.
- Pesquisa por nome e telefone.
- Proteção de registros vinculados a encomendas.

### Gerenciamento de produtos

- Cadastro de produtos e categorias.
- Controle de preços.
- Pesquisa e edição de produtos.
- Bloqueio de exclusão de produtos vinculados a pedidos.

### Controle financeiro

- Cálculo automático do valor total.
- Controle de entrada mínima de 50%.
- Registro de pagamentos parciais.
- Controle do saldo restante.
- Histórico de pagamentos.
- Validação contra pagamentos acima do saldo.
- Bloqueio de entrega sem quitação.

### Produção e agenda

- Agenda de retiradas.
- Fichas de produção.
- Instruções individuais por produto.
- Acompanhamento das etapas de produção.
- Emissão e impressão de comprovantes.
- Compartilhamento de comprovantes pelo WhatsApp.

### Segurança e administração

- Autenticação de usuários.
- Criptografia de senhas por hash bcrypt.
- Sessões persistentes utilizando SQLite.
- Controle de acesso por perfil.
- Proteção de rotas da API.
- Limitação de tentativas de login.
- Cabeçalhos de segurança com Helmet.
- Histórico de operações.
- Backup e validação de integridade do banco.

## 🛠️ Tecnologias utilizadas

| Tecnologia | Finalidade |
|---|---|
| JavaScript | Linguagem principal |
| Node.js | Ambiente de execução back-end |
| Express.js | Desenvolvimento da API REST |
| SQLite | Banco de dados relacional |
| HTML5 | Estrutura das interfaces |
| CSS3 | Estilização das interfaces |
| bcryptjs | Hash de senhas |
| express-session | Gerenciamento de sessões |
| Helmet | Cabeçalhos de segurança |
| express-rate-limit | Limitação de requisições |
| dotenv | Variáveis de ambiente |
| node-cron | Agendamento de backups |
| Git | Controle de versão |

## 🏗️ Arquitetura do sistema

O projeto utiliza uma arquitetura em camadas, com separação entre interface, rotas, middlewares, controllers e persistência de dados.

```mermaid
flowchart TD
    A[Interface Web] --> B[API REST - Express]
    B --> C[Middlewares]
    C --> D[Controllers]
    D --> E[Regras de Negócio]
    E --> F[(SQLite)]
    D --> G[Histórico de Operações]
    F --> H[Backup e Integridade]
```

## 📂 Estrutura do projeto

```text
eldorado-portfolio/
│
├── controllers/
├── database/
│   └── database.js
├── middlewares/
├── public/
├── routes/
├── scripts/
│   └── seed.js
├── utils/
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── server.js
```

| Diretório | Responsabilidade |
|---|---|
| controllers | Processamento das requisições e regras de negócio |
| database | Estrutura e conexão com o banco de dados |
| middlewares | Autenticação e autorização |
| public | Interface web |
| routes | Definição dos endpoints |
| scripts | Automação e dados demonstrativos |
| utils | Funções auxiliares, sessões, backup e integridade |

## 🗄️ Modelagem do banco de dados

O banco de dados relacional utiliza chaves primárias, chaves estrangeiras, índices e restrições de integridade.

```mermaid
erDiagram
    CLIENTES ||--o{ ENCOMENDAS : realiza
    ENCOMENDAS ||--|{ ITENS_ENCOMENDA : contem
    PRODUTOS ||--o{ ITENS_ENCOMENDA : integra
    PRODUTOS ||--o{ ENCOMENDAS : referencia_principal
    ENCOMENDAS ||--o{ PAGAMENTOS : recebe
    USUARIOS ||--o{ HISTORICO_OPERACOES : registra

    CLIENTES {
        int id PK
        string nome
        string telefone
    }

    PRODUTOS {
        int id PK
        string nome
        string categoria
        int preco_centavos
    }

    ENCOMENDAS {
        int id PK
        int cliente_id FK
        int produto_id FK
        int valor_total_centavos
        string status
        string data_retirada
        string hora_retirada
    }

    ITENS_ENCOMENDA {
        int id PK
        int encomenda_id FK
        int produto_id FK
        int quantidade
        float peso
        int valor_total_centavos
    }

    PAGAMENTOS {
        int id PK
        int encomenda_id FK
        int valor_centavos
        string forma_pagamento
    }

    USUARIOS {
        int id PK
        string nome
        string usuario
        string senha_hash
        string perfil
        int ativo
    }

    HISTORICO_OPERACOES {
        int id PK
        int usuario_id FK
        string operacao
        string modulo
        string data_hora
    }

    CONFIGURACOES {
        string chave PK
        string valor
    }
```

## 🔄 Fluxo de uma encomenda

```mermaid
flowchart TD
    A[Nova encomenda] --> B[Pendente]
    B --> C[Entrada mínima de 50%]
    C --> D[Confirmado]
    D --> E[Em produção]
    E --> F[Pronto]
    F --> G{Pagamento quitado?}
    G -->|Não| H[Aguardar pagamento]
    H --> G
    G -->|Sim| I[Entregue]
```

## 🔌 Principais endpoints da API

| Método | Endpoint | Descrição |
|---|---|---|
| POST | /api/auth/login | Autenticar usuário |
| POST | /api/auth/logout | Encerrar sessão |
| GET | /api/auth/sessao | Consultar sessão |
| GET | /api/status | Consultar estado do sistema |
| GET | /api/clientes | Listar clientes |
| POST | /api/clientes | Cadastrar cliente |
| GET | /api/produtos | Listar produtos |
| POST | /api/produtos | Cadastrar produto |
| GET | /api/encomendas | Listar encomendas |
| GET | /api/encomendas/:id | Consultar encomenda |
| POST | /api/encomendas | Criar encomenda |
| PUT | /api/encomendas/:id | Editar encomenda |
| PATCH | /api/encomendas/:id/status | Atualizar status |
| PATCH | /api/encomendas/:id/cancelar | Cancelar encomenda |
| GET | /api/pagamentos/:id | Consultar pagamentos |
| POST | /api/pagamentos/:id | Registrar pagamento |
| GET | /api/historico | Consultar histórico |
| GET | /api/configuracoes | Consultar configurações |
| POST | /api/configuracoes/backup | Criar backup |

As rotas protegidas exigem autenticação. Operações administrativas também exigem autorização de acordo com o perfil do usuário.

## 👥 Perfis de acesso

| Funcionalidade | Administrador | Atendente |
|---|---|---|
| Cadastrar encomendas | Sim | Sim |
| Editar encomendas | Sim | Sim |
| Registrar pagamentos | Sim | Sim |
| Atualizar produção | Sim | Sim |
| Emitir comprovantes | Sim | Sim |
| Cancelar encomendas | Sim | Não |
| Acessar histórico administrativo | Sim | Não |
| Acessar configurações | Sim | Não |

## 💻 Instalação e execução

### Pré-requisitos

- Node.js 26.x (versão utilizada no desenvolvimento).
- npm.
- Git.

### 1. Clonar o repositório

Copie a URL HTTPS do repositório pelo botão Code do GitHub e execute:

```bash
git clone URL_DO_REPOSITORIO eldorado-portfolio
cd eldorado-portfolio
```

### 2. Instalar as dependências

```bash
npm ci
```

### 3. Configurar as variáveis de ambiente

No Windows, utilizando PowerShell:

```powershell
Copy-Item .env.example .env
```

No Linux ou macOS:

```bash
cp .env.example .env
```

Gere uma chave de sessão:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Insira a chave gerada no campo SESSION_SECRET do arquivo .env.

Mantenha as configurações:

```env
PORT=3002
HOST=127.0.0.1
NODE_ENV=development
SESSION_MAX_AGE_HOURS=8
```

### 4. Criar os dados demonstrativos

```bash
npm run seed
```

O script cria:

- 10 clientes fictícios.
- 12 produtos.
- 15 encomendas.
- 30 itens de encomenda.
- Pagamentos demonstrativos.
- 2 usuários de teste.

O script exige um banco vazio e a pasta eldorado-portfolio, evitando sobrescrever registros existentes.

### 5. Iniciar o servidor

```bash
npm start
```

Acesse:

http://127.0.0.1:3002

## 🔑 Credenciais demonstrativas

| Perfil | Usuário | Senha |
|---|---|---|
| Administrador | admin.demo | DemoAdmin2026! |
| Atendente | atendente.demo | DemoAtendente2026! |

Estas credenciais são exclusivas da demonstração local.

Não utilize essas senhas em produção nem exponha esta demonstração diretamente à internet.

## 🧪 Testes e validações

Durante o desenvolvimento, foram realizados testes manuais envolvendo:

- Cadastro de encomendas com múltiplos produtos.
- Cálculos financeiros.
- Pagamentos parciais e quitação.
- Edição de pedidos com pagamentos existentes.
- Autenticação e permissões.
- Proteção contra pagamentos acima do saldo.
- Integridade dos relacionamentos do banco.
- Emissão de comprovantes.
- Agenda e fichas de produção.
- Criação e validação de backups.
- Implantação em ambiente empresarial.

A versão empresarial passou por 18 testes funcionais, 20 testes de segurança e integridade e 13 verificações finais de implantação, conforme os registros de validação manual do projeto.

Uma suíte de testes automatizados está prevista como melhoria futura.


## 📸 Demonstração do sistema

Todas as imagens abaixo foram capturadas no ambiente demonstrativo, utilizando exclusivamente dados fictícios.

### Visão geral

Painel centralizado com indicadores e acompanhamento das encomendas.

![Dashboard](docs/screenshots/01-dashboard.png)

### Cadastro de encomendas

Cadastro de múltiplos produtos, personalização individual e cálculo financeiro.

![Nova encomenda](docs/screenshots/02-nova-encomenda.png)

### Gerenciamento de encomendas

Acompanhamento dos pedidos e das etapas de produção.

![Encomendas](docs/screenshots/03-encomendas.png)

### Gerenciamento de clientes

Cadastro, pesquisa e gerenciamento de clientes.

![Clientes](docs/screenshots/04-clientes.png)

### Catálogo de produtos

Gerenciamento de produtos, categorias e preços.

![Produtos](docs/screenshots/05-produtos.png)

### Controle financeiro

Gerenciamento de pagamentos, entradas e saldos restantes.

![Financeiro](docs/screenshots/06-financeiro.png)

### Agenda de retiradas

Organização das encomendas por data e horário.

![Agenda](docs/screenshots/07-agenda.png)

### Comprovante da encomenda

Documento unificado contendo os produtos e valores do pedido.

![Comprovante](docs/screenshots/08-comprovante.png)

### Ficha de produção

Detalhamento dos produtos e instruções de preparação.

![Produção](docs/screenshots/09-producao.png)

### Histórico de operações

Rastreabilidade das atividades realizadas pelos usuários.

![Histórico](docs/screenshots/10-historico.png)

### Autenticação

Interface de login com autenticação e controle de acesso.

![Login](docs/screenshots/11-login.png)

### Configurações administrativas

Gerenciamento das configurações e operações administrativas.

![Configurações](docs/screenshots/12-configuracoes.png)


## 📈 Melhorias futuras

- [ ] Interface responsiva para dispositivos móveis.
- [ ] Progressive Web App (PWA).
- [ ] Relatórios financeiros e indicadores.
- [ ] Controle de estoque.
- [ ] Testes automatizados.
- [ ] Documentação OpenAPI / Swagger.
- [ ] Containerização com Docker.
- [ ] Pipeline de integração contínua.

## 🔒 Privacidade

Esta versão utiliza exclusivamente dados fictícios.

Bancos de dados empresariais, credenciais reais, sessões, arquivos de configuração privados e backups não fazem parte do repositório.

## 👨‍💻 Desenvolvedor

**João Victor Costa Rocha**

Graduado em Engenharia de Software pela Universidade do Estado do Pará (UEPA).

Desenvolvimento Back-end | JavaScript | Node.js | SQL | APIs REST

[LinkedIn](https://www.linkedin.com/in/victor-rocha-682289410)

## 📄 Licença

Projeto disponibilizado para apresentação profissional.

Nenhuma licença de código aberto foi concedida neste momento.
