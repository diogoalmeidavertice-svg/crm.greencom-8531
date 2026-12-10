# Greencom CRM

CRM web em português de Portugal para a Greencom. Inclui calendário, clientes, reports, perfis e gestão de utilizadores. A demonstração é só de leitura e não usa a base de dados privada.

## Instalação

1. Aplicar o esquema com `bun run db:push` (em `packages/web`) à base de dados correta.
2. Definir `WEBSITE_URL` com a origem HTTPS da instalação, `BETTER_AUTH_SECRET` e as credenciais privadas da base de dados. Para uma nova instalação, definir um código forte (`openssl rand -hex 20`) em `CRM_SETUP_CODE` no `.env` privado da raiz. A pré-visualização já tem um código gerado nesse ficheiro.
3. Abrir a aplicação e selecionar **Configurar primeiro administrador**. Usar o código configurado, criar a conta e depois adicionar os restantes utilizadores em **Utilizadores**. A inicialização é única e atomicamente bloqueada após o primeiro administrador. Remover `CRM_SETUP_CODE` do ambiente após o passo inicial.
4. Usar `bun run dev` para desenvolvimento. Não expor um ambiente de desenvolvimento à equipa; publicar a instalação com HTTPS e confirmar a política de acesso e cópias de segurança.

## Propostas

A ação é desativada quando `PROPOSAL_CRM_ENDPOINT` (URL HTTPS) ou `PROPOSAL_CRM_TOKEN` não estão definidos no `.env`. O destino deve verificar o token `Authorization: Bearer` e a chave `Idempotency-Key`, criar um pedido por chave e responder com JSON `{ "id": "...", "url": "https://mesma-origem/..." }`. O URL deve abrir um pedido protegido pelo CRM de destino. Não são enviados reports, notas internas, estado ou dados de sessão. Configurar e validar com uma ficha fictícia antes de ativar para a equipa.

### Receber pedidos do RZEnergy CRM

A receção e o envio são independentes. Os pedidos recebidos aparecem em **Pedidos de propostas**. Só administradores podem ver a lista e os detalhes ou atualizar o estado. O pedido não cria uma ficha de cliente, não altera a ficha de origem e não envia propostas automaticamente.

1. Aplicar o esquema à instalação Greencom de destino. Definir `WEBSITE_URL` com a origem HTTPS estável da instalação e `PROPOSAL_INBOX_TOKEN` com um segredo aleatório, exclusivo desta integração (`openssl rand -hex 32`), no ambiente privado do servidor.
2. No ambiente **privado do RZEnergy**, configurar `PROPOSAL_CRM_ENDPOINT` como `https://<domínio-greencom>/api/webhooks/proposal-requests` (mesma origem que `WEBSITE_URL`) e `PROPOSAL_CRM_TOKEN` com o mesmo segredo. Usar o gestor de segredos ou um canal seguro entre equipas; nunca colocar o valor no chat, código do browser, logs ou documentação. Reiniciar ou republicar o RZEnergy.
3. No RZEnergy, usar **Pedir propostas** numa ficha fictícia. Confirmar a entrada e a abertura do link com um administrador Greencom, que a repetição não gera outra entrada e que outros perfis não veem o pedido. Usar apenas HTTPS e confirmar este teste na instalação final antes de enviar dados reais. A ligação ao RZEnergy real não está confirmada.

**Contrato implementado:** `POST /api/webhooks/proposal-requests`, com `Content-Type: application/json`, `Authorization: Bearer <segredo>` e `Idempotency-Key` (1–200 caracteres alfanuméricos ou `._:-`). O JSON plano usa `id` (referência da ficha de origem) e `name` como textos obrigatórios; `nif`, `phone`, `email`, `address`, `consumption`, `power`, `supplier` são textos opcionais; `services` é uma lista opcional de textos. Não incluir notas, reports, estado ou dados de sessão. O corpo tem limite de 16 KiB. A resposta `201` contém `{ "id": "<uuid>", "url": "https://<domínio-greencom>/pedidos-de-propostas/<uuid>" }`. Repetir a mesma chave para a mesma ficha devolve `200` com o mesmo pedido, sem substituir os dados já recebidos. A mesma chave para outra ficha devolve `409`. Um token incorreto ou ausente devolve `401`; cabeçalhos ou dados inválidos devolvem `400`, `413` ou `415`. Este contrato segue o relatório fornecido e o formato de envio disponível na Greencom; se o RZEnergy tiver uma versão diferente, comparar com o seu `INTEGRACAO-PROPOSTAS.md` antes da ativação.

## PDFs recebidos do RZEnergy

Pedidos sem anexos continuam a aceitar o JSON descrito acima. Com PDFs, o webhook aceita `multipart/form-data` com `proposal` (JSON como texto) e até três partes `pdf` (2 MiB por parte). A resposta inclui `attachmentCount`. O pedido mostra os anexos aos administradores com links privados temporários. Configurar `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` num bucket privado antes de ativar a receção de anexos.

Em **Pedidos de propostas**, os administradores podem atribuir um pedido a um responsável Greencom. Com NIF coincidente, é reutilizada a ficha existente e só se atualiza o responsável; caso contrário é criada uma ficha em **Clientes**. O pedido fica como **Atribuído**, com os PDFs no histórico administrativo. Pode eliminar o pedido e os respetivos PDFs sem eliminar o cliente. Um reenvio com a mesma chave não recria um pedido eliminado.
