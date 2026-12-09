# question-flashcard

Projeto básico em **Next.js** para o **Flashcard de Questões**.

## Tecnologias

- [Next.js](https://nextjs.org/) `16.5.1` (App Router e Turbopack)
- [React](https://react.dev/) `19.3.1`
- [TypeScript](https://www.typescriptlang.org/) `^5`
- [Tailwind CSS](https://tailwindcss.com/) `4.3.3` (`@tailwindcss/turbopack`)
- [ESLint](https://eslint.org/) `^10` (`eslint-config-next`)

## Pré-requisitos

- [Node.js](https://nodejs.org/) (compatível com Next.js 16; testado com Node.js v24)
- `npm` (gerenciador de pacotes padrão configurado via `package-lock.json`)

## Instalação

Clone o repositório e instale as dependências:

```bash
npm install
```

## Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento (`next dev`) em `http://localhost:3000`. |
| `npm run build` | Compila a aplicação para produção (`next build`). |
| `npm run start` | Inicia o servidor em modo de produção (`next start`) após executar o build. |
| `npm run lint` | Executa a análise estática de código com ESLint (`eslint`). |

## Executando localmente

1. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

2. Acesse [http://localhost:3000](http://localhost:3000) no navegador.
3. Edite `app/page.tsx` para atualizar a página inicial com recarregamento automático.

## Estrutura do projeto

```text
.
├── app/
│   ├── favicon.ico       # Ícone da aplicação
│   ├── globals.css       # Estilos globais e configuração do Tailwind CSS v4
│   ├── layout.tsx        # Layout raiz, metadados e fontes (Geist e Geist Mono)
│   └── page.tsx          # Página inicial (rota /)
├── public/               # Ativos estáticos públicos
├── eslint.config.mjs     # Configuração do ESLint (core-web-vitals e typescript)
├── next.config.ts        # Configuração do Next.js (Turbopack, cacheComponents, partialPrefetching)
├── package.json          # Dependências e scripts do projeto
└── tsconfig.json         # Configuração do TypeScript (strict e alias @/*)
```

## Configurações relevantes

- **TypeScript (`tsconfig.json`)**: configurado com `strict: true` e alias de importação `@/*` apontando para a raiz do projeto (`./*`).
- **Next.js (`next.config.ts`)**: habilita `cacheComponents`, `partialPrefetching` e loader `@tailwindcss/turbopack` para arquivos `.css`.
- **Fontes (`app/layout.tsx`)**: utiliza `Geist` e `Geist_Mono` via `next/font/google`. Durante o `npm run build`, é necessário acesso de rede a `fonts.googleapis.com` para baixar essas fontes.
