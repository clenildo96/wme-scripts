// ==UserScript==
// @name         Auditor de Nomenclatura WME
// @namespace    AuditorNomenclaturaWME
// @version      1.0.6
// @description  Audita nomes completos e endereços alternativos de segmentos no padrão de abreviaturas brasileiro.
// @author       Clenildo
// @homepageURL  https://github.com/clenildo96/wme-scripts/tree/main/WME%20Auditor%20de%20Nomenclatura
// @supportURL   https://www.waze.com/discuss/t/abreviaturas/389383
// @icon         https://raw.githubusercontent.com/clenildo96/wme-scripts/main/WME%20Auditor%20de%20Nomenclatura/icon.png
// @updateURL    https://raw.githubusercontent.com/clenildo96/wme-scripts/main/WME%20Auditor%20de%20Nomenclatura/WME-Auditor-de-Nomenclatura.user.js
// @downloadURL  https://raw.githubusercontent.com/clenildo96/wme-scripts/main/WME%20Auditor%20de%20Nomenclatura/WME-Auditor-de-Nomenclatura.user.js
// @match        https://www.waze.com/*/editor*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const SCRIPT_ID = 'auditor-nomenclatura-wme';
    const SCRIPT_NAME = 'Auditor de Nomenclatura WME';
    const LAYER_NAME = 'auditor-nomenclatura-segmentos';
    const SELECTED_LAYER_NAME = 'auditor-nomenclatura-segmento-selecionado';
    const PREFIX = '[Auditor Nomenclatura]';
    const ZOOM_VARREDURA = 17;
    const ZOOM_OCORRENCIA = 19;

    const REGRAS = [
        ['desembargador', 'Des.'],
        ['engenheiro', 'Eng.'],
        ['governador', 'Gov.'],
        ['presidente', 'Pres.'],
        ['professor', 'Prof.'],
        ['vereador', 'Ver.'],
        ['marechal', 'Mal.'],
        ['ministro', 'Min.'],
        ['coronel', 'Cel.'],
        ['deputado', 'Dep.'],
        ['general', 'Gen.'],
        ['agrícola', 'Agr.'],
        ['balneário', 'Bal.'],
        ['chácara', 'Ch.'],
        ['conjunto', 'Cj.'],
        ['fazenda', 'Faz.'],
        ['galeria', 'Gal.'],
        ['granja', 'Gja.'],
        ['loteamento', 'Lot.'],
        ['marginal', 'Marg.'],
        ['parque', 'Prq.'],
        ['quadra', 'Q.'],
        ['senhora', 'Sra.'],
        ['senhor', 'Sr.'],
        ['divisão', 'Di.'],
        ['direita', 'Dir.'],
        ['esquerda', 'Esq.'],
        ['doutor', 'Dr.'],
        ['dona', 'Da.'],
        ['jardim', 'Jd.'],
        ['júnior', 'Jr.'],
        ['largo', 'Lg.'],
        ['padre', 'Pe.'],
        ['praça', 'Pç.'],
        ['praia', 'Pr.'],
        ['setor', 'St.'],
        ['viaduto', 'Vd.'],
        ['alameda', 'Al.'],
        ['avenida', 'Av.'],
        ['rodovia', 'Rod.'],
        ['estrada', 'Est.'],
        ['travessa', 'Tv.'],
        ['beco', 'B.'],
        ['rua', 'R.'],
        ['via', 'V.'],
        ['vila', 'Vl.']
    ];

    let sdk = null;
    let tabPane = null;
    let painel = null;
    let ocorrencias = new Map();
    let segmentoSelecionadoId = null;
    // Segmentos marcados na lista para aplicação deliberada pelo editor.
    const segmentosSelecionados = new Set();
    let varrendo = false;
    let pararSolicitado = false;
    let bboxInicial = null;
    let pontosVarredura = [];
    let indicePonto = 0;
    let totalSegmentosAnalisados = new Set();
    let temporizadorFallback = null;
    let aguardandoCarregamento = false;
    let centroOriginal = null;
    let zoomOriginal = null;
    let bboxVarredura = null;
    let temporizadorAuditoriaAutomatica = null;

    const normalizar = texto => String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR')
        .trim();

    // Analisa cada ocorrência separadamente. A classificação é uma heurística
    // conservadora e explicável; nunca bloqueia a decisão do editor.
    const TIPOS_LOGRADOURO_INICIAIS = new Set([
        'rua', 'avenida', 'alameda', 'rodovia', 'estrada', 'travessa',
        'beco', 'via', 'praça', 'praia', 'viaduto', 'largo'
    ]);
    const TITULOS_E_CARGOS = new Set([
        'professor', 'engenheiro', 'doutor', 'desembargador', 'governador',
        'presidente', 'vereador', 'marechal', 'ministro', 'coronel',
        'deputado', 'general', 'padre', 'senhor', 'senhora', 'dona'
    ]);
    const SOBRENOMES_COMUNS = new Set([
        'silva', 'santos', 'souza', 'sousa', 'oliveira', 'pereira', 'costa',
        'rodrigues', 'almeida', 'nascimento', 'lima', 'araujo', 'araújo',
        'fernandes', 'carvalho', 'gomes', 'martins', 'rocha', 'ribeiro'
    ]);

    function analisarContextoPalavra(nomeCompleto, palavra, indice, tokens) {
        const palavraNorm = normalizar(palavra);
        const anterior = tokens[indice - 1]?.norm || '';
        const seguinte = tokens[indice + 1]?.norm || '';
        const duasAntes = tokens[indice - 2]?.norm || '';
        const inicio = indice === 0;

        // Protege padrões conhecidos de sobrenome/denominação, como "Silva Jardim".
        if (palavraNorm === 'jardim' && (SOBRENOMES_COMUNS.has(anterior) ||
            (indice === tokens.length - 1 && SOBRENOMES_COMUNS.has(duasAntes)))) {
            return {
                classificacao: 'PRESERVAR',
                motivo: 'A palavra aparece junto a um sobrenome ou padrão de denominação própria; preserve para evitar alterar o nome.'
            };
        }

        if (inicio && TIPOS_LOGRADOURO_INICIAIS.has(palavraNorm)) {
            return {
                classificacao: 'ALTA CONFIANÇA',
                motivo: 'A palavra está na posição inicial e é utilizada como tipo de logradouro.'
            };
        }

        if (inicio && ['jardim', 'parque', 'vila', 'conjunto', 'loteamento', 'balneario', 'chacara', 'fazenda', 'granja'].includes(palavraNorm) &&
            ['de', 'da', 'do', 'das', 'dos'].includes(seguinte)) {
            return {
                classificacao: 'ALTA CONFIANÇA',
                motivo: 'A palavra inicia uma expressão descritiva de localidade, seguida de um conectivo.'
            };
        }

        if (TITULOS_E_CARGOS.has(palavraNorm)) {
            return {
                classificacao: 'REVISAR',
                motivo: 'Pode ser um título/cargo que antecede o nome de uma pessoa, mas também pode integrar uma denominação própria.'
            };
        }

        if (palavraNorm === 'jardim' || palavraNorm === 'vila' || palavraNorm === 'parque') {
            return {
                classificacao: 'REVISAR',
                motivo: 'A palavra pode designar um tipo de localidade ou fazer parte de um nome próprio; o contexto não é conclusivo.'
            };
        }

        if (['direita', 'esquerda'].includes(palavraNorm)) {
            return {
                classificacao: 'REVISAR',
                motivo: 'A palavra pode indicar uma referência direcional, mas também pode integrar o nome oficial.'
            };
        }

        return {
            classificacao: 'REVISAR',
            motivo: 'A palavra possui regra de abreviação, mas o contexto não fornece evidência suficiente para confirmar seu uso como termo descritivo.'
        };
    }

    function analisarNome(nome) {
        if (!nome) return { sugestao: null, analises: [] };
        const texto = String(nome).trim();
        const tokens = [];
        const tokenRegex = /[^\s,./-]+/g;
        let tokenMatch;
        while ((tokenMatch = tokenRegex.exec(texto)) !== null) {
            tokens.push({ texto: tokenMatch[0], norm: normalizar(tokenMatch[0]), inicio: tokenMatch.index, fim: tokenRegex.lastIndex });
        }

        const regrasOrdenadas = [...REGRAS].sort((a, b) => b[0].length - a[0].length);
        const analises = [];
        const substituicoes = [];
        for (const token of tokens) {
            const regra = regrasOrdenadas.find(([termo]) => normalizar(termo) === token.norm);
            if (!regra) continue;
            const indice = tokens.indexOf(token);
            const contexto = analisarContextoPalavra(texto, token.texto, indice, tokens);
            analises.push({
                palavra: token.texto,
                abreviatura: regra[1],
                classificacao: contexto.classificacao,
                motivo: contexto.motivo,
                posicao: indice + 1,
                inicio: token.inicio,
                fim: token.fim
            });
            // A sugestão é mantida para todas as ocorrências: a classificação orienta,
            // mas não bloqueia o botão de aplicação nem a aplicação em lote.
            substituicoes.push({ inicio: token.inicio, fim: token.fim, valor: regra[1] });
        }

        let sugestao = texto;
        for (const item of substituicoes.reverse()) {
            sugestao = sugestao.slice(0, item.inicio) + item.valor + sugestao.slice(item.fim);
        }
        if (!substituicoes.length || normalizar(sugestao) === normalizar(nome)) sugestao = null;
        return { sugestao, analises };
    }

    function sugerirNome(nome) {
        return analisarNome(nome).sugestao;
    }

    function htmlAnalises(analises) {
        if (!analises || !analises.length) return '';
        const estilos = {
            'ALTA CONFIANÇA': 'background:#e7f5ec;color:#176b39;border:1px solid #a9d8b8',
            'REVISAR': 'background:#fff4d6;color:#805900;border:1px solid #ead08a',
            'PRESERVAR': 'background:#fdeaea;color:#9b2525;border:1px solid #e8b0b0'
        };
        return analises.map(a => `<div style="display:flex;align-items:flex-start;gap:6px;flex-wrap:wrap;margin-top:5px;font-size:11px"><span style="padding:2px 6px;border-radius:9px;font-weight:700;${estilos[a.classificacao] || ''}">${escaparHTML(a.classificacao)}</span><span><b>${escaparHTML(a.palavra)}</b> → ${escaparHTML(a.abreviatura)}: ${escaparHTML(a.motivo)}</span></div>`).join('');
    }

    function escaparRegex(valor) {
        return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function log(...args) {
        console.log(PREFIX, ...args);
    }

    function iniciarSDK() {
        if (!window.SDK_INITIALIZED) {
            setTimeout(iniciarSDK, 400);
            return;
        }

        window.SDK_INITIALIZED.then(() => {
            try {
                if (typeof window.getWmeSdk !== 'function') {
                    throw new Error('getWmeSdk não está disponível.');
                }

                sdk = window.getWmeSdk({
                    scriptId: SCRIPT_ID,
                    scriptName: SCRIPT_NAME
                });

                iniciar();
            } catch (erro) {
                console.error(PREFIX, 'Falha ao inicializar SDK:', erro);
            }
        }).catch(erro => console.error(PREFIX, erro));
    }

    async function iniciar() {
        const registro = await sdk.Sidebar.registerScriptTab();
        registro.tabLabel.textContent = 'Aa';
        registro.tabLabel.title = SCRIPT_NAME;
        tabPane = registro.tabPane;

        criarInterface();
        criarCamada();
        criarCamadaSelecao();
        configurarEventos();

        log('Inicializado. A auditoria automática será executada sempre que novos segmentos forem carregados no mapa.');
        // Cobre o caso em que o primeiro evento de carregamento ocorreu antes
        // de o script terminar sua inicialização.
        agendarAuditoriaAutomatica(900);
    }

    function criarCamada() {
        sdk.Map.addLayer({
            layerName: LAYER_NAME,
            zIndexing: true,
            styleRules: [{
                style: {
                    stroke: true,
                    strokeColor: '#FF00FF',
                    strokeWidth: 12,
                    strokeOpacity: 0.5,
                    fill: false,
                    // A camada é apenas visual: os cliques atravessam o destaque
                    // e chegam ao mapa do WME para selecionar o segmento.
                    pointerEvents: 'none'
                }
            }]
        });
    }

    function criarCamadaSelecao() {
        sdk.Map.addLayer({
            layerName: SELECTED_LAYER_NAME,
            zIndexing: true,
            styleRules: [{
                style: {
                    stroke: true,
                    strokeColor: '#FFFF00',
                    strokeWidth: 18,
                    strokeOpacity: 0.5,
                    fill: false,
                    pointerEvents: 'none'
                }
            }]
        });
    }

    function destacarSegmentoSelecionado(item) {
        segmentoSelecionadoId = item ? String(item.id) : null;
        sdk.Map.removeAllFeaturesFromLayer({ layerName: SELECTED_LAYER_NAME });

        if (item && item.geometry) {
            sdk.Map.addFeaturesToLayer({
                layerName: SELECTED_LAYER_NAME,
                features: [{
                    type: 'Feature',
                    id: String(item.id),
                    geometry: item.geometry,
                    properties: { segmentoSelecionado: true }
                }]
            });
        }

        atualizarCartaoSelecionado();
    }

    function atualizarCartaoSelecionado() {
        const cards = el('lista').querySelectorAll('[data-segmento-id]');
        cards.forEach(card => {
            const selecionado = segmentosSelecionados.has(card.dataset.segmentoId);
            card.style.border = selecionado
                ? '2px solid #e0a800'
                : '1px solid var(--border-color,#ccc)';
            card.style.borderLeft = selecionado
                ? '6px solid #ffb300'
                : '4px solid #ff1744';
            card.style.background = selecionado
                ? 'rgba(255,193,7,.16)'
                : 'var(--surface-primary,transparent)';
            const indicador = card.querySelector('.anwme-selecionado');
            if (indicador) indicador.style.display = selecionado ? 'inline-flex' : 'none';
            card.setAttribute('aria-selected', selecionado ? 'true' : 'false');
        });
        const contador = el('selecionados');
        if (contador) contador.textContent = String(segmentosSelecionados.size);
    }

    function selecionarOcorrenciaLista(item, evento) {
        const id = String(item.id);
        if (evento && (evento.ctrlKey || evento.metaKey)) {
            if (segmentosSelecionados.has(id)) segmentosSelecionados.delete(id);
            else segmentosSelecionados.add(id);
        } else {
            segmentosSelecionados.clear();
            segmentosSelecionados.add(id);
        }
        localizarOcorrencia(item);
        atualizarCartaoSelecionado();
    }

    function selecionarTodasOcorrencias() {
        segmentosSelecionados.clear();
        for (const item of ocorrencias.values()) segmentosSelecionados.add(String(item.id));
        atualizarCartaoSelecionado();
        el('status').textContent = `${segmentosSelecionados.size} ocorrência(s) selecionada(s).`;
    }

    function alvoEditavel(elemento) {
        return !!elemento.closest('input, textarea, select, [contenteditable="true"]');
    }

    function configurarAtalhosTeclado() {
        document.addEventListener('keydown', evento => {
            const lista = el('lista');
            const dentroDaLista = lista && (lista.contains(evento.target) || lista.contains(document.activeElement));
            if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'a' && dentroDaLista && !alvoEditavel(evento.target)) {
                evento.preventDefault();
                selecionarTodasOcorrencias();
                return;
            }

            if (evento.shiftKey && evento.altKey && evento.key.toLowerCase() === 'a' && !alvoEditavel(evento.target)) {
                evento.preventDefault();
                aplicarOcorrenciasSelecionadas();
            }
        });
    }

    async function aplicarOcorrenciasSelecionadas() {
        if (!segmentosSelecionados.size) {
            el('status').textContent = 'Nenhuma ocorrência selecionada.';
            return;
        }

        const selecionados = [...segmentosSelecionados]
            .map(id => ocorrencias.get(String(id)))
            .filter(Boolean);
        const totalPendentes = selecionados.reduce((total, item) =>
            total + item.nomes.filter(nome => !nome.aplicado).length, 0);

        if (!totalPendentes) {
            el('status').textContent = 'As ocorrências selecionadas já foram aplicadas.';
            return;
        }

        let aplicadas = 0;
        let falhas = 0;
        for (const item of selecionados) {
            for (const nome of item.nomes) {
                if (nome.aplicado) continue;
                const sucesso = await aplicarSugestao(item, nome, true);
                if (sucesso) aplicadas++;
                else falhas++;
            }
        }

        atualizarLista();
        atualizarCartaoSelecionado();
        el('status').textContent = `${aplicadas} sugestão(ões) aplicada(s) localmente em ${selecionados.length} segmento(s).${falhas ? ` ${falhas} falha(s).` : ''} Nada foi salvo.`;
        if (falhas) alert(`${aplicadas} sugestão(ões) aplicada(s).
${falhas} não puderam ser aplicadas. Consulte o console para detalhes.`);
    }

    function configurarEventos() {
        sdk.Events.on({
            eventName: 'wme-map-data-loaded',
            eventHandler: () => {
                // Durante a varredura manual, o evento apenas avança a etapa atual.
                if (varrendo) {
                    if (aguardandoCarregamento) concluirEtapaCarregamento();
                    return;
                }

                // Fora da varredura manual, audita automaticamente os segmentos
                // recém-carregados na área atual do mapa, sem mover ou alterar o zoom.
                agendarAuditoriaAutomatica(300);
            }
        });
    }

    function agendarAuditoriaAutomatica(atraso = 300) {
        if (varrendo) return;
        clearTimeout(temporizadorAuditoriaAutomatica);
        temporizadorAuditoriaAutomatica = setTimeout(() => {
            if (varrendo || !sdk) return;
            try {
                const extensaoAtual = sdk.Map.getMapExtent();
                if (!Array.isArray(extensaoAtual) || extensaoAtual.length !== 4) return;
                bboxVarredura = extensaoAtual;
                analisarSegmentosCarregados();
                const total = totalSegmentosAnalisados.size;
                el('status').textContent = `Auditoria automática ativa. ${total} segmento(s) analisado(s), ${ocorrencias.size} ocorrência(s) identificada(s).`;
            } catch (erro) {
                log('Falha na auditoria automática:', erro);
            }
        }, atraso);
    }

    function criarInterface() {
        tabPane.innerHTML = `
            <div id="anwme" style="padding:12px;font:13px Arial,sans-serif;color:var(--text-primary,#222)">
                <div style="font-size:17px;font-weight:700;margin-bottom:8px">Auditor de Nomenclatura</div>
                <div style="color:var(--text-secondary,#666);margin-bottom:12px;line-height:1.4">
                    Analisa automaticamente os segmentos conforme são carregados no mapa e marca as ocorrências encontradas. A varredura manual amplia a análise da região desejada no zoom 17. Os destaques não bloqueiam a seleção dos segmentos no WME.
                    O auditor apresenta alertas e sugestões para avaliação do editor. Nenhuma alteração é salva automaticamente.
                </div>

                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
                    <button id="anwme-iniciar" class="btn btn-primary">Iniciar varredura</button>
                    <button id="anwme-parar" class="btn" disabled>Parar</button>
                    <button id="anwme-limpar" class="btn">Limpar</button>
                </div>

                <div style="border:1px solid var(--border-color,#ccc);border-radius:6px;padding:10px;margin-bottom:12px">
                    <div id="anwme-status" style="font-weight:600">Aguardando carregamento dos segmentos para auditoria automática.</div>
                    <div style="height:7px;background:var(--surface-tertiary,#ddd);border-radius:5px;margin:8px 0;overflow:hidden">
                        <div id="anwme-progresso" style="height:100%;width:0%;background:#168a50"></div>
                    </div>
                    <div style="display:flex;justify-content:space-between;gap:8px">
                        <span>Etapas: <b id="anwme-etapas">0/0</b></span>
                        <span>Segmentos: <b id="anwme-total">0</b></span>
                    </div>
                    <div style="margin-top:5px">Ocorrências: <b id="anwme-achados" style="color:#e53935">0</b></div>
                </div>

                <div style="font-weight:700;margin-bottom:6px">Ocorrências encontradas</div>
                <div id="anwme-lista" style="display:flex;flex-direction:column;gap:7px">
                    <div style="color:var(--text-secondary,#777)">Nenhuma ocorrência encontrada.</div>
                </div>
                <div id="anwme-detalhe" style="margin-top:10px"></div>
                <div style="font-size:11px;color:var(--text-secondary,#777);margin-top:14px;line-height:1.4">
                    As regras iniciais seguem a tabela de abreviaturas da Wazeopedia Brasil.
                    Aplicar altera somente os dados locais do WME. O script nunca aciona Salvar; revise as alterações e salve manualmente quando desejar.
                </div>
            </div>
        `;

        document.getElementById('anwme-iniciar').addEventListener('click', iniciarVarredura);
        document.getElementById('anwme-parar').addEventListener('click', pararVarredura);
        document.getElementById('anwme-limpar').addEventListener('click', limparResultados);
        configurarAtalhosTeclado();
    }

    function el(id) {
        return document.getElementById('anwme-' + id);
    }

    function atualizarPainel() {
        el('etapas').textContent = `${Math.min(indicePonto, pontosVarredura.length)}/${pontosVarredura.length}`;
        el('total').textContent = totalSegmentosAnalisados.size;
        el('achados').textContent = ocorrencias.size;
        const percentual = pontosVarredura.length
            ? Math.round((Math.min(indicePonto, pontosVarredura.length) / pontosVarredura.length) * 100)
            : 0;
        el('progresso').style.width = percentual + '%';
    }

    function obterNomesDoSegmento(segmento) {
        const nomes = [];
        if (!segmento) return nomes;

        if (segmento.primaryStreetId != null) {
            const rua = sdk.DataModel.Streets.getById({ streetId: segmento.primaryStreetId });
            if (rua && rua.name) nomes.push({
                tipo: 'Principal', nome: rua.name, streetId: rua.id,
                cityId: rua.cityId, sugestao: sugerirNome(rua.name), analises: analisarNome(rua.name).analises, aplicado: false
            });
        }

        for (const streetId of (segmento.alternateStreetIds || [])) {
            const rua = sdk.DataModel.Streets.getById({ streetId });
            if (rua && rua.name) nomes.push({
                tipo: 'Alternativo', nome: rua.name, streetId: rua.id,
                cityId: rua.cityId, sugestao: sugerirNome(rua.name), analises: analisarNome(rua.name).analises, aplicado: false
            });
        }
        return nomes;
    }

    function dentroDoBbox(geometria, bbox) {
        if (!geometria || !Array.isArray(geometria.coordinates)) return false;

        // Verifica interseção dos envelopes, não apenas vértices dentro da área.
        // Assim também inclui segmentos longos que cruzam o viewport.
        const coords = geometria.type === 'LineString'
            ? geometria.coordinates.filter(ponto => Array.isArray(ponto) && ponto.length >= 2 && Number.isFinite(ponto[0]) && Number.isFinite(ponto[1]))
            : [];
        if (!coords.length) return false;

        const longitudes = coords.map(ponto => ponto[0]);
        const latitudes = coords.map(ponto => ponto[1]);
        const minLon = Math.min(...longitudes);
        const maxLon = Math.max(...longitudes);
        const minLat = Math.min(...latitudes);
        const maxLat = Math.max(...latitudes);

        return maxLon >= bbox[0] && minLon <= bbox[2] &&
               maxLat >= bbox[1] && minLat <= bbox[3];
    }

    function analisarSegmentosCarregados() {
        let segmentos = [];
        try {
            segmentos = sdk.DataModel.Segments.getAll();
        } catch (erro) {
            log('Erro consultando segmentos:', erro);
            return;
        }

        for (const segmento of segmentos) {
            if (!segmento || !segmento.geometry || !dentroDoBbox(segmento.geometry, bboxVarredura)) continue;
            const id = String(segmento.id);
            totalSegmentosAnalisados.add(id);

            const nomes = obterNomesDoSegmento(segmento);
            const nomesComProblema = nomes.map(item => { const analise = analisarNome(item.nome); return { ...item, sugestao: analise.sugestao, analises: analise.analises }; })
                .filter(item => item.sugestao);
            if (!nomesComProblema.length) continue;

            // Uma ocorrência por segmento, contendo TODOS os nomes que precisam de revisão.
            const existente = ocorrencias.get(id);
            const nomesMap = new Map((existente?.nomes || []).map(item => [String(item.streetId), item]));
            for (const item of nomesComProblema) nomesMap.set(String(item.streetId), item);

            ocorrencias.set(id, {
                id: segmento.id,
                nomes: [...nomesMap.values()],
                geometry: segmento.geometry
            });
        }

        atualizarLista();
        atualizarPainel();
    }

    function criarPontosVarredura(bboxArea, bboxViewport17) {
        const [esquerda, sul, direita, norte] = bboxArea;
        const larguraTela = Math.max(0.0001, bboxViewport17[2] - bboxViewport17[0]);
        const alturaTela = Math.max(0.0001, bboxViewport17[3] - bboxViewport17[1]);
        const passoLon = larguraTela * 0.70;
        const passoLat = alturaTela * 0.70;
        const pontos = [];
        const inicioLon = (esquerda + direita) / 2;
        const inicioLat = (sul + norte) / 2;
        pontos.push({ lon: inicioLon, lat: inicioLat });

        // Grade com 30% de sobreposição entre telas para evitar lacunas.
        const cols = Math.max(1, Math.ceil((direita - esquerda) / passoLon) + 1);
        const rows = Math.max(1, Math.ceil((norte - sul) / passoLat) + 1);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const lon = esquerda + (c + 0.5) * passoLon;
                const lat = sul + (r + 0.5) * passoLat;
                if (lon <= direita + larguraTela / 2 && lat <= norte + alturaTela / 2) {
                    pontos.push({ lon, lat });
                }
            }
        }
        const vistos = new Set();
        return pontos.filter(p => { const k = p.lon.toFixed(7) + ',' + p.lat.toFixed(7); if (vistos.has(k)) return false; vistos.add(k); return true; });
    }

    async function iniciarVarredura() {
        if (varrendo) return;

        try {
            bboxVarredura = sdk.Map.getMapExtent();
            if (!Array.isArray(bboxVarredura) || bboxVarredura.length !== 4) {
                throw new Error('Não foi possível obter a extensão atual do mapa.');
            }

            centroOriginal = sdk.Map.getMapCenter();
            zoomOriginal = sdk.Map.getZoomLevel();
            bboxInicial = [...bboxVarredura];

            ocorrencias.clear();
            segmentosSelecionados.clear();
            totalSegmentosAnalisados.clear();
            sdk.Map.removeAllFeaturesFromLayer({ layerName: LAYER_NAME });
            destacarSegmentoSelecionado(null);

            varrendo = true;
            pararSolicitado = false;
            indicePonto = 0;
            pontosVarredura = [];
            el('iniciar').disabled = true;
            el('parar').disabled = false;
            el('status').textContent = 'Ajustando mapa para zoom 17...';
            el('detalhe').innerHTML = '';

            sdk.Map.setZoomLevel({ zoomLevel: ZOOM_VARREDURA });
            setTimeout(() => {
                if (!varrendo) return;
                const viewport17 = sdk.Map.getMapExtent();
                pontosVarredura = criarPontosVarredura(bboxVarredura, viewport17);
                // Reposiciona no centro da área originalmente selecionada.
                sdk.Map.setMapCenter({ lonLat: centroOriginal, zoomLevel: ZOOM_VARREDURA });
                setTimeout(() => {
                    if (!varrendo) return;
                    analisarSegmentosCarregados();
                    irParaProximaEtapa();
                }, 900);
            }, 900);
        } catch (erro) {
            el('status').textContent = 'Erro: ' + erro.message;
            varrendo = false;
            el('iniciar').disabled = false;
            el('parar').disabled = true;
        }
    }

    function irParaProximaEtapa() {
        if (!varrendo) return;
        if (pararSolicitado || indicePonto >= pontosVarredura.length) {
            finalizarVarredura();
            return;
        }

        const ponto = pontosVarredura[indicePonto];
        el('status').textContent = `Varrendo no zoom 17: área ${indicePonto + 1} de ${pontosVarredura.length}...`;
        aguardandoCarregamento = true;
        sdk.Map.setMapCenter({ lonLat: ponto, zoomLevel: ZOOM_VARREDURA });
        clearTimeout(temporizadorFallback);
        temporizadorFallback = setTimeout(concluirEtapaCarregamento, 1800);
    }

    function concluirEtapaCarregamento() {
        if (!varrendo || !aguardandoCarregamento) return;
        aguardandoCarregamento = false;
        clearTimeout(temporizadorFallback);
        analisarSegmentosCarregados();
        indicePonto++;
        atualizarPainel();
        setTimeout(irParaProximaEtapa, 350);
    }

    function finalizarVarredura() {
        varrendo = false;
        aguardandoCarregamento = false;
        clearTimeout(temporizadorFallback);
        el('iniciar').disabled = false;
        el('parar').disabled = true;
        el('status').textContent = pararSolicitado ? 'Varredura interrompida.' : 'Varredura concluída.';

        if (centroOriginal) {
            sdk.Map.setMapCenter({ lonLat: centroOriginal, zoomLevel: zoomOriginal });
        }
        atualizarPainel();
        log('Varredura finalizada:', totalSegmentosAnalisados.size, 'segmentos;', ocorrencias.size, 'ocorrências.');
    }

    function pararVarredura() {
        if (!varrendo) return;
        pararSolicitado = true;
        el('status').textContent = 'Parando após a etapa atual...';
    }

    function limparResultados() {
        if (varrendo) {
            pararSolicitado = true;
            pararVarredura();
        }

        ocorrencias.clear();
        segmentosSelecionados.clear();
        totalSegmentosAnalisados.clear();
        sdk.Map.removeAllFeaturesFromLayer({ layerName: LAYER_NAME });
        destacarSegmentoSelecionado(null);
        atualizarLista();
        atualizarPainel();
        el('detalhe').innerHTML = '';
        el('status').textContent = 'Resultados limpos.';
    }

    function atualizarLista() {
        const lista = el('lista');
        if (!ocorrencias.size) {
            lista.innerHTML = '<div style="color:var(--text-secondary,#777)">Nenhuma ocorrência encontrada.</div>';
            segmentosSelecionados.clear();
            atualizarCartaoSelecionado();
            return;
        }

        // Remove da seleção os segmentos que não estão mais na lista de resultados.
        for (const id of [...segmentosSelecionados]) {
            if (!ocorrencias.has(String(id))) segmentosSelecionados.delete(String(id));
        }

        lista.innerHTML = '';
        for (const item of ocorrencias.values()) {
            const card = document.createElement('div');
            card.dataset.segmentoId = String(item.id);
            card.tabIndex = 0;
            card.setAttribute('role', 'option');
            card.setAttribute('aria-selected', segmentosSelecionados.has(String(item.id)) ? 'true' : 'false');
            card.style.cssText = 'border:1px solid var(--border-color,#ccc);border-left:4px solid #ff1744;border-radius:7px;padding:10px;background:var(--surface-primary,transparent);transition:background .15s,border .15s;cursor:pointer;outline-offset:2px';
            const linhas = item.nomes.map(n => `
                <div style="margin-top:9px;padding-top:8px;border-top:1px solid var(--border-color,#ddd)">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                        <small style="color:var(--text-secondary,#777);font-weight:600">${escaparHTML(n.tipo.toUpperCase())}</small>
                        ${n.aplicado ? '<span style="color:#168a50;font-size:11px;font-weight:700">✓ ALTERADO LOCALMENTE</span>' : '<span style="color:#b26a00;font-size:11px">ALERTA</span>'}
                    </div>
                    <div style="margin-top:4px;${n.aplicado ? 'text-decoration:line-through;color:var(--text-secondary,#777)' : ''}">${escaparHTML(n.nome)}</div>
                    <div style="color:#168a50;margin-top:3px;font-weight:600">Sugestão: ${escaparHTML(n.sugestao)}</div>
                    ${htmlAnalises(n.analises)}
                </div>`).join('');
            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <strong>Segmento ${item.id}</strong>
                    <span class="anwme-selecionado" style="display:none;align-items:center;background:#ffb300;color:#302400;border-radius:10px;padding:3px 7px;font-size:10px;font-weight:800;white-space:nowrap">● SELECIONADO</span>
                    <span style="font-size:11px;color:var(--text-secondary,#777)">${item.nomes.filter(n => n.aplicado).length}/${item.nomes.length} alterado(s)</span>
                </div>
                ${linhas}
                <div style="font-size:11px;color:var(--text-secondary,#777);margin-top:9px">Clique para selecionar e localizar.</div>
            `;
            card.addEventListener('click', evento => {
                card.focus();
                selecionarOcorrenciaLista(item, evento);
            });
            card.addEventListener('keydown', evento => {
                if (evento.key === ' ' || evento.key === 'Enter') {
                    evento.preventDefault();
                    selecionarOcorrenciaLista(item, evento);
                }
            });
            lista.appendChild(card);
        }

        atualizarCartaoSelecionado();
        adicionarDestaquesNaCamada();
    }

    async function aplicarSugestao(item, nome, silencioso = false) {
        if (!nome || nome.aplicado) return;
        try {
            if (nome.cityId == null) {
                throw new Error('A rua não possui cidade vinculada. Por segurança, a sugestão não foi aplicada.');
            }

            // Reutiliza uma rua com o mesmo nome/cidade ou cria uma nova. A rua original
            // não é renomeada, pois pode estar compartilhada por outros segmentos.
            let novaRua = sdk.DataModel.Streets.getStreet({
                cityId: nome.cityId,
                streetName: nome.sugestao
            });
            if (!novaRua) {
                novaRua = sdk.DataModel.Streets.addStreet({
                    cityId: nome.cityId,
                    streetName: nome.sugestao
                });
            }
            if (!novaRua || novaRua.id == null) throw new Error('Não foi possível criar/localizar a rua com o nome sugerido.');

            const segmentoAtual = sdk.DataModel.Segments.getById({ segmentId: Number(item.id) });
            if (!segmentoAtual) throw new Error('Segmento não está mais carregado no WME.');

            let primaryStreetId = segmentoAtual.primaryStreetId;
            let alternateStreetIds = [...(segmentoAtual.alternateStreetIds || [])];
            if (nome.tipo === 'Principal') {
                if (primaryStreetId !== nome.streetId) throw new Error('O nome principal do segmento mudou desde a auditoria. Atualize a varredura antes de aplicar.');
                primaryStreetId = novaRua.id;
            } else {
                const indice = alternateStreetIds.indexOf(nome.streetId);
                if (indice < 0) throw new Error('O nome alternativo não está mais vinculado ao segmento.');
                alternateStreetIds[indice] = novaRua.id;
            }

            const addressData = { alternateStreetIds };
            if (primaryStreetId != null) addressData.primaryStreetId = primaryStreetId;
            sdk.DataModel.Segments.updateAddress({
                segmentId: Number(item.id),
                addressData
            });

            nome.aplicado = true;
            nome.nomeAnterior = nome.nome;
            nome.nome = nome.sugestao;
            nome.streetId = novaRua.id;
            nome.cityId = novaRua.cityId;
            nome.sugestao = nome.nome;
            if (!silencioso) {
                el('status').textContent = `Sugestão aplicada ao segmento ${item.id}. Ainda não foi salva.`;
                atualizarLista();
                mostrarDetalhe(item);
            }
            return true;
        } catch (erro) {
            log('Falha ao aplicar sugestão:', item.id, nome.nome, erro);
            if (!silencioso) alert('Não foi possível aplicar a sugestão.\n\n' + (erro?.message || erro));
            return false;
        }
    }

    function adicionarDestaquesNaCamada() {
        const features = [];
        for (const item of ocorrencias.values()) {
            features.push({
                type: 'Feature',
                id: item.id,
                geometry: item.geometry,
                properties: {
                    segmentoId: item.id,
                    nomesAuditados: item.nomes.map(n => n.nome).join(' | ')
                }
            });
        }

        sdk.Map.removeAllFeaturesFromLayer({ layerName: LAYER_NAME });
        if (features.length) {
            sdk.Map.addFeaturesToLayer({
                layerName: LAYER_NAME,
                features
            });
        }
    }

    function localizarOcorrencia(item) {
        destacarSegmentoSelecionado(item);
        sdk.Map.centerMapOnGeometry({ geometry: item.geometry });
        sdk.Map.setZoomLevel({ zoomLevel: ZOOM_OCORRENCIA });
        mostrarDetalhe(item);
    }

    function mostrarDetalhe(item) {
        el('detalhe').innerHTML = `
            <div style="border:1px solid var(--border-color,#ccc);border-radius:6px;padding:10px">
                <div style="font-weight:700;margin-bottom:7px">Segmento ${item.id}</div>
                ${item.nomes.map(n => `<div style="margin-bottom:8px"><div style="font-size:11px;color:var(--text-secondary,#777)">NOME ${escaparHTML(n.tipo.toUpperCase())}</div><div>${escaparHTML(n.nome)}</div><div style="color:#168a50;font-weight:700">Sugestão: ${escaparHTML(n.sugestao)}</div>${htmlAnalises(n.analises)}</div>`).join('')}
                <div style="font-size:11px;color:var(--text-secondary,#777);margin-top:8px">
                    O auditor não salva alterações automaticamente. As sugestões são alertas para avaliação do editor.
                </div>
            </div>
        `;
    }

    function escaparHTML(valor) {
        return String(valor).replace(/[&<>"']/g, caractere => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[caractere]));
    }

    iniciarSDK();
})();
