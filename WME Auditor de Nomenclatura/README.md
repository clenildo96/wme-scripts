# 🔎 WME Auditor de Nomenclatura

![Ícone do WME Auditor de Nomenclatura](icon.png)

Userscript para o **Waze Map Editor (WME)** que verifica os nomes principais e alternativos dos segmentos, identifica termos que podem ser abreviados conforme o padrão brasileiro e apresenta sugestões de correção.

## 📋 O que ele faz

- Analisa os nomes de rua **principais e alternativos** dos segmentos carregados no WME.
- Faz uma varredura da área do mapa que estava visível quando a análise foi iniciada, percorrendo a região em etapas no zoom 17.
- Identifica termos escritos por extenso que possuem abreviatura cadastrada no script.
- Destaca no mapa os segmentos com ocorrências encontradas.
- Exibe as ocorrências agrupadas por segmento, incluindo todos os nomes que precisam de revisão.
- Permite navegar até cada ocorrência e destacar o segmento selecionado.
- Permite aplicar uma sugestão individualmente ou aplicar todas as sugestões pendentes.
- Preserva a possibilidade de revisar as alterações antes de salvá-las no WME.

## 🚀 Instalação

1. Instale o **[Tampermonkey](https://www.tampermonkey.net/)** no navegador (Chrome, Edge, Firefox ou outro compatível).
2. **[Clique aqui para instalar o script](https://raw.githubusercontent.com/clenildo96/wme-scripts/main/WME%20Auditor%20de%20Nomenclatura/WME-Auditor-de-Nomenclatura.user.js)**.
3. Confirme a instalação no Tampermonkey.
4. Abra ou atualize o **[Waze Map Editor](https://www.waze.com/editor)**.
5. Localize a aba **Aa** na barra lateral do WME.

## 🖱️ Como usar

1. Posicione o mapa na região que deseja auditar. A área considerada será a extensão visível no momento em que a varredura for iniciada.
2. Abra a aba **Aa — Auditor de Nomenclatura**.
3. Clique em **Iniciar varredura**.
4. Aguarde o processamento das áreas. O painel informa o progresso, a quantidade de segmentos analisados e as ocorrências encontradas.
5. Clique em uma ocorrência para centralizar o mapa no segmento e destacá-lo.
6. Confira o nome atual e a sugestão apresentada.
7. Clique em **Aplicar sugestão** para alterar apenas aquele nome, ou use **Aplicar todas as sugestões** para aplicar as pendências encontradas.
8. Revise as alterações no WME e use o botão **Salvar** do próprio editor somente quando estiver satisfeito.

Os botões **Parar** e **Limpar** permitem interromper a varredura após a etapa em andamento e limpar os resultados, respectivamente.

## 📝 Padrão de abreviaturas

As regras iniciais do auditor foram montadas com base na referência comunitária de abreviaturas para o Brasil:

**[Waze Discuss — Abreviaturas](https://www.waze.com/discuss/t/abreviaturas/389383)**

A tabela de referência reúne abreviaturas de vias e abreviaturas comuns, seguindo referências como os padrões de endereçamento dos Correios, VOLP e ABNT. O script aplica o conjunto de regras implementado em seu código; portanto, a lista de termos reconhecidos pode não abranger todos os itens da publicação.

## ⚠️ Cuidados e comportamento das alterações

- **O script não salva automaticamente.** Aplicar uma sugestão altera os dados locais do WME; a gravação no servidor depende de uma ação manual do editor.
- O nome original da rua não é renomeado globalmente. O script reutiliza uma rua existente com o nome sugerido na mesma cidade ou cria uma nova, e então atualiza o vínculo do segmento. Isso evita alterar inadvertidamente outros segmentos que compartilhem a rua original.
- Antes de aplicar uma sugestão, o script verifica se o vínculo do segmento continua compatível com o que foi auditado.
- A varredura depende dos dados que o WME carrega conforme o deslocamento do mapa. A análise é feita no zoom 17 e usa áreas com sobreposição para reduzir a chance de deixar espaços sem analisar.
- As sugestões são automáticas: confira o contexto e a nomenclatura local antes de salvar.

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
