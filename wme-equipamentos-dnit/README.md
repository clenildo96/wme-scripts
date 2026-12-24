# 📡 WME Equipamentos DNIT

Userscript para o **Waze Map Editor (WME)** que exibe no mapa equipamentos de fiscalização e pontos de contagem disponibilizados pelo DNIT.

A ferramenta adiciona uma aba própria ao WME, permite escolher quais conjuntos de dados consultar e apresenta um card de detalhes ao clicar em um ponto.

## ✨ Recursos

- **Radares:** equipamentos redutores e controladores.
- **Contagem de tráfego:** pontos de coleta por cobertura e coleta contínua.
- **Filtros independentes:** escolha quais categorias deseja carregar.
- **Camada no mapa:** símbolos e identificação dos pontos por BR e quilômetro.
- **Card de detalhes:** município, código, registro INMETRO, número de série e situação, quando disponíveis na fonte.
- **Ficha oficial do equipamento:** quando o registro possui código, o card apresenta o botão **Consultar equipamento**, que abre a página oficial do DNIT com o código preenchido.
- **Estudo Técnico:** quando a API disponibiliza o endereço do documento, o card mantém o link para abri-lo.
- **Cache temporário:** reduz consultas repetidas durante cinco minutos.

## 🔗 Consulta oficial por código

O endereço é montado automaticamente a partir do campo `codigo` (ou `codigoEquipamento`) retornado pela API:

```text
https://servicos.dnit.gov.br/multas/informacoes/equipamentos-fiscalizacao?codigo=CODIGO_DO_EQUIPAMENTO
```

Exemplo:

```text
https://servicos.dnit.gov.br/multas/informacoes/equipamentos-fiscalizacao?codigo=ALB25040099
```

O botão só aparece quando o equipamento possui um código válido.

## 📥 Instalação

1. Instale o [Tampermonkey](https://www.tampermonkey.net/) no navegador.
2. Abra o arquivo [`wme-equipamentos-dnit.user.js`](./wme-equipamentos-dnit.user.js) no GitHub e clique em **Raw**.
3. Confirme a instalação no Tampermonkey.
4. Abra ou atualize o [Waze Map Editor](https://www.waze.com/editor).
5. Acesse a aba **📡 DNIT** na barra lateral.

## 🧭 Como usar

1. Na aba **DNIT**, marque as categorias que deseja consultar.
2. Clique em **Buscar Selecionados**.
3. Aguarde a conclusão da consulta e a plotagem dos pontos.
4. Clique em um ponto no mapa para abrir o card.
5. Se houver código, use **Consultar equipamento** para abrir a ficha no portal do DNIT. Se houver estudo técnico, use o respectivo link para abrir o documento.
6. Use **Limpar Mapa** para remover os pontos carregados.

A camada também pode ser exibida ou ocultada pelo controle de camadas do WME.

## 🔐 Permissões utilizadas

- `GM_xmlhttpRequest`: consulta as APIs do DNIT mesmo quando as políticas de segurança do WME impedem uma requisição comum.
- `unsafeWindow`: acessa o SDK disponibilizado pela página do WME.
- `@connect servicos.dnit.gov.br`: autoriza a comunicação com os serviços do DNIT.

O script consulta dados públicos disponibilizados pelos serviços do DNIT. A abertura da ficha e do estudo técnico é feita em nova aba no domínio oficial do órgão.

## 🧩 Compatibilidade

- Waze Map Editor: `https://www.waze.com/*/editor*`
- Waze Map Editor Beta: `https://beta.waze.com/*/editor*`
- Gerenciador de userscripts: Tampermonkey (recomendado).

O funcionamento depende da disponibilidade das APIs do DNIT e do SDK do WME. Alterações nesses serviços podem exigir atualização do script.

## 📦 Estrutura

```text
wme-equipamentos-dnit/
├── wme-equipamentos-dnit.user.js
└── README.md
```

## 🗂️ Versionamento

A versão oficial do projeto é definida no metadado `@version`, no cabeçalho do arquivo `wme-equipamentos-dnit.user.js`, seguindo o formato `MAJOR.MINOR.PATCH`.

A versão apresentada na aba lateral do WME é lida automaticamente do metadado do userscript. Assim, para lançar uma atualização, basta alterar o valor de `@version` no cabeçalho; não é necessário atualizar outro número manualmente.

- `MAJOR`: mudança incompatível ou reformulação relevante.
- `MINOR`: nova funcionalidade compatível.
- `PATCH`: correção ou melhoria pontual compatível.

## 👨‍💻 Projeto

Desenvolvido por **Clenildo** para a comunidade de editores do Waze.

- Repositório: https://github.com/clenildo96/wme-scripts
- Licença: MIT (conforme a licença do repositório principal).

> Este é um projeto independente, sem vínculo oficial com o DNIT ou com o Waze.
