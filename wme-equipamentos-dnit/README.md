# 📡 WME Equipamentos DNIT

Userscript para o Waze Map Editor (WME) que exibe no mapa equipamentos de fiscalização e pontos de contagem disponibilizados pelo DNIT. Também possui uma camada independente identificada no painel como **Radares PRF — Equipamentos**.

A ferramenta adiciona uma aba própria ao WME, permite consultar os dados e apresenta um card com informações ao clicar nos pontos do mapa.

## ✨ Recursos

- **Radares DNIT:** equipamentos redutores e controladores eletrônicos de velocidade.
- **Contagem de tráfego:** pontos de coleta por cobertura e coleta contínua.
- **Radares PRF:** equipamentos carregados por uma fonte externa, em camada separada.
- **Filtros:** escolha quais categorias do DNIT deseja consultar.
- **Cards de detalhes:** exibem as informações disponíveis para cada equipamento.
- **Ficha do DNIT:** acesso à página oficial do equipamento pelo código.
- **Estudo Técnico:** quando o DNIT fornece o identificador `guidET`, o card apresenta o link para abrir ou baixar o documento.
- **Documento da camada Radares PRF:** o link exibido no final do card abre o documento informado no registro da base externa. Esse endereço também pode corresponder ao Estudo Técnico do equipamento, conforme o documento cadastrado na fonte.
- **Contadores:** mostram a quantidade de pontos carregados nas camadas PRF, DNIT e o total geral.
- **Cache temporário:** reduz consultas repetidas durante cinco minutos.

## 🔗 Consulta do equipamento DNIT

Quando existe um código válido, o card apresenta a opção **Consultar equipamento**, que abre a ficha oficial do DNIT:

```text
https://servicos.dnit.gov.br/multas/informacoes/equipamentos-fiscalizacao?codigo=CODIGO_DO_EQUIPAMENTO
```

## 📄 Estudo Técnico

Quando o registro do DNIT possui o campo `guidET`, o card apresenta o link **Estudo Técnico** para acessar o documento oficial:

```text
https://servicos.dnit.gov.br/services-sior/portal-multas/pncv/estudo-tecnico-equipamento?nome=GUID_DO_ESTUDO_TECNICO
```

Na camada **Radares PRF — Equipamentos**, o card também pode apresentar, no final, o link **Documento**. Ele abre o endereço cadastrado na fonte externa, que pode ser o Estudo Técnico ou outro documento relacionado ao equipamento.

## 📥 Instalação

1. Instale o [Tampermonkey](https://www.tampermonkey.net/) no navegador.
2. Abra o arquivo [`wme-equipamentos-dnit.user.js`](https://github.com/clenildo96/wme-scripts/blob/main/wme-equipamentos-dnit/wme-equipamentos-dnit.user.js) no GitHub e clique em **Raw**.
3. Confirme a instalação no Tampermonkey.
4. Abra ou atualize o [Waze Map Editor](https://www.waze.com/editor).
5. Acesse a aba 📡 **DNIT** na barra lateral.

## 🧭 Como usar

1. Na aba DNIT, marque as categorias que deseja consultar.
2. Clique em **Buscar Selecionados**.
3. Faça também a consulta da camada **Radares PRF — Equipamentos**, quando desejar carregar esses registros.
4. Aguarde a consulta e a exibição dos pontos no mapa.
5. Clique em um ponto para abrir o card com os detalhes.
6. Use os links do card para consultar a ficha ou abrir os documentos disponíveis.
7. Utilize os controles de limpeza para remover os pontos do mapa.

As camadas DNIT e Radares PRF são independentes. O painel informa os totais de cada uma e a soma geral. A contagem considera os pontos válidos carregados pelo script.

## 🔐 Permissões utilizadas

- `GM_xmlhttpRequest`: consulta os serviços externos.
- `unsafeWindow`: acessa o SDK disponibilizado pela página do WME.
- `@connect`: autoriza a comunicação com os domínios utilizados pelo script.

O funcionamento depende da disponibilidade das fontes de dados e do SDK do WME.

## 🧩 Compatibilidade

- Waze Map Editor: `https://www.waze.com/*/editor*`
- Waze Map Editor Beta: `https://beta.waze.com/*/editor*`
- Gerenciador de userscripts: Tampermonkey.

## 👨‍💻 Projeto

Desenvolvido por Clenildo para a comunidade de editores do Waze.

- Repositório: https://github.com/clenildo96/wme-scripts
- Licença: MIT (conforme a licença do repositório principal).

> Este é um projeto independente, sem vínculo oficial com o DNIT ou com o Waze.
