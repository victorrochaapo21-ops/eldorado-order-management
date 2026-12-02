
let encomendas = [];

let carregando = false;
let agendaCarregada = false;

const FUSO_HORARIO = 'America/Belem';

let dataSelecionada = obterDataHoje();

let [anoAtual, mesInicial] =
    dataSelecionada.split('-').map(Number);

let mesAtual = mesInicial - 1;

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

function campo(id) {
    return document.getElementById(id);
}

function obterDataHoje() {

    const partes = new Intl.DateTimeFormat('en-CA', {

        timeZone: FUSO_HORARIO,

        year: 'numeric',
        month: '2-digit',
        day: '2-digit'

    }).formatToParts(new Date());

    const valores = Object.fromEntries(
        partes.map(parte => [parte.type, parte.value])
    );

    return `${valores.year}-${valores.month}-${valores.day}`;

}

function formatarData(data) {

    const ano = data.getFullYear();

    const mes = String(
        data.getMonth() + 1
    ).padStart(2, '0');

    const dia = String(
        data.getDate()
    ).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;

}

function dataBrasileira(data) {

    return data.split('-').reverse().join('/');

}

function moeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',
        currency: 'BRL'

    });

}

function normalizar(texto) {

    return String(texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

}

function obterItens(pedido) {

    return Array.isArray(pedido.itens)
        ? pedido.itens
        : [];

}

function criarTexto(tag, texto, classe = '') {

    const elemento = document.createElement(tag);

    elemento.textContent = texto;

    if (classe) {
        elemento.className = classe;
    }

    return elemento;

}

// ========================================
// VERIFICAR ATRASOS
// ========================================

function estaAtrasado(pedido) {

    if (
        pedido.status === 'Entregue' ||
        pedido.status === 'Cancelado'
    ) {

        return false;

    }

    if (!pedido.data_retirada) return false;

    const hora = pedido.hora_retirada || '23:59';

    // Horário de Brasília/Belém: UTC-03:00.

    const retirada = new Date(
        `${pedido.data_retirada}T${hora}-03:00`
    );

    return retirada.getTime() < Date.now();

}

// ========================================
// CARREGAR AGENDA
// ========================================

async function carregarAgenda() {

    if (carregando) return;

    carregando = true;

    agendaCarregada = false;

    campo('atualizarAgenda').disabled = true;

    campo('imprimirAgenda').disabled = true;

    try {

        campo('mensagemAgenda').textContent =
            'Carregando agenda...';

        const resposta = await fetch('/api/encomendas', {

            credentials: 'same-origin',

            cache: 'no-store'

        });

        if (resposta.status === 401) {

            location.replace('/login.html');

            return;

        }

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok || !Array.isArray(dados)) {

            throw new Error(
                dados.erro || 'Erro ao consultar encomendas.'
            );

        }

        encomendas = dados.filter(
            pedido => pedido.status !== 'Cancelado'
        );

        agendaCarregada = true;

        renderizarCalendario();

        exibirPedidosDia();

        campo('mensagemAgenda').textContent = '';

    } catch (erro) {

        encomendas = [];

        renderizarCalendario();

        exibirPedidosDia();

        campo('mensagemAgenda').textContent = erro.message;

    } finally {

        carregando = false;

        campo('atualizarAgenda').disabled = false;

    }

}

// ========================================
// MONTAR CALENDÁRIO
// ========================================

function renderizarCalendario() {

    const calendario = campo('calendario');

    calendario.replaceChildren();

    const primeiroDia = new Date(
        anoAtual,
        mesAtual,
        1
    );

    const ultimoDia = new Date(
        anoAtual,
        mesAtual + 1,
        0
    );

    campo('tituloMes').textContent =
        primeiroDia.toLocaleDateString('pt-BR', {

            month: 'long',
            year: 'numeric'

        });

    for (let i = 0; i < primeiroDia.getDay(); i++) {

        calendario.appendChild(
            document.createElement('div')
        );

    }

    for (let dia = 1; dia <= ultimoDia.getDate(); dia++) {

        const data = formatarData(
            new Date(anoAtual, mesAtual, dia)
        );

        const pedidosDia = encomendas.filter(
            pedido => pedido.data_retirada === data
        );

        const botao = document.createElement('button');

        botao.type = 'button';

        botao.className = 'dia-calendario';

        botao.appendChild(
            criarTexto('span', dia, 'numero-dia')
        );

        if (pedidosDia.length > 0) {

            botao.classList.add('tem-pedidos');

            botao.appendChild(

                criarTexto(
                    'span',
                    `${pedidosDia.length} pedido(s)`,
                    'quantidade-dia'
                )

            );

        }

        if (pedidosDia.some(estaAtrasado)) {
            botao.classList.add('tem-atraso');
        }

        if (data === obterDataHoje()) {
            botao.classList.add('hoje');
        }

        if (data === dataSelecionada) {
            botao.classList.add('selecionado');
        }

        botao.setAttribute(
            'aria-pressed',
            String(data === dataSelecionada)
        );

        botao.addEventListener('click', () => {

            dataSelecionada = data;

            renderizarCalendario();

            exibirPedidosDia();

        });

        calendario.appendChild(botao);

    }

}

