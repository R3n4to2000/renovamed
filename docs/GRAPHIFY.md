# Graphify no desenvolvimento

Integração local inspirada no PR [#1](https://github.com/R3n4to2000/renovamed/pull/1), inspecionado sem merge. Graphify é ferramenta de desenvolvimento; não participa do runtime.

## Instalação e atualização

Requisitos da versão validada: Python 3.10+ e `uv`. Neste ambiente, `uv 0.12.17` e `graphifyy 0.9.64` já estavam instalados. Para instalar ou atualizar em outra máquina:

```powershell
uv tool install graphifyy
uv tool upgrade graphifyy
graphify install --project --platform codex
graphify --version
```

O executável é `graphify`; o pacote oficial é `graphifyy`. Revise os arquivos criados pelo instalador antes de commitá-los. Uma nova sessão do Codex pode ser necessária para descobrir `$graphify`.

## Geração e consultas

Revise `.graphifyignore`, `.gitignore` e os nomes dos arquivos não rastreados antes de indexar. Nunca remova as exclusões para obter um grafo mais amplo. No PowerShell:

```powershell
$env:GRAPHIFY_BACKEND = 'none'
graphify extract . --code-only --out .graphify-clean
graphify cluster-only .graphify-clean --no-label
# Confira os source_file em .graphify-clean/graphify-out/graph.json.
# Archive o graphify-out antigo e mova o novo para graphify-out.
graphify query 'auth context'
graphify path 'resolveAppContext' 'withContext'
graphify affected 'resolveAppContext'
```

`--code-only` usa extração local de código, sem IA externa. Na versão 0.9.64, `extract` gera `graph.json`; `cluster-only --no-label` gera `GRAPH_REPORT.md` e `graph.html`. As 14 migrations SQL não contribuem sem o extra opcional `graphifyy[sql]`; examine migrations diretamente até habilitá-lo. Ao atualizar, gere em um diretório de saída **novo** e substitua os artefatos após confirmar as fontes indexadas. `graphify update .` preservou nós de documentos de uma geração anterior nesta versão; não o use para manter o requisito code-only. Arquive o grafo anterior em caminho ignorado pelo Git antes de mover o novo, sem apagar arquivos. Arestas `EXTRACTED` resultam da análise de código; `INFERRED` exigem confirmação direta no código.

`graphify-out/` é ignorado pelo Git, pois pode revelar a estrutura interna. Não configure MCP remoto, backend semântico externo ou upload do grafo.
