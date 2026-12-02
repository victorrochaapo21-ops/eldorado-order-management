const API = '/api/historico';

let historico = [];

const fusoHorario = 'America/Belem';

function campo(id) {
    return document.getElementById(id);
}

// ========================================
// VERIFICAR PERMISSÃO
// ========================================

async function verificarAcessoHistorico() {

    try {

        const resposta = await fetch(
            '/api/auth/sessao',
            { cache: 'no-store' }
        );

        if (!resposta.ok) {

            window.location.replace('/login.html');

            return false;

        }

        const dados = await resposta.json();

        if (dados.usuario?.perfil !== 'Administrador') {

            alert(
                'Acesso restrito ao administrador.'
            );

            window.location.replace('/');

            return false;

        }

        return true;

    } catch (erro) {

        console.error(erro);

        window.location.replace('/login.html');

        return false;

    }

}

// ========================================
// NORMALIZAR TEXTOS
// ========================================

function normalizar(texto) {

    return String(texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

}

// ========================================
// CONVERTER DATA DO SQLITE
// ========================================

function converterData(data) {

    if (!data) {
        return null;
    }

    const texto = String(data).trim();

    // CURRENT_TIMESTAMP do SQLite utiliza UTC

    const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
        .test(texto)
        ? texto.replace(' ', 'T') + 'Z'
        : texto;

    const resultado = new Date(iso);

    return Number.isNaN(resultado.getTime())
        ? null
        : resultado;

}

// ========================================
// FORMATAR DATA E HORÁRIO
// ========================================

function formatarDataHora(data) {

    const resultado = converterData(data);

    if (!resultado) {
        return '-';
    }

    return resultado.toLocaleString('pt-BR', {

        timeZone: fusoHorario,

        day: '2-digit',
        month: '2-digit',
        year: 'numeric',

        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'

    });

}

// ========================================
// OBTER DATA LOCAL PARA FILTROS
// ========================================

function obterDataLocal(data) {

    const resultado = converterData(data);

    if (!resultado) {
        return '';
    }

    const partes = new Intl.DateTimeFormat(
        'pt-BR',
        {
            timeZone: fusoHorario,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }
    ).formatToParts(resultado);

    const obter = tipo =>
        partes.find(p => p.type === tipo)?.value;

    return `${obter('year')}-${obter('month')}-${obter('day')}`;

}

// ========================================
// EXIBIR MENSAGEM
// ========================================

function exibirMensagem(texto, erro = false) {

    const mensagem = campo('mensagemHistorico');

    mensagem.textContent = texto;

    mensagem.style.color = erro
        ? '#b91c1c'
        : '#166534';

}

// ========================================
// CARREGAR HISTÓRICO
// ========================================

async function carregarHistorico() {

    const botao = campo('atualizarHistorico');

    botao.disabled = true;

    botao.textContent = 'Carregando...';

    try {

        const resposta = await fetch(API, {
            cache: 'no-store'
        });

        if (resposta.status === 401) {

            window.location.replace('/login.html');

            return;

        }

        if (resposta.status === 403) {

            window.location.replace('/');

            return;

        }

        const dados = await resposta.json();

        if (!resposta.ok) {

            throw new Error(
                dados.erro ||
                'Erro ao carregar histórico'
            );

        }

        if (!Array.isArray(dados)) {

            throw new Error(
                'Formato de histórico inválido'
            );

        }

        historico = dados;

        atualizarIndicadores();

        preencherFiltros();

        exibirMensagem('');

        filtrarHistorico();

    } catch (erro) {

        exibirMensagem(erro.message, true);

    } finally {

        botao.disabled = false;

        botao.textContent = 'Atualizar histórico';

    }

}

// ========================================
// ATUALIZAR INDICADORES
// ========================================

function atualizarIndicadores() {

    const hoje = obterDataLocal(
        new Date().toISOString()
    );

    const operacoesHoje = historico.filter(
        registro =>
            obterDataLocal(registro.data_hora) === hoje
    );

    const funcionarios = new Set(

        historico
            .map(registro => registro.usuario_id)
            .filter(id => id != null)

    );

    const financeiro = historico.filter(

        registro =>
            registro.modulo === 'Financeiro'

    );

    campo('totalOperacoes').textContent =
        historico.length;

    campo('operacoesHoje').textContent =
        operacoesHoje.length;

    campo('totalFuncionarios').textContent =
        funcionarios.size;

    campo('operacoesFinanceiras').textContent =
        financeiro.length;

}

// ========================================
// PREENCHER FILTROS
// ========================================

function preencherSelect(id, valores, textoPadrao) {

    const select = campo(id);

    const valorAnterior = select.value;

    select.replaceChildren();

    const opcaoPadrao = document.createElement('option');

    opcaoPadrao.value = '';

    opcaoPadrao.textContent = textoPadrao;

    select.appendChild(opcaoPadrao);

    valores.forEach(valor => {

        const opcao = document.createElement('option');

        opcao.value = valor;

        opcao.textContent = valor;

        select.appendChild(opcao);

    });

    if (valores.includes(valorAnterior)) {

        select.value = valorAnterior;

    }

}

function preencherFiltros() {

    const funcionarios = [

        ...new Set(

            historico
                .map(registro => registro.funcionario)
                .filter(Boolean)

        )

    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const operacoes = [

        ...new Set(

            historico
                .map(registro => registro.operacao)
                .filter(Boolean)

        )

    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    preencherSelect(
        'filtroFuncionario',
        funcionarios,
        'Todos'
    );

    preencherSelect(
        'filtroOperacao',
        operacoes,
        'Todas'
    );

}

// ========================================
// FILTRAR HISTÓRICO
// ========================================

function filtrarHistorico() {

    const pesquisa = normalizar(
        campo('pesquisaHistorico').value.trim()
    );

    const funcionario =
        campo('filtroFuncionario').value;

    const modulo =
        campo('filtroModulo').value;

    const operacao =
        campo('filtroOperacao').value;

    const dataInicial =
        campo('dataInicial').value;

    const dataFinal =
        campo('dataFinal').value;

    if (
        dataInicial &&
        dataFinal &&
        dataInicial > dataFinal
    ) {

        exibirMensagem(
            'A data inicial não pode ser posterior à final.',
            true
        );

        exibirHistorico([]);

        return;

    }

    exibirMensagem('');

    const resultado = historico.filter(registro => {

        const texto = normalizar([

            registro.id,
            registro.funcionario,
            registro.modulo,
            registro.operacao,
            registro.registro_id,
            registro.descricao

        ].join(' '));

        const dataRegistro =
            obterDataLocal(registro.data_hora);

        const correspondePesquisa =
            texto.includes(pesquisa);

        const correspondeFuncionario =
            !funcionario ||
            registro.funcionario === funcionario;

        const correspondeModulo =
            !modulo ||
            registro.modulo === modulo;

        const correspondeOperacao =
            !operacao ||
            registro.operacao === operacao;

        const correspondeDataInicial =
            !dataInicial ||
            (dataRegistro && dataRegistro >= dataInicial);

        const correspondeDataFinal =
            !dataFinal ||
            (dataRegistro && dataRegistro <= dataFinal);

        return (

            correspondePesquisa &&
            correspondeFuncionario &&
            correspondeModulo &&
            correspondeOperacao &&
            correspondeDataInicial &&
            correspondeDataFinal

        );

    });

    exibirHistorico(resultado);

}

// ========================================
// CRIAR CÉLULA
// ========================================

function criarCelula(linha, texto, classe = '') {

    const celula = linha.insertCell();

    celula.textContent = texto ?? '-';

    if (classe) {

        celula.className = classe;

    }

    return celula;

}

// ========================================
// EXIBIR HISTÓRICO
// ========================================

function exibirHistorico(lista) {

    const tabela = campo('tabelaHistorico');

    tabela.replaceChildren();

    campo('totalResultados').textContent =
        `${lista.length} registro(s) encontrado(s)`;

    if (lista.length === 0) {

        const linha = tabela.insertRow();

        const celula = linha.insertCell();

        celula.colSpan = 7;

        celula.textContent =
            'Nenhuma operação encontrada.';

        return;

    }

    lista.forEach(registro => {

        const linha = tabela.insertRow();

        criarCelula(

            linha,

            '#' + String(registro.id).padStart(4, '0')

        );

        criarCelula(

            linha,

            formatarDataHora(registro.data_hora),

            'historico-data'

        );

        criarCelula(

            linha,

            registro.funcionario,

            'historico-funcionario'

        );

        const celulaModulo = linha.insertCell();

        const etiqueta = document.createElement('span');

        etiqueta.className = 'historico-modulo';

        etiqueta.textContent = registro.modulo;

        const classes = {

            Encomendas: 'modulo-encomendas',
            Financeiro: 'modulo-financeiro',
            Clientes: 'modulo-clientes',
            Produtos: 'modulo-produtos'

        };

        if (classes[registro.modulo]) {

            etiqueta.classList.add(
                classes[registro.modulo]
            );

        }

        celulaModulo.appendChild(etiqueta);

        criarCelula(

            linha,

            registro.operacao

        );

        criarCelula(

            linha,

            registro.registro_id != null

                ? '#' + String(registro.registro_id)
                    .padStart(3, '0')

                : '-'

        );

        criarCelula(

            linha,

            registro.descricao || '-',

            'historico-descricao'

        );

    });

}

// ========================================
// LIMPAR FILTROS
// ========================================

function limparFiltros() {

    const campos = [

        'pesquisaHistorico',
        'filtroFuncionario',
        'filtroModulo',
        'filtroOperacao',
        'dataInicial',
        'dataFinal'

    ];

    campos.forEach(id => {

        campo(id).value = '';

    });

    filtrarHistorico();

}

// ========================================
// EVENTOS
// ========================================

campo('pesquisaHistorico').addEventListener(
    'input',
    filtrarHistorico
);

[

    'filtroFuncionario',
    'filtroModulo',
    'filtroOperacao',
    'dataInicial',
    'dataFinal'

].forEach(id => {

    campo(id).addEventListener(
        'change',
        filtrarHistorico
    );

});

campo('limparFiltros').addEventListener(

    'click',

    limparFiltros

);

campo('atualizarHistorico').addEventListener(

    'click',

    carregarHistorico

);

// ========================================
// INICIALIZAR PÁGINA
// ========================================

async function iniciarHistorico() {

    const permitido = await verificarAcessoHistorico();

    if (!permitido) {
        return;
    }

    campo('conteudoHistorico').hidden = false;

    await carregarHistorico();

}

iniciarHistorico();