// ========================================
// PRODUTOS INDIVIDUAIS
// ========================================

function criarProdutoAgenda(item, indice) {

    const produto = document.createElement('div');

    produto.className = 'produto-agenda';

    produto.appendChild(

        criarTexto(
            'h4',
            `${String(indice + 1).padStart(2, '0')} — ${item.produto}`
        )

    );

    produto.appendChild(

        criarTexto(
            'p',
            `Quantidade: ${item.quantidade}`
        )

    );

    const detalhes = [

        ['Peso', item.peso ? `${item.peso} kg` : null],

        ['Sabor', item.sabor],

        ['Recheio', item.recheio],

        ['Decoração', item.decoracao],

        ['Mensagem no bolo', item.mensagem_bolo],

        ['Observações', item.observacoes]

    ];

    detalhes.forEach(([titulo, valor]) => {

        if (
            valor !== null &&
            valor !== undefined &&
            valor !== ''
        ) {

            produto.appendChild(
                criarTexto('p', `${titulo}: ${valor}`)
            );

        }

    });

    produto.appendChild(

        criarTexto(
            'p',
            `Subtotal: ${moeda(item.valor_total)}`,
            'subtotal-agenda'
        )

    );

    return produto;

}

// ========================================
// MONTAR CARD DA ENCOMENDA
// ========================================

function criarPedidoAgenda(pedido) {

    const item = document.createElement('article');

    item.className = 'pedido-agenda';

    const horario = criarTexto(

        'div',

        pedido.hora_retirada || '--:--',

        'horario-agenda'

    );

    const dados = document.createElement('div');

    dados.className = 'dados-agenda';

    const numero = String(pedido.id).padStart(3, '0');

    dados.appendChild(

        criarTexto(
            'h3',
            `#${numero} — ${pedido.cliente}`
        )

    );

    dados.appendChild(

        criarTexto(
            'p',
            `Telefone: ${pedido.telefone || 'Não informado'}`
        )

    );

    const itens = obterItens(pedido);

    dados.appendChild(

        criarTexto(
            'p',
            `${itens.length} item(ns) na encomenda`,
            'contador-itens-agenda'
        )

    );

    const listaProdutos = document.createElement('div');

    listaProdutos.className = 'produtos-agenda';

    if (!itens.length) {

        listaProdutos.appendChild(

            criarTexto(
                'p',
                'Atenção: nenhum produto encontrado.',
                'valor-atrasado'
            )

        );

    } else {

        itens.forEach((produto, indice) => {

            listaProdutos.appendChild(
                criarProdutoAgenda(produto, indice)
            );

        });

    }

    dados.appendChild(listaProdutos);

    dados.appendChild(

        criarTexto(
            'p',
            `Valor total: ${moeda(pedido.valor_total)}`,
            'total-pedido-agenda'
        )

    );

    const status = criarTexto(
        'span',
        pedido.status,
        'status-agenda'
    );

    const classes = {

        'Pendente': 'pendente',

        'Confirmado': 'confirmado',

        'Em produção': 'producao',

        'Pronto': 'pronto',

        'Entregue': 'entregue'

    };

    if (classes[pedido.status]) {

        status.classList.add(classes[pedido.status]);

    }

    if (estaAtrasado(pedido)) {

        status.textContent =
            pedido.status + ' — Atrasado';

        status.classList.add('atrasado');

    }

    // Atalhos para os documentos

    const acoes = document.createElement('div');

    acoes.className = 'acoes-pedido-agenda';

    if (itens.length) {

        const comprovante = document.createElement('a');

        comprovante.href =
            `/comprovante.html?id=${pedido.id}`;

        comprovante.target = '_blank';

        comprovante.rel = 'noopener noreferrer';

        comprovante.className = 'btn-editar';

        comprovante.textContent = 'Comprovante';

        const producao = document.createElement('a');

        producao.href =
            `/producao.html?id=${pedido.id}`;

        producao.target = '_blank';

        producao.rel = 'noopener noreferrer';

        producao.className = 'btn-editar';

        producao.textContent = 'Ficha de produção';

        acoes.append(comprovante, producao);

    }

    dados.appendChild(acoes);

    item.append(horario, dados, status);

    return item;

}

