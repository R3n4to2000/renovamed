# Graphify — integração local com Codex

Ferramenta de desenvolvimento, sem dependência do runtime Next.js. Fonte oficial: https://github.com/Graphify-Labs/graphify e https://docs.graphify.com.

## Instalação

Na raiz do repositório, com Python e uv compatíveis (consulte o README oficial):

```sh
uv tool install graphifyy
graphify install --project --platform codex
graphify --help
````

O pacote oficial é `graphifyy` (dois y); o executável é `graphify`. Registre a versão efetivamente instalada e, para repetibilidade, fixe essa versão no procedimento de instalação após validá-la. Revise o diff do instalador, preserve as instruções deste repositório em AGENTS.md e versione somente os arquivos de integração revisados. Reabra o Codex se necessário para carregar a skill `$graphify`.

## Geração e consultas

Antes da primeira execução, revise os arquivos rastreados e as exclusões em `.graphifyignore`. Use extração local de código, sem backend de IA; confirme os comandos na ajuda da versão instalada. Exemplo (shell POSIX):

```sh
GRAPHIFY_BACKEND=none graphify extract . --code-only
````

No PowerShell, defina `$env:GRAPHIFY_BACKEND = 'none'` antes da extração. Siga a ajuda/skill da versão instalada para gerar o relatório, JSON e HTML, sempre mantendo a restrição code-only e sem backend externo. Consulte o grafo com `graphify query`, `graphify path` e `graphify explain`. Refaça a extração após mudanças relevantes usando as mesmas restrições.

## Segurança

Não conectar a serviço hospedado/MCP remoto, não usar semantic extraction externa, não indexar bancos vivos, dados de pacientes, anexos, dumps, tokens ou secrets. Não versionar `graphify-out/` nem publicar os artefatos. O grafo não substitui leitura do código, revisão de segurança ou testes. Não instalar hooks automáticos sem revisão e autorização.

## Validação pendente

A instalação da CLI/skill e a geração do grafo devem ser executadas no ambiente de desenvolvimento do Codex; esta configuração não comprova que a ferramenta foi instalada ou executada.
