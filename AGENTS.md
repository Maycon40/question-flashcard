# AGENTS.md

- Mantenha interface, metadados (`pt-BR`) e `README.md` em português do Brasil.
- Execute `npm run lint` e `npm run build` após alterações no código.
- Atualize o `README.md` ao adicionar dependências, variáveis de ambiente, rotas ou scripts.
- Toda rota do site deve ter um teste E2E que acesse o servidor e o banco de dados reais (sem mocks).
- No momento do commit, siga as regras do `commitlint` (Conventional Commits) e quebre os commits por funcionalidade.
- Ao fazer o merge de um PR, exclua a branch correspondente e garanta que o PR fique fechado para evitar acúmulo de resíduos.
- Informações individuais de um usuário (como questões, respostas e estatísticas) nunca devem ser compartilhadas entre usuários; toda consulta e mutação deve ser filtrada por `user_id`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
