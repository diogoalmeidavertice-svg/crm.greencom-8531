# Greencom CRM — corrigir o login na Vercel

A página do CRM abria, mas `/api/rpc/access/status` e `/api/auth/get-session` devolviam `404` na Vercel. O patch mantém o frontend Vite e serve a API Hono existente através de uma função Bun no mesmo domínio. Não cria utilizadores nem modifica a base de dados.

## 1. Preparar o GitHub

Na raiz de uma cópia local do repositório `crm.greencom-9012`, aplica o patch fornecido:

```bash
git apply --check /caminho/greencom-vercel.patch
git apply /caminho/greencom-vercel.patch
```

Em alternativa, extrai o ZIP e copia os ficheiros para o repositório, mantendo as pastas. Se já tiveres os ficheiros no teu projeto local, não apliques o patch de novo.

## 2. Configurar o projeto Vercel antes de publicar

Em **Settings → Build and Deployment**, define **Root Directory** como `packages/web` e mantém ativa a opção **Include source files outside of the Root Directory in the Build Step**. O ficheiro `packages/web/vercel.json` define o preset `Vite`, o build, o diretório `dist` e a função da API. Não uses as definições antigas de diretório de saída ou comandos, se existirem.

Em **Settings → Environment Variables**, adiciona ao ambiente **Production**:

| Nome | Valor |
| --- | --- |
| `WEBSITE_URL` | `https://crm-greencom-9012-5qa1.vercel.app`, sem barra final. Se o domínio de produção mostrado em **Domains** for outro, usa esse domínio e abre o CRM por ele. |
| `BETTER_AUTH_SECRET` | O valor privado já usado pelo CRM. |
| `DATABASE_URL` | O URL Turso da base existente onde estão as contas e os dados do CRM. |
| `DATABASE_AUTH_TOKEN` | O token de acesso dessa base. |

Os valores privados entram diretamente na Vercel. Não os metas no GitHub, não envies o `.env` e não cries outra base para tentar corrigir o login. Não adiciones `CRM_SETUP_CODE` para uma instalação já configurada.

Se usas a integração de propostas, mantém também as variáveis privadas já configuradas: `PROPOSAL_CRM_ENDPOINT` / `PROPOSAL_CRM_TOKEN` para envio; `PROPOSAL_INBOX_TOKEN` e `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` para receção com PDFs. Para transferir a receção para a Vercel, confirma primeiro o [limite de 4,5 MB por pedido](https://vercel.com/docs/functions/limitations#request-body-size) por defeito: três PDFs podem ultrapassá-lo. Esta correção não altera o remetente nem exige essa transferência.

## 3. Publicar e confirmar

Se o GitHub estiver ligado à Vercel, um `push` para o ramo de produção dispara o deploy. Depois de guardar as definições acima:

```bash
git add packages/web/api/crm-entry.ts packages/web/api/tsconfig.json packages/web/tsconfig.node.json packages/web/vercel.json PUBLICAR-NA-VERCEL.md
git commit -m "Corrigir API do Greencom CRM na Vercel"
git push
```

Se o deploy não arrancar automaticamente, inicia um deploy do novo commit na Vercel. Se alterares as variáveis mais tarde, faz um novo deploy para as aplicar.

1. Abre `https://crm-greencom-9012-5qa1.vercel.app/api/health`: deve responder `{"status":"ok"}`.
2. Verifica a ligação à base sem usar as credenciais de login:

   ```bash
   curl -i -H 'Content-Type: application/json' -d '{}' \
     https://crm-greencom-9012-5qa1.vercel.app/api/rpc/access/status
   ```

   Numa instalação configurada, o esperado é `200` e `{"json":{"needsSetup":false}}`.
3. Abre o CRM nesse mesmo domínio e entra com a conta existente. Se a API responder `404`, confirma o ramo/commit publicado e o **Root Directory**. Se responder `500`, consulta os **Runtime Logs** da função e confirma as variáveis/ligação à base. Se o login responder `403` com «Origem não autorizada», confirma que `WEBSITE_URL` corresponde ao domínio aberto no browser.

### Notas técnicas

- O build Vite usa o TypeScript do projeto para verificar a função; a configuração dentro de `api/` deixa a compilação da função a cargo da Vercel sem repetir a verificação com o compilador interno. `includeFiles` garante que o bundle inclui as variantes de execução do Better Auth que o Bun pode selecionar.
- A aplicação e a API foram verificadas localmente com uma base descartável. O deploy público e a ligação à base de produção só podem ser confirmados depois da publicação.
