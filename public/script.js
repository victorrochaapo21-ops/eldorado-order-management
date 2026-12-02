
const API = '/api';

let carregandoDashboard = false;

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

function campo(id) {

    return document.getElementById(id);

}

function formatarMoeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',
        currency: 'BRL'

    });

}

function formatarData(data) {

    if (!data) return 'Não informada';

    return String(data)
        .split('-')
        .reverse()
        .join('/');

}

function obterItens(encomenda) {

    return Array.isArray(encomenda.itens)
        ? encomenda.itens
        : [];

}

// ========================================
// CLASSES DOS STATUS
// ========================================

const classesStatus = {

    'Pendente': 'pendente',

    'Confirmado': 'confirmado',

    'Em produção': 'producao',

    'Pronto': 'pronto',

    'Entregue': 'entregue',

    'Cancelado': 'cancelado'

};

// ========================================
// CONSULTAR API
// ========================================

async function consultarAPI(rota) {

    const resposta = await fetch(
        `${API}${rota}`,
        {
            credentials: 'same-origin',
            cache: 'no-store'
        }
    );

    if (resposta.status === 401) {

        location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json()
        .catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(
            dados.erro || 'Falha ao consultar a API.'
        );

    }

    return dados;

}

// ========================================
// VERIFICAR STATUS
// ========================================

async function verificarStatus() {

    const elemento = campo('statusSistema');

    if (!elemento) return;

    try {

        const dados = await consultarAPI('/status');

        if (dados.banco_de_dados === 'Conectado') {

            elemento.textContent = '● Sistema online';

            elemento.style.color = '#86efac';

        } else {

            throw new Error('Banco desconectado.');

        }

    } catch (erro) {

        elemento.textContent =
            '● Sistema indisponível';

        elemento.style.color = '#f87171';

    }

}

// ========================================
// ATUALIZAR INDICADORES
// ========================================

function atualizarIndicadores(encomendas) {

    campo('totalPedidos').textContent =
        encomendas.length;

    campo('emProducao').textContent =
        encomendas.filter(
            e => e.status === 'Em produção'
        ).length;

    campo('prontos').textContent =
        encomendas.filter(
            e => e.status === 'Pronto'
        ).length;

    campo('confirmados').textContent =
        encomendas.filter(
            e => e.status === 'Confirmado'
        ).length;

}

// ========================================
// CRIAR CÉLULA
// ========================================

function criarCelula(linha, valor) {

    const celula = document.createElement('td');

    celula.textContent = valor;

    linha.appendChild(celula);

    return celula;

}

// ========================================
// EXIBIR PRODUTOS
// ========================================

function criarCelulaProdutos(linha, encomenda) {

    const celula = document.createElement('td');

    celula.className = 'produtos-dashboard';

    const itens = obterItens(encomenda);

    if (!itens.length) {

        celula.textContent =
            'Nenhum produto encontrado';

        celula.classList.add('produtos-inconsistentes');

        linha.appendChild(celula);

        return;

    }

    itens.forEach(item => {

        const produto = document.createElement('div');

        produto.className = 'produto-dashboard';

        produto.textContent =
            `${item.quantidade} × ${item.produto}`;

        celula.appendChild(produto);

    });

    const contador = document.createElement('small');

    contador.className = 'contador-dashboard';

    contador.textContent =
        `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`;

    celula.appendChild(contador);

    linha.appendChild(celula);

}

// ========================================
// EXIBIR ENCOMENDAS
// ========================================

function exibirEncomendas(encomendas) {

    const tabela = campo('tabelaEncomendas');

    tabela.replaceChildren();

    if (!encomendas.length) {

        const linha = tabela.insertRow();

        const celula = linha.insertCell();

        celula.colSpan = 6;

        celula.textContent =
            'Nenhuma encomenda cadastrada.';

        return;

    }

    encomendas.forEach(encomenda => {

        const linha = document.createElement('tr');

        criarCelula(
            linha,
            '#' + String(encomenda.id).padStart(3, '0')
        );

        criarCelula(
            linha,
            encomenda.cliente
        );

        criarCelulaProdutos(
            linha,
            encomenda
        );

        criarCelula(
            linha,
            formatarData(encomenda.data_retirada) +
            ' - ' +
            (encomenda.hora_retirada || '--:--')
        );

        criarCelula(
            linha,
            formatarMoeda(encomenda.valor_total)
        );

        const celulaStatus =
            document.createElement('td');

        const status =
            document.createElement('span');

        status.className =
            'status ' +
            (classesStatus[encomenda.status] || '');

        status.textContent = encomenda.status;

        celulaStatus.appendChild(status);

        linha.appendChild(celulaStatus);

        tabela.appendChild(linha);

    });

}

// ========================================
// CARREGAR DASHBOARD
// ========================================

async function carregarDashboard() {

    if (carregandoDashboard) return;

    carregandoDashboard = true;

    campo('atualizar').disabled = true;

    const mensagem = campo('mensagem');

    mensagem.textContent =
        'Carregando encomendas...';

    try {

        const encomendas = await consultarAPI(
            '/encomendas'
        );

        if (!Array.isArray(encomendas)) {

            throw new Error(
                'Resposta inválida da API.'
            );

        }

        atualizarIndicadores(encomendas);

        exibirEncomendas(encomendas);

        mensagem.textContent = '';

    } catch (erro) {

        campo('totalPedidos').textContent = '—';
        campo('emProducao').textContent = '—';
        campo('prontos').textContent = '—';
        campo('confirmados').textContent = '—';

        campo('tabelaEncomendas').replaceChildren();

        mensagem.textContent =
            'Não foi possível carregar as encomendas.';

        console.error(erro);

    } finally {

        await verificarStatus();

        carregandoDashboard = false;

        campo('atualizar').disabled = false;

    }

}

// ========================================
// EVENTOS
// ========================================

campo('atualizar').addEventListener(
    'click',
    carregarDashboard
);

// ========================================
// INICIALIZAR
// ========================================

carregarDashboard();