// ========================================
// EXIBIR PEDIDOS DO DIA
// ========================================

function exibirPedidosDia() {

    const lista = campo('listaAgenda');

    lista.replaceChildren();

    campo('tituloDia').textContent =
        'Encomendas — ' + dataBrasileira(dataSelecionada);

    const pedidosDia = encomendas.filter(
        pedido => pedido.data_retirada === dataSelecionada
    );

    atualizarIndicadores(pedidosDia);

    const termo = normalizar(
        campo('pesquisaAgenda').value.trim()
    );

    const status = campo('filtroStatusAgenda').value;

    const pedidos = pedidosDia.filter(pedido => {

        const numero =
            '#' + String(pedido.id).padStart(3, '0');

        const produtos = obterItens(pedido)
            .map(item => item.produto)
            .join(' ');

        const pesquisa = normalizar(
            `${numero} ${pedido.id} ${pedido.cliente} ${produtos}`
        );

        return pesquisa.includes(termo) && (
            !status || pedido.status === status
        );

    }).sort((a, b) =>

        String(a.hora_retirada || '')
            .localeCompare(String(b.hora_retirada || ''))

    );

    const totalItens = pedidos.reduce(

        (total, pedido) =>
            total + obterItens(pedido).length,

        0

    );

    campo('resumoAgenda').textContent =
        `${pedidos.length} encomenda(s) exibida(s) de ` +
        `${pedidosDia.length} — ${totalItens} item(ns)`;

    campo('imprimirAgenda').disabled =
        !agendaCarregada ||
        !pedidos.length ||
        pedidos.some(pedido => !obterItens(pedido).length);

    if (!pedidos.length) {

        lista.appendChild(

            criarTexto(
                'p',
                'Nenhuma encomenda encontrada para esta seleção.',
                'agenda-vazia'
            )

        );

        return;

    }

    pedidos.forEach(pedido => {

        lista.appendChild(
            criarPedidoAgenda(pedido)
        );

    });

}

// ========================================
// INDICADORES
// ========================================

function atualizarIndicadores(pedidos) {

    campo('totalDia').textContent =
        agendaCarregada ? pedidos.length : '—';

    campo('totalProducao').textContent =
        agendaCarregada
            ? pedidos.filter(
                p => p.status === 'Em produção'
            ).length
            : '—';

    campo('totalProntos').textContent =
        agendaCarregada
            ? pedidos.filter(
                p => p.status === 'Pronto'
            ).length
            : '—';

    campo('totalAtrasados').textContent =
        agendaCarregada
            ? encomendas.filter(estaAtrasado).length
            : '—';

}

// ========================================
// ALTERAR MÊS
// ========================================

function alterarMes(direcao) {

    const novaData = new Date(
        anoAtual,
        mesAtual + direcao,
        1
    );

    mesAtual = novaData.getMonth();

    anoAtual = novaData.getFullYear();

    dataSelecionada = formatarData(novaData);

    renderizarCalendario();

    exibirPedidosDia();

}

// ========================================
// EVENTOS
// ========================================

campo('mesAnterior').addEventListener('click', () => {

    alterarMes(-1);

});

campo('proximoMes').addEventListener('click', () => {

    alterarMes(1);

});

campo('botaoHoje').addEventListener('click', () => {

    dataSelecionada = obterDataHoje();

    const [ano, mes] =
        dataSelecionada.split('-').map(Number);

    anoAtual = ano;

    mesAtual = mes - 1;

    renderizarCalendario();

    exibirPedidosDia();

});

campo('pesquisaAgenda').addEventListener(
    'input',
    exibirPedidosDia
);

campo('filtroStatusAgenda').addEventListener(
    'change',
    exibirPedidosDia
);

campo('atualizarAgenda').addEventListener(
    'click',
    carregarAgenda
);

campo('imprimirAgenda').addEventListener('click', () => {

    if (
        agendaCarregada &&
        !campo('imprimirAgenda').disabled
    ) {

        window.print();

    }

});

// ========================================
// INICIALIZAR
// ========================================

carregarAgenda();
