# question-flashcard

Projeto básico em **Next.js** para o **Flashcard de Questões**.

## Tecnologias

- [Next.js](https://nextjs.org/) `16.5.1` (App Router e Turbopack)
- [React](https://react.dev/) `19.3.1`
- [TypeScript](https://www.typescriptlang.org/) `^5`
- [Tailwind CSS](https://tailwindcss.com/) `4.3.3` (`@tailwindcss/turbopack`)
- [react-confetti](https://www.npmjs.com/package/react-confetti) `^6.4.0`
- [PostgreSQL](https://www.postgresql.org/) (`pg` `^8.20.0`)
- [ESLint](https://eslint.org/) `^10` (`eslint-config-next` e `eslint-config-prettier`)
- [Prettier](https://prettier.io/) `^3.10.2`
- [Husky](https://typicode.github.io/husky/) `^9.1.7` e [lint-staged](https://github.com/lint-staged/lint-staged) `^17.7.0` (hook `pre-commit`)
- [Vitest](https://vitest.dev/) `^5.1.2` (testes automatizados)

## Pré-requisitos

- [Node.js](https://nodejs.org/) (compatível com Next.js 16; testado com Node.js v24)
- `npm` (gerenciador de pacotes padrão configurado via `package-lock.json`)
- [Docker](https://www.docker.com/) e Docker Compose (opcional, para rodar o PostgreSQL localmente)
- Banco de dados **PostgreSQL** acessível via `DATABASE_URL` (veja `.env.example`)

## Instalação

Clone o repositório e instale as dependências:

```bash
npm install
```

## Scripts disponíveis

| Comando                | Descrição                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| `npm run dev`          | Inicia o servidor de desenvolvimento (`next dev`) em `http://localhost:3000`.             |
| `npm run build`        | Compila a aplicação para produção (`next build`).                                         |
| `npm run start`        | Inicia o servidor em modo de produção (`next start`) após executar o build.               |
| `npm run lint`         | Executa a análise estática de código com ESLint (`eslint`).                               |
| `npm run format`       | Formata os arquivos do projeto com Prettier (`prettier --write .`).                       |
| `npm run format:check` | Verifica a formatação dos arquivos sem modificá-los (`prettier --check .`).               |
| `npm run test`         | Executa os testes com Vitest (`vitest run`).                                              |
| `npm run test:build`   | Executa o build de produção e valida as rotas com Vitest (`npm run build && vitest run`). |
| `npm run db:up`        | Sobe o container do PostgreSQL em segundo plano via Docker Compose.                       |
| `npm run db:down`      | Para e remove o container do PostgreSQL mantendo os dados no volume.                      |
| `npm run prepare`      | Ativa os hooks Git do Husky (`husky`, executado automaticamente no `npm install`).        |

## Executando localmente

1. Configure a variável de ambiente `DATABASE_URL` em `.env.local` (baseado em `.env.example`).
2. Suba o banco de dados PostgreSQL com Docker:

   ```bash
   npm run db:up
   ```

3. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

4. Acesse [http://localhost:3000](http://localhost:3000) no navegador.
5. Edite `app/page.tsx` para atualizar a página inicial com recarregamento automático.

## Estrutura do projeto

```text
.
├── app/
│   ├── api/v1/
│   │   ├── status/route.ts           # GET (status e data/hora atual da API)
│   │   ├── stats/route.ts            # GET (estatísticas de desempenho)
│   │   └── questions/
│   │       ├── route.ts              # GET (listar/simulado), POST (cadastro) e DELETE (limpar)
│   │       ├── export/route.ts       # GET (download das questões em JSON)
│   │       └── [id]/
│   │           ├── route.ts          # PATCH (editar) e DELETE (remover questão)
│   │           └── answer/route.ts   # POST (avaliar resposta e agendar revisão)
│   ├── components/
│   │   └── flashcard-app.tsx         # Interface principal (Simulado, Cadastro, Banco)
│   ├── lib/
│   │   └── celebration-sound.ts    # Síntese de áudio WAV comemorativo reproduzido via HTMLAudioElement
│   ├── favicon.ico                 # Ícone da aplicação
│   ├── globals.css                 # Estilos globais e configuração do Tailwind CSS v4
│   ├── layout.tsx                  # Layout raiz, metadados e fonte Geist
│   └── page.tsx                    # Página inicial "Em Construção" (Server Component)
├── .github/
│   └── workflows/
│       ├── lint.yml      # Workflow do GitHub Actions (ESLint e Prettier)
│       └── test.yml      # Workflow do GitHub Actions (Build e Vitest)
├── .husky/               # Hooks Git gerenciados pelo Husky (`pre-commit`)
├── public/               # Ativos estáticos públicos
├── lib/
│   ├── db.ts                         # Conexão PostgreSQL (Pool) e criação automática da tabela
│   ├── questions.ts                  # Validação, avaliação de respostas e algoritmo de revisão diária
│   └── questions-repo.ts             # Operações de persistência no PostgreSQL
├── tests/
│   ├── home.test.ts                  # Teste de integração do build/servidor (200 na home e 404)
│   └── questions.test.ts             # Testes unitários de validação, feedback e revisão diária
├── .lintstagedrc.json    # Regras do lint-staged (ESLint + Prettier nos arquivos staged)
├── .prettierignore       # Arquivos e diretórios ignorados pelo Prettier
├── .prettierrc           # Regras de formatação do Prettier
├── eslint.config.mjs     # Configuração do ESLint (core-web-vitals, typescript e prettier)
├── next.config.ts        # Configuração do Next.js (Turbopack, cacheComponents, partialPrefetching)
├── package.json          # Dependências e scripts do projeto
├── tsconfig.json         # Configuração do TypeScript (strict e alias @/*)
└── vitest.config.ts      # Configuração do Vitest
```

## Configurações relevantes

- **TypeScript (`tsconfig.json`)**: configurado com `strict: true` e alias de importação `@/*` apontando para a raiz do projeto (`./*`).
- **Next.js (`next.config.ts`)**: habilita `cacheComponents`, `partialPrefetching`, `experimental.inlineCss`, desativa `poweredByHeader` e configura o loader `@tailwindcss/turbopack` para arquivos `.css`.
- **Fontes (`app/layout.tsx`)**: utiliza `Geist` via `next/font/google`. Durante o `npm run build`, é necessário acesso de rede a `fonts.googleapis.com` para baixar a fonte.
