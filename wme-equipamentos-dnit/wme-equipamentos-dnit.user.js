// ==UserScript==
// @name         WME Equipamentos DNIT
// @namespace    https://github.com/clenildo96/wme-scripts
// @version      1.0.1
// @description  Exibe radares e equipamentos de contagem do DNIT no Waze Map Editor, com consulta ao estudo técnico e à ficha oficial do equipamento.
// @author       Clenildo
// @homepageURL  https://github.com/clenildo96/wme-scripts
// @supportURL   https://github.com/clenildo96/wme-scripts/issues
// @updateURL    https://raw.githubusercontent.com/clenildo96/wme-scripts/main/wme-equipamentos-dnit/wme-equipamentos-dnit.user.js
// @downloadURL  https://raw.githubusercontent.com/clenildo96/wme-scripts/main/wme-equipamentos-dnit/wme-equipamentos-dnit.user.js
// @license      MIT
// @match        https://www.waze.com/*/editor*
// @match        https://beta.waze.com/*/editor*
// @exclude      https://www.waze.com/user/*editor/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=waze.com
// @grant        GM_info
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow 
// @connect      servicos.dnit.gov.br
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    /* ============================================================
       CONFIGURACAO
       ============================================================ */
    const SCRIPT_ID   = 'wme-dnit-equip';
    const SCRIPT_NAME = 'WME Equipamentos DNIT';
    // A versão exibida no WME é obtida diretamente do metadado @version.
    const SCRIPT_VERSION = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version)
        ? GM_info.script.version
        : '1.0.1';
    const LAYER_NAME  = 'dnit-equipamentos-pontos';
    const LAYER_CHECKBOX_NAME = 'DNIT — Equipamentos';

    const CORES = {
        REDUTOR:     '#28a745',
        CONTROLADOR: '#007BFF',
        COBERTURA:   '#FF5733',
        CONTINUA:    '#9C27B0'
    };

    const API = {
        RADARES:   'https://servicos.dnit.gov.br/services-sior/portal-multas/pncv/equipamentos',
        COBERTURA: 'https://servicos.dnit.gov.br/dadospnct-api/api/v1/coletaCobertura?historico=false',
        CONTINUA:  'https://servicos.dnit.gov.br/dadospnct-api/api/v1/coletaContinua?historico=false'
    };

    const DNIT_EQUIPAMENTO_URL = 'https://servicos.dnit.gov.br/multas/informacoes/equipamentos-fiscalizacao';
    const DNIT_ESTUDO_TECNICO_URL = 'https://servicos.dnit.gov.br/services-sior/portal-multas/pncv/estudo-tecnico-equipamento';
    const CACHE_TTL_MS = 5 * 60 * 1000;

    /* unsafeWindow = janela real da página (o SDK vive nela, não no sandbox) */
    const pageWindow = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;

    /* ============================================================
       ESTADO
       ============================================================ */
    let sdk = null;
    let pontos = [];
    let camadaCriada = false;
    let checkboxCriado = false;
    let cache = {};
    let busy = false;
    let cardEl = null;
    let cardPontoId = null;

    /* ============================================================
       LOG
       ============================================================ */
    function log(...args) { console.log('[WME DNIT]', ...args); }
    function logErro(...args) { console.error('[WME DNIT]', ...args); }

    /* ============================================================
       BOOTSTRAP
       ============================================================ */
    function iniciarSDK() {
        if (!pageWindow.SDK_INITIALIZED) {
            setTimeout(iniciarSDK, 500);
            return;
        }
        pageWindow.SDK_INITIALIZED
            .then(() => {
                if (typeof pageWindow.getWmeSdk !== 'function') {
                    throw new Error('getWmeSdk não está disponível.');
                }
                sdk = pageWindow.getWmeSdk({ scriptId: SCRIPT_ID, scriptName: SCRIPT_NAME });
                log('SDK inicializado:', sdk.getSDKVersion?.() || 'ok');
                iniciar();
            })
            .catch(erro => logErro('Erro no SDK:', erro));
    }

    async function iniciar() {
        if (!sdk) return;
        criarCSS();
        await criarSidebar();
        criarCamada();
        criarLayerSwitcher();
        configurarEventosSDK();
        log(`WME DNIT ${SCRIPT_VERSION} pronto.`);
    }

    /* ============================================================
       SIDEBAR
       ============================================================ */
    async function criarSidebar() {
        try {
            const resultado = await sdk.Sidebar.registerScriptTab();
            const tabLabel = resultado.tabLabel;
            const tabPane  = resultado.tabPane;

            tabLabel.textContent = '📡 DNIT';
            tabLabel.title = 'Equipamentos DNIT';

            tabPane.innerHTML = `
                <div class="dnit-container">
                    <div class="dnit-header">
                        <div class="dnit-title"><span>📡</span> DNIT</div>
                        <div class="dnit-version">${SCRIPT_VERSION}</div>
                    </div>
                    <div class="dnit-filtros">
                        <label class="dnit-check">
                            <input type="checkbox" id="chkRadares" checked>
                            <span class="dot" style="background:${CORES.REDUTOR}"></span>
                            Radares (Redutor + Controlador)
                        </label>
                        <label class="dnit-check">
                            <input type="checkbox" id="chkCobertura" checked>
                            <span class="dot" style="background:${CORES.COBERTURA}"></span>
                            Contagem: Cobertura
                        </label>
                        <label class="dnit-check">
                            <input type="checkbox" id="chkContinua" checked>
                            <span class="dot" style="background:${CORES.CONTINUA}"></span>
                            Contagem: Contínua
                        </label>
                    </div>
                    <button id="btnBuscarDnit" class="dnit-btn buscar">📍 Buscar Selecionados</button>
                    <button id="btnLimparDnit" class="dnit-btn limpar">🗑 Limpar Mapa</button>
                    <div id="dnitStatus" class="dnit-status">Aguardando ação...</div>
                    <div class="dnit-ajuda">
                        <b>💡 Dica</b><br>
                        Clique em um ponto no mapa para ver os detalhes no card.
                    </div>
                </div>
            `;

            setTimeout(() => {
                const btnBuscar = document.getElementById('btnBuscarDnit');
                const btnLimpar = document.getElementById('btnLimparDnit');
                if (btnBuscar) btnBuscar.addEventListener('click', buscarDadosSelecionados);
                if (btnLimpar) btnLimpar.addEventListener('click', () => limparMapa(true));
            }, 300);

            log('Aba DNIT registrada no Sidebar.');
        } catch (erro) {
            logErro('Não foi possível criar a aba do Sidebar:', erro);
        }
    }

    function setStatus(msg, color) {
        const el = document.getElementById('dnitStatus');
        if (!el) return;
        el.textContent = msg;
        el.style.color = color || '#555';
    }

    /* ============================================================
       CAMADA
       ============================================================ */
    function criarCamada() {
        if (!sdk || camadaCriada) return;
        try {
            sdk.Map.addLayer({
                layerName: LAYER_NAME,
                zIndexing: true,
                styleContext: {
                    getGraphic: ({ feature }) => criarIcone(feature?.properties),
                    getLabel:   ({ feature }) => criarRotulo(feature?.properties),
                    getTitle:   ({ feature }) => criarTooltip(feature?.properties)
                },
                styleRules: [{
                    style: {
                        externalGraphic: '${getGraphic}',
                        graphicWidth: 28,
                        graphicHeight: 28,
                        graphicXOffset: -14,
                        graphicYOffset: -14,
                        fillOpacity: 1,
                        label: '${getLabel}',
                        labelAlign: 'cm',
                        labelXOffset: 0,
                        labelYOffset: -24,
                        fontColor: '#000000',
                        fontFamily: 'Arial, sans-serif',
                        fontWeight: 'bold',
                        fontSize: '10px',
                        labelOutlineColor: '#ffffff',
                        labelOutlineWidth: 3,
                        labelOutlineOpacity: 0.95,
                        title: '${getTitle}',
                        pointerEvents: 'visiblePainted',
                        cursor: 'pointer'
                    }
                }]
            });
            camadaCriada = true;
            log('Camada criada:', LAYER_NAME);
        } catch (erro) {
            logErro('Erro criando camada:', erro);
        }
    }

    function criarLayerSwitcher() {
        if (!sdk || checkboxCriado) return;
        try {
            sdk.LayerSwitcher.addLayerCheckbox({
                name: LAYER_CHECKBOX_NAME,
                isChecked: true
            });
            checkboxCriado = true;
            log('Checkbox do Layer Switcher criado.');
        } catch (erro) {
            logErro('Erro criando checkbox:', erro);
        }
    }

    /* ============================================================
       ICONE / ROTULO / TOOLTIP
       ============================================================ */
    function criarIcone(p) {
        const cor = p?.corHex || CORES.REDUTOR;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="${cor}" stroke="#ffffff" stroke-width="2.5"/><text x="16" y="21" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#ffffff">📡</text></svg>`;
        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    }

    function criarRotulo(p) {
        if (!p) return '';
        return `BR-${p.br} km ${p.km}`;
    }

    function criarTooltip(p) {
        if (!p) return 'DNIT';
        return [p.tipoNome || 'Equipamento', `BR-${p.br} km ${p.km}`, `${p.municipio || '-'} / ${p.uf}`].filter(Boolean).join('\n');
    }

    /* ============================================================
       EVENTOS DO SDK
       ============================================================ */
    function configurarEventosSDK() {
        if (!sdk) return;
        try {
            sdk.Events.trackLayerEvents({ layerName: LAYER_NAME });
        } catch (erro) {
            logErro('Erro ativando eventos da camada:', erro);
        }

        sdk.Events.on({
            eventName: 'wme-layer-feature-clicked',
            eventHandler: evento => {
                if (evento.layerName !== LAYER_NAME) return;
                const id = String(evento.featureId);
                const ponto = pontos.find(p => String(p.id) === id);
                if (!ponto) return;
                abrirCard(ponto);
            }
        });

        sdk.Events.on({
            eventName: 'wme-layer-checkbox-toggled',
            eventHandler: evento => {
                if (evento.name !== LAYER_CHECKBOX_NAME) return;
                try {
                    sdk.Map.setLayerVisibility({ layerName: LAYER_NAME, visibility: evento.checked });
                } catch (erro) {
                    logErro('Erro alterando visibilidade:', erro);
                }
            }
        });

        sdk.Events.on({
            eventName: 'wme-map-move',
            eventHandler: () => { if (cardEl) posicionarCard(); }
        });
        sdk.Events.on({
            eventName: 'wme-map-zoom-changed',
            eventHandler: () => { if (cardEl) posicionarCard(); }
        });
    }

    /* ============================================================
       CARD FLUTUANTE
       ============================================================ */
    function criarCard() {
        if (cardEl) return;
        cardEl = document.createElement('div');
        cardEl.id = 'dnit-card';
        cardEl.innerHTML = `
            <div class="dnit-card-wrapper">
                <div class="dnit-card-content">
                    <div class="dnit-card-title"></div>
                    <div class="dnit-card-rows"></div>
                </div>
            </div>
            <div class="dnit-card-tip"></div>
            <a class="dnit-card-close" href="#" aria-label="Fechar">×</a>
        `;
        document.body.appendChild(cardEl);
        cardEl.querySelector('.dnit-card-close').addEventListener('click', e => {
            e.preventDefault();
            fecharCard();
        });
    }

    function abrirCard(ponto) {
        criarCard();
        cardPontoId = String(ponto.id);

        const titulo = cardEl.querySelector('.dnit-card-title');
        titulo.textContent = (ponto.tipoNome || 'Equipamento').toUpperCase();
        titulo.style.color = ponto.corHex;

        const rows = cardEl.querySelector('.dnit-card-rows');
        const codigo = String(ponto.codigo || '').trim();
        const codigoValido = codigo && codigo.toLowerCase() !== 'null' && codigo.toLowerCase() !== 'undefined' && codigo !== '-';
        const urlEquipamento = codigoValido
            ? `${DNIT_EQUIPAMENTO_URL}?${new URLSearchParams({ codigo }).toString()}`
            : '';
        const guidET = String(ponto.guidET || '').trim();
        const guidETValido = guidET && guidET.toLowerCase() !== 'null' && guidET.toLowerCase() !== 'undefined' && guidET !== '-';
        const urlEstudoTecnico = guidETValido
            ? `${DNIT_ESTUDO_TECNICO_URL}?${new URLSearchParams({ nome: guidET }).toString()}`
            : '';

        rows.innerHTML = [
            row('Local', `BR-${ponto.br} Km ${ponto.km}`),
            row('Município', `${ponto.municipio || '-'} / ${ponto.uf}`),
            row('Código', ponto.codigo),
            row('Reg. INMETRO', ponto.inmetro),
            row('Nº de Série', ponto.serie),
            row('Situação', ponto.situacao),
            urlEstudoTecnico ? linkRow('Estudo Técnico', urlEstudoTecnico, 'Baixar documento', 'estudo') : '',
            urlEquipamento ? actionRow('Ficha DNIT', urlEquipamento, 'Consultar equipamento') : ''
        ].join('');

        cardEl.style.display = 'block';
        posicionarCard();
    }

    function escapeHTML(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function row(label, value) {
        if (value === null || value === undefined) return '';
        const v = String(value).trim();
        if (!v || v === 'null' || v === 'undefined' || v === '-') return '';
        return `<div class="dnit-card-row"><div class="dnit-card-label">${escapeHTML(label)}:</div><div class="dnit-card-value">${escapeHTML(v)}</div></div>`;
    }

    function actionRow(label, url, text) {
        return `<div class="dnit-card-action-row"><a class="dnit-card-action" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer"><span class="dnit-card-action-icon">↗</span><span><strong>${escapeHTML(text)}</strong><small>Portal oficial do DNIT</small></span></a></div>`;
    }

    function linkRow(label, url, text, type) {
        let safeUrl;
        try {
            safeUrl = new URL(String(url), window.location.href);
            if (safeUrl.protocol !== 'https:' && safeUrl.protocol !== 'http:') return '';
        } catch (_) {
            return '';
        }
        return `<div class="dnit-card-row"><div class="dnit-card-label">${escapeHTML(label)}:</div><div class="dnit-card-value"><a class="dnit-card-document ${type === 'estudo' ? 'dnit-card-study' : ''}" href="${escapeHTML(safeUrl.href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(text)}</a></div></div>`;
    }

    function posicionarCard() {
        if (!cardEl || !cardPontoId) return;
        const ponto = pontos.find(p => String(p.id) === cardPontoId);
        if (!ponto || !sdk) return;
        try {
            const pixel = sdk.Map.getPixelFromLonLat({
                lonLat: { lon: Number(ponto.longitude), lat: Number(ponto.latitude) }
            });
            const viewport = sdk.Map.getMapViewportElement();
            if (!viewport) return;
            const rect = viewport.getBoundingClientRect();
            const w = cardEl.offsetWidth  || 312;
            const h = cardEl.offsetHeight || 200;
            let left = rect.left + pixel.x - (w / 2);
            let top  = rect.top  + pixel.y - h - 20;
            if (left < 10) left = 10;
            if (left + w > window.innerWidth - 10) left = window.innerWidth - w - 10;
            if (top < 10) top = rect.top + pixel.y + 25;
            cardEl.style.left = left + 'px';
            cardEl.style.top  = top  + 'px';
        } catch (erro) {
            logErro('Erro posicionando card:', erro);
        }
    }

    function fecharCard() {
        cardPontoId = null;
        if (cardEl) cardEl.style.display = 'none';
    }

    /* ============================================================
       REQUEST (GM_xmlhttpRequest contorna CSP)
       ============================================================ */
    function requestAPI(url, headersExtras) {
        headersExtras = headersExtras || {};
        const now = Date.now();
        if (cache[url] && (now - cache[url].ts) < CACHE_TTL_MS) {
            return Promise.resolve(cache[url].data);
        }
        return new Promise((resolve, reject) => {
            const headers = {
                'Accept': 'application/json, text/plain, */*',
                'Referer': 'https://servicos.dnit.gov.br/multas/informacoes/equipamentos-fiscalizacao'
            };
            Object.keys(headersExtras).forEach(k => { headers[k] = headersExtras[k]; });

            GM_xmlhttpRequest({
                method: 'GET',
                url: url,
                headers: headers,
                onload: function (r) {
                    if (r.status >= 200 && r.status < 300) {
                        try {
                            const data = JSON.parse(r.responseText);
                            cache[url] = { ts: Date.now(), data: data };
                            resolve(data);
                        } catch (e) {
                            reject('JSON inválido: ' + url);
                        }
                    } else {
                        reject('HTTP ' + r.status + ': ' + url);
                    }
                },
                onerror:   function () { reject('Erro de rede: ' + url); },
                ontimeout: function () { reject('Timeout: ' + url); }
            });
        });
    }

    /* ============================================================
       BUSCA
       ============================================================ */
    async function buscarDadosSelecionados() {
        if (busy) return;
        const chkR = document.getElementById('chkRadares').checked;
        const chkC = document.getElementById('chkCobertura').checked;
        const chkK = document.getElementById('chkContinua').checked;

        if (!chkR && !chkC && !chkK) {
            setStatus('⚠️ Selecione pelo menos um filtro.', 'orange');
            return;
        }

        busy = true;
        setStatus('Buscando dados no DNIT...', '#007BFF');
        limparMapa(false);

        const reqs = [];
        if (chkR) reqs.push(requestAPI(API.RADARES,   { 'x-api-version': '0.0', 'x-requested-with': 'XMLHttpRequest' }));
        if (chkC) reqs.push(requestAPI(API.COBERTURA));
        if (chkK) reqs.push(requestAPI(API.CONTINUA));

        try {
            const resultados = await Promise.all(reqs);
            let total = 0;
            resultados.forEach(r => { total += processarResultado(r); });
            desenharPontos();
            setStatus(`✅ ${total} equipamentos plotados. Clique em um ponto no mapa.`, 'green');
        } catch (err) {
            logErro(err);
            setStatus('❌ Falha ao buscar (veja console).', 'red');
        } finally {
            busy = false;
        }
    }

    function limparMapa(showStatus) {
        if (sdk) {
            try { sdk.Map.removeAllFeaturesFromLayer({ layerName: LAYER_NAME }); } catch (e) {}
        }
        pontos = [];
        fecharCard();
        if (showStatus !== false) setStatus('Mapa limpo.', '#555');
    }

    /* ============================================================
       PROCESSAMENTO
       ============================================================ */
    function processarResultado(dados, tipoNomeFallback) {
        if (!dados) return 0;
        const lista = Array.isArray(dados) ? dados : (dados.features ? dados.features : []);
        if (!lista.length) return 0;
        let total = 0;
        lista.forEach(item => {
            let lon, lat;
            if (item.geometry && item.geometry.coordinates) {
                lon = parseFloat(item.geometry.coordinates[0]);
                lat = parseFloat(item.geometry.coordinates[1]);
            } else {
                lon = parseFloat(item.longitude || item.vlLongitude);
                lat = parseFloat(item.latitude  || item.vlLatitude);
            }
            if (isNaN(lon) || isNaN(lat)) return;

            const props = item.properties || item;
            const kmStr = props.km != null ? props.km : (props.quilometro != null ? props.quilometro : '');
            const kmFmt = typeof kmStr === 'string' ? kmStr.replace('.', ',') : Number(kmStr).toFixed(1).replace('.', ',');

            pontos.push({
                id:        'dnit-' + (props.id || props.idEquipamento || (pontos.length + 1)),
                numero:    pontos.length + 1,
                tipoNome:  props.tipoNome || tipoNomeFallback || '',
                corHex:    corPorTipo(props, tipoNomeFallback),
                br:        props.rodovia || props.br || '-',
                km:        kmFmt,
                uf:        props.uf || props.sgUf || '-',
                municipio: props.municipio || props.nomeMunicipio || '',
                codigo:    props.codigo || props.codigoEquipamento || '',
                inmetro:   props.inmetro || props.numeroRegistroInmetro || '',
                serie:     props.serie || props.numeroSerieEquipamento || '',
                situacao:  props.situacao || props.situacaoEquipamento || '',
                guidET:    props.guidET || '',
                latitude:  lat,
                longitude: lon
            });
            total++;
        });
        return total;
    }

    function corPorTipo(props, tipoNomeFallback) {
        const tipo = Number(props.tipo);
        if (tipo === 1) return CORES.REDUTOR;
        if (tipo === 2) return CORES.CONTROLADOR;
        const n = (tipoNomeFallback || props.tipoNome || '').toLowerCase();
        if (n.indexOf('cobertura') >= 0) return CORES.COBERTURA;
        if (n.indexOf('continua') >= 0 || n.indexOf('contínua') >= 0) return CORES.CONTINUA;
        return CORES.REDUTOR;
    }

    /* ============================================================
       DESENHAR PONTOS
       ============================================================ */
    function desenharPontos() {
        if (!sdk || !camadaCriada || !pontos.length) return;
        try { sdk.Map.removeAllFeaturesFromLayer({ layerName: LAYER_NAME }); } catch (e) {}
        const features = pontos.map(p => ({
            id: p.id,
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
            properties: {
                numero: p.numero,
                tipoNome: p.tipoNome,
                corHex: p.corHex,
                br: p.br,
                km: p.km,
                uf: p.uf,
                municipio: p.municipio
            }
        }));
        try {
            sdk.Map.addFeaturesToLayer({ layerName: LAYER_NAME, features: features });
            sdk.Map.redrawLayer({ layerName: LAYER_NAME });
            log('Pontos desenhados:', features.length);
        } catch (erro) {
            logErro('Erro desenhando pontos:', erro);
        }
    }

    /* ============================================================
       CSS
       ============================================================ */
    function criarCSS() {
        const style = document.createElement('style');
        style.textContent = `
            .dnit-container { padding: 10px; font-family: Arial, Helvetica, sans-serif; color: #263238; }
            .dnit-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; margin-bottom: 9px; border-radius: 8px; background: linear-gradient(135deg, #263238, #37474f); color: #fff; }
            .dnit-title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; }
            .dnit-version { padding: 3px 6px; border-radius: 10px; background: rgba(255,255,255,.13); font-size: 9px; color: #cfd8dc; }
            .dnit-filtros { background: #f8f9fa; padding: 10px; border-radius: 6px; border: 1px solid #ddd; margin-bottom: 10px; }
            .dnit-check { display: flex; align-items: center; gap: 6px; padding: 4px 0; font-size: 11px; cursor: pointer; }
            .dnit-check .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; }
            .dnit-btn { width: 100%; padding: 9px; border: 0; border-radius: 6px; cursor: pointer; font-size: 10px; font-weight: 700; margin-bottom: 6px; transition: filter .15s; }
            .dnit-btn.buscar { background: #007BFF; color: #fff; }
            .dnit-btn.limpar { background: #f8f9fa; color: #333; border: 1px solid #ccc; }
            .dnit-btn:hover { filter: brightness(.95); }
            .dnit-status { margin-top: 8px; padding: 7px 8px; border: 1px solid #e0e0e0; border-radius: 6px; background: #fafafa; color: #616161; font-size: 10px; text-align: center; }
            .dnit-ajuda { margin-top: 8px; padding: 7px; border: 1px solid #ffe0a3; border-radius: 6px; background: #fff8e1; color: #6d4c41; font-size: 9px; line-height: 1.45; }

            #dnit-card { position: fixed; z-index: 999999; display: none; max-width: calc(100vw - 20px); pointer-events: auto; font-family: "Helvetica Neue", Arial, Helvetica, sans-serif; font-size: 12px; color: #263445; }
            #dnit-card .dnit-card-wrapper { position: relative; padding: 0; border: 1px solid rgba(31, 55, 80, .10); border-radius: 13px; background: #fff; box-shadow: 0 8px 26px rgba(15, 35, 55, .24); overflow: hidden; }
            #dnit-card .dnit-card-content { box-sizing: border-box; width: 310px; max-width: min(82vw, 310px); margin: 0; padding: 17px 18px 15px; line-height: 1.45; }
            #dnit-card .dnit-card-title { padding: 0 17px 11px; margin: 0 0 12px; border-bottom: 1px solid #e8edf2; color: #1769aa; text-align: center; font-size: 13px; line-height: 1.35; font-weight: 750; letter-spacing: .12px; text-decoration: none; }
            #dnit-card .dnit-card-row { display: grid; grid-template-columns: 94px minmax(0, 1fr); align-items: baseline; column-gap: 9px; margin: 0 0 7px; }
            #dnit-card .dnit-card-label { box-sizing: border-box; text-align: right; color: #7a8795; font-size: 11px; font-weight: 400; }
            #dnit-card .dnit-card-value { min-width: 0; text-align: left; color: #263445; font-size: 11.5px; font-weight: 650; overflow-wrap: anywhere; }
            #dnit-card .dnit-card-document { color: #0875d1; font-weight: 650; text-decoration: none; border-bottom: 1px solid rgba(8,117,209,.35); }
            #dnit-card .dnit-card-document:hover { color: #0056a6; border-bottom-color: currentColor; }
            #dnit-card .dnit-card-action-row { margin: 13px 0 0; padding-top: 11px; border-top: 1px solid #e8edf2; }
            #dnit-card .dnit-card-action { display: flex; align-items: center; justify-content: center; gap: 10px; box-sizing: border-box; width: 100%; padding: 10px 12px; border: 1px solid #c9def2; border-radius: 9px; background: linear-gradient(135deg, #f5faff, #eaf4ff); color: #075ca8; text-decoration: none; box-shadow: 0 1px 2px rgba(16, 75, 130, .06); transition: background .15s, box-shadow .15s, border-color .15s; }
            #dnit-card .dnit-card-action:hover { border-color: #9fc6eb; background: #e5f1ff; box-shadow: 0 3px 9px rgba(16, 75, 130, .12); }
            #dnit-card .dnit-card-action-icon { display: grid; place-items: center; flex: 0 0 29px; height: 29px; border-radius: 8px; background: #0875d1; color: #fff; font-size: 17px; font-weight: bold; }
            #dnit-card .dnit-card-action strong { display: block; font-size: 11px; line-height: 1.35; text-align: left; }
            #dnit-card .dnit-card-action small { display: block; margin-top: 2px; color: #6b7f91; font-size: 9px; font-weight: 400; text-align: left; }
            #dnit-card .dnit-card-tip { position: absolute; left: 50%; margin-left: -8px; bottom: -8px; width: 16px; height: 16px; transform: rotate(45deg); background: #fff; box-shadow: 3px 3px 8px rgba(15, 35, 55, .10); }
            #dnit-card .dnit-card-close { position: absolute; z-index: 2; top: 5px; right: 7px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; color: #9aa5b1; text-decoration: none; font: 20px/1 Arial, sans-serif; cursor: pointer; }
            #dnit-card .dnit-card-close:hover { background: #f1f4f7; color: #4b5968; }
        `;
        document.head.appendChild(style);
    }

    /* ============================================================
       START
       ============================================================ */
    iniciarSDK();
})();
