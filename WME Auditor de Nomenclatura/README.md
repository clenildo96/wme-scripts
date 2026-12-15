# 🔎 WME Auditor de Nomenclatura

![Ícone do WME Auditor de Nomenclatura](icon.png)

Userscript para o **Waze Map Editor (WME)** que verifica os nomes principais e alternativos dos segmentos, identifica termos que podem ser abreviados conforme o padrão brasileiro e apresenta alertas e sugestões para avaliação do editor.

## 📋 O que ele faz

- Analisa automaticamente os nomes de rua **principais e alternativos** assim que os segmentos são carregados no WME.
- Atualiza a auditoria conforme o editor carrega novos segmentos durante a navegação pelo mapa.
- Também permite iniciar uma varredura manual da área visível, percorrendo a região em etapas no zoom 17.
- Identifica termos escritos por extenso que possuem abreviatura cadastrada no script.
- Analisa individualmente cada ocorrência candidata e apresenta a classificação **Alta confiança**, **Revisar** ou **Preservar**, com justificativa contextual.
- Destaca no mapa os segmentos com ocorrências encontradas.
- Exibe as ocorrências agrupadas por segmento, incluindo todos os nomes que precisam de revisão.
- Permite navegar até cada ocorrência e destacar o segmento selecionado.
- Mantém a decisão sobre a nomenclatura com o editor: as classificações são orientativas e não substituem a avaliação das regras e do contexto local.

## 🚀 Instalação

1. Instale o **[Tampermonkey](https://www.tampermonkey.net/)** no navegador (Chrome, Edge, Firefox ou outro compatível).
2. **[Clique aqui para instalar o script](https://raw.githubusercontent.com/clenildo96/wme-scripts/main/WME%20Auditor%20de%20Nomenclatura/WME-Auditor-de-Nomenclatura.user.js)**.
3. Confirme a instalação no Tampermonkey.
4. Abra ou atualize o **[Waze Map Editor](https://www.waze.com/editor)**.
5. Localize a aba **Aa** na barra lateral do WME.

## 🖱️ Como usar

1. Abra ou atualize o Waze Map Editor e posicione o mapa na região desejada.
2. Abra a aba **Aa — Auditor de Nomenclatura**.
3. O auditor verifica automaticamente os segmentos à medida que eles são carregados e marca as ocorrências encontradas, sem exigir o início manual da análise.
4. Ao navegar pelo mapa, os novos segmentos carregados também são analisados automaticamente.
5. Se desejar ampliar a análise de uma região, clique em **Iniciar varredura** para executar a varredura manual no zoom 17.
6. Clique em uma ocorrência para centralizar o mapa no segmento e destacá-lo.
7. Confira o nome atual, a sugestão apresentada e a classificação contextual de cada palavra.
   - **Alta confiança**: há indícios de uso como tipo de logradouro ou termo descritivo.
   - **Revisar**: o contexto é ambíguo; confira as regras e a nomenclatura local.
   - **Preservar**: há indícios de nome próprio ou denominação que pode não dever ser abreviada.

Os controles **Parar** e **Limpar** permitem interromper a varredura após a etapa em andamento e limpar os resultados, respectivamente.

## 📝 Padrão de abreviaturas

As regras iniciais do auditor foram montadas com base na referência comunitária de abreviaturas para o Brasil:

**[Waze Discuss — Abreviaturas](https://www.waze.com/discuss/t/abreviaturas/389383)**

A tabela de referência reúne abreviaturas de vias e abreviaturas comuns, seguindo referências como os padrões de endereçamento dos Correios, VOLP e ABNT. O script utiliza o conjunto de regras implementado em seu código; portanto, a lista de termos reconhecidos pode não abranger todos os itens da publicação.

## 🧠 Sobre a análise contextual

A classificação é produzida por heurísticas locais e explicáveis, não por inteligência artificial externa nem por consulta a uma base oficial de nomes próprios. Ela é um auxílio à revisão e pode não reconhecer todas as denominações. Na dúvida, o sistema tende a classificar como **Revisar**. A classificação **Preservar** também é um alerta orientativo: cabe ao editor avaliar o nome conforme as regras e o conhecimento da região.

## ⚠️ Cuidados e comportamento

- O script tem finalidade de auditoria: apresenta ocorrências, classificações e sugestões para análise do editor.
- As sugestões não representam uma determinação automática de que o nome esteja incorreto. Verifique o contexto, a nomenclatura oficial e as regras aplicáveis antes de qualquer decisão no WME.
- A auditoria automática depende dos dados que o WME carrega conforme o deslocamento do mapa; ela não movimenta o mapa nem altera o zoom.
- A varredura manual é feita no zoom 17 e usa áreas com sobreposição para reduzir a chance de deixar espaços sem analisar.

## ⚙️ Configuração técnica

- **Plataforma:** Waze Map Editor (WME).
- **Gerenciador:** Tampermonkey.
- **Integração:** WME SDK (`getWmeSdk`).
- **Permissões do userscript:** `@grant none`.
- **Execução:** `document-start`, aguardando a inicialização do SDK do WME.
- **Versão inicial publicada:** `1.0.0`.

## 🔄 Atualização automática

O cabeçalho do userscript contém `@updateURL` e `@downloadURL` apontando para este repositório. Quando uma nova versão for publicada e o campo `@version` for incrementado, o Tampermonkey poderá detectar e instalar a atualização automaticamente.

## 📜 Licença

Este script está sob a licença descrita no arquivo [LICENSE](../../LICENSE) do repositório principal.

---

**Desenvolvido por [Clenildo](https://github.com/clenildo96) para a comunidade de editores do Waze.**
