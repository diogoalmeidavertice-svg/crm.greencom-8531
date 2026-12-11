# Plano aprovado
- Web PT-PT, Greencom oficial, sem marcas anteriores.
- API: Better Auth (nome de utilizador), primeira configuração protegida; perfis e regras verificadas no servidor.
- Drizzle: utilizadores/sessões, clientes, eventos, reports e marca de configuração.
- Pré-visualização fictícia claramente isolada; sem importar dados.
- Propostas opcionais com URL e segredo privados.
- Verificar build, lint, 401, permissões e fluxos de browser antes de entregar.

## Receção de propostas — plano aprovado
- Endpoint HTTPS autenticado por token próprio; chave de idempotência única e link permanente do mesmo domínio.
- Nova tabela e separador administrativo; lista/detalhe/estado protegidos pelo servidor. Nenhuma mudança no envio atual.
- Validar com remetente e base isolados; entregar instruções de configuração do RZEnergy.

## Anexos PDF
- Patch aplicado. Sem mudanças aos segredos, à base de dados ou ao envio da Greencom.
- Build/lint e teste com remetente fictício, base isolada e bucket privado Greencom: receção multipart, descarga por administrador, recusa de download sem assinatura e para outros perfis, repetição concorrente e compatibilidade JSON.
- Pré-visualização HTTPS aceita multipart com 6 MiB; verificada com corpo deliberadamente inválido, sem gravar pedidos reais. Integração no RZEnergy real por confirmar.

## Gestão de pedidos (aprovada)
Administradores atribuem pedidos a um responsável (cria ou reutiliza a ficha pelo NIF sem sobrescrever dados existentes) e eliminam pedidos com confirmação, incluindo os PDFs mas não a ficha. Atribuídos permanecem no histórico. Testar papéis, reutilização, repetição e eliminação com armazenamento real e base isolada.

## Vercel — correção aprovada
- Confirmado: API pública na Vercel devolve 404, ao contrário do preview Runable. O build Vite não inicia o servidor Bun de produção.
- Adicionar uma função Vercel no pacote web que encaminha para o Hono existente; separar API e SPA. Não alterar autenticação, permissões, base de produção ou publicação.
- Testar deteção da função, regras de routing e autenticação com uma base local descartável. Entregar patch e instruções para publicação pelo utilizador.

## PWA do CRM existente
- Manter o logótipo completo no ecrã de entrada e na barra lateral; usar o símbolo «G» sem texto no separador e no ícone de instalação Windows/Android/iPhone. Manter o mesmo endereço e as mesmas permissões.
- Manifesto standalone, ícone iOS e ícones Android adaptáveis; sem guardar páginas privadas ou respostas da API. Sem ligação, mostrar apenas uma mensagem neutra ao abrir a app.
- Verificar o build, o navegador e a implantação existente; sem alterações à base de dados, à API ou ao alojamento.
