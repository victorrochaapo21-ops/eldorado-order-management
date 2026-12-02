
const API = '/api/encomendas';

let encomendas = [];

let encomendaSelecionada = null;

let pedidoAtual = null;

let atualizandoStatus = false;

let consultaDetalhes = 0;

let consultaLista = 0;

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

function campo(id) {

    return document.getElementById(id);

}

const classesStatus = {

    'Pendente': 'pendente',

    'Confirmado': 'confirmado',

    'Em produção': 'producao',

    'Pronto': 'pronto',

    'Entregue': 'entregue',

    'Cancelado': 'cancelado'

};

function formatarMoeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',

        currency: 'BRL'

    });

}

function formatarData(data) {

    if (!data) {

        return 'Não informado';

    }

    return data.split('-').reverse().join('/');

}

function normalizar(texto) {

    return String(texto ?? '')

        .normalize('NFD')

        .replace(/[\u0300-\u036f]/g, '')

        .toLowerCase();

}

function numeroPedido(id) {

    return '#' + String(id).padStart(3, '0');

}

function obterItens(pedido) {

    if (Array.isArray(pedido.itens)) {

        return pedido.itens;

    }

    // Compatibilidade com respostas antigas da API

    return [{

        produto_id: pedido.produto_id,

        produto: pedido.produto,

        quantidade: pedido.quantidade,

        peso: pedido.peso,

        sabor: pedido.sabor,

        recheio: pedido.recheio,

        decoracao: pedido.decoracao,

        mensagem_bolo: pedido.mensagem_bolo,

        observacoes: pedido.observacoes,

        valor_total: pedido.valor_total

    }];

}

// ========================================
// COMUNICAÇÃO COM O SERVIDOR
// ========================================

async function requisicao(url, opcoes = {}) {

    const resposta = await fetch(url, {

        credentials: 'same-origin',

        cache: 'no-store',

        ...opcoes

    });

    if (resposta.status === 401) {

        window.location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(

            dados.erro ||

            'Erro na comunicação com o servidor.'

        );

    }

    return dados;

}

// ========================================
// CONSULTAR ENCOMENDAS
// ========================================

async function carregarEncomendas() {

    const consulta = ++consultaLista;

    try {

        const dados = await requisicao(API);

        if (consulta !== consultaLista) {

            return false;

        }

        if (!Array.isArray(dados)) {

            throw new Error('Resposta de encomendas inválida.');

        }

        encomendas = dados;

        atualizarIndicadores();

        filtrarEncomendas();

        campo('mensagemLista').textContent = '';

        return true;

    } catch (erro) {

        if (consulta === consultaLista) {

            campo('mensagemLista').textContent =
                erro.message;

            campo('mensagemLista').style.color =
                '#b91c1c';

        }

        return false;

    }

}

// ========================================
// ATUALIZAR INDICADORES
// ========================================

function atualizarIndicadores() {

    const indicadores = {

        pendentes: 'Pendente',

        confirmados: 'Confirmado',

        emProducao: 'Em produção',

        prontos: 'Pronto'

    };

    Object.entries(indicadores).forEach(([id, status]) => {

        campo(id).textContent = encomendas.filter(

            pedido => pedido.status === status

        ).length;

    });

}

// ========================================
// CRIAR CÉLULA
// ========================================

function criarCelula(linha, texto) {

    const celula = linha.insertCell();

    celula.textContent = texto ?? '';

    return celula;

}

// ========================================
// EXIBIR PRODUTOS NA TABELA
// ========================================

function criarCelulaProdutos(linha, pedido) {

    const celula = linha.insertCell();

    const itens = obterItens(pedido);

    const lista = document.createElement('div');

    lista.className = 'produtos-tabela';

    itens.forEach(item => {

        const produto = document.createElement('span');

        produto.className = 'produto-tabela';

        produto.textContent =

            `${item.quantidade} × ${item.produto}`;

        lista.appendChild(produto);

    });

    if (!itens.length) {

        lista.textContent = 'Nenhum item encontrado';

    }

    const contador = document.createElement('small');

    contador.className = 'contador-produtos-tabela';

    contador.textContent =

        `${itens.length} item(ns)`;

    celula.append(lista, contador);

}

// ========================================
// EXIBIR ENCOMENDAS
// ========================================

function exibirEncomendas(lista) {

    const tabela = campo('tabelaEncomendas');

    tabela.replaceChildren();

    campo('totalEncomendas').textContent =

        `${lista.length} encomenda(s) encontrada(s)`;

    if (!lista.length) {

        const linha = tabela.insertRow();

        const celula = linha.insertCell();

        celula.colSpan = 7;

        celula.textContent =

            'Nenhuma encomenda encontrada.';

        return;

    }

    lista.forEach(pedido => {

        const linha = tabela.insertRow();

        criarCelula(

            linha,

            numeroPedido(pedido.id)

        );

        criarCelula(linha, pedido.cliente);

        criarCelulaProdutos(linha, pedido);

        criarCelula(

            linha,

            formatarData(pedido.data_retirada) +

            ' - ' + pedido.hora_retirada

        );

        criarCelula(

            linha,

            formatarMoeda(pedido.valor_total)

        );

        const celulaStatus = linha.insertCell();

        const status = document.createElement('span');

        status.className = 'status ' +

            (classesStatus[pedido.status] || '');

        status.textContent = pedido.status;

        celulaStatus.appendChild(status);

        const acoes = linha.insertCell();

        const botao = document.createElement('button');

        botao.type = 'button';

        botao.className = 'btn-editar';

        botao.textContent = 'Detalhes';

        botao.addEventListener('click', () => {

            abrirDetalhes(pedido.id);

        });

        acoes.appendChild(botao);

    });

}

// ========================================
// PESQUISAR E FILTRAR
// ========================================

function filtrarEncomendas() {

    const termo = normalizar(

        campo('pesquisa').value.trim()

    );

    const status = campo('filtroStatus').value;

    const resultado = encomendas.filter(pedido => {

        const itens = obterItens(pedido);

        const produtos = itens.map(

            item => item.produto

        ).join(' ');

        const correspondePesquisa =

            normalizar(pedido.cliente).includes(termo) ||

            normalizar(pedido.telefone).includes(termo) ||

            normalizar(produtos).includes(termo) ||

            normalizar(numeroPedido(pedido.id)).includes(termo) ||

            String(pedido.id).includes(termo);

        const correspondeStatus =

            !status || pedido.status === status;

        return correspondePesquisa && correspondeStatus;

    });

    exibirEncomendas(resultado);

}

// ========================================
// CRIAR INFORMAÇÕES DE DETALHES
// ========================================

function criarDetalhe(

    container,

    titulo,

    valor,

    completo = false

) {

    const item = document.createElement('div');

    item.className = 'detalhe-item';

    if (completo) {

        item.classList.add('detalhe-completo');

    }

    const label = document.createElement('p');

    label.textContent = titulo;

    const texto = document.createElement('strong');

    texto.textContent =

        valor === null ||

        valor === undefined ||

        valor === ''

            ? 'Não informado'

            : valor;

    item.append(label, texto);

    container.appendChild(item);

}

// ========================================
// EXIBIR ITENS DA ENCOMENDA
// ========================================

function exibirItens(pedido) {

    const container = campo('itensEncomenda');

    container.replaceChildren();

    const itens = obterItens(pedido);

    campo('quantidadeItens').textContent =

        `${itens.length} item(ns)`;

    if (!itens.length) {

        container.textContent =

            'Atenção: nenhum item encontrado nesta encomenda.';

        return;

    }

    itens.forEach((item, indice) => {

        const card = document.createElement('article');

        card.className = 'card-item-encomenda';

        const cabecalho = document.createElement('div');

        cabecalho.className = 'cabecalho-item-detalhes';

        const titulo = document.createElement('h4');

        titulo.textContent =

            `${indice + 1}. ${item.produto}`;

        const valor = document.createElement('strong');

        valor.className = 'valor-item-detalhes';

        valor.textContent = formatarMoeda(

            item.valor_total

        );

        cabecalho.append(titulo, valor);

        const detalhes = document.createElement('div');

        detalhes.className = 'detalhes-grid';

        criarDetalhe(

            detalhes,

            'Quantidade',

            item.quantidade

        );

        criarDetalhe(

            detalhes,

            'Peso',

            item.peso ? `${item.peso} kg` : null

        );

        if (item.sabor) {

            criarDetalhe(

                detalhes,

                'Sabor',

                item.sabor

            );

        }

        if (item.recheio) {

            criarDetalhe(

                detalhes,

                'Recheio',

                item.recheio

            );

        }

        if (item.decoracao) {

            criarDetalhe(

                detalhes,

                'Decoração',

                item.decoracao,

                true

            );

        }

        if (item.mensagem_bolo) {

            criarDetalhe(

                detalhes,

                'Mensagem no bolo',

                item.mensagem_bolo,

                true

            );

        }

        if (item.observacoes) {

            criarDetalhe(

                detalhes,

                'Observações',

                item.observacoes,

                true

            );

        }

        card.append(cabecalho, detalhes);

        container.appendChild(card);

    });

}

// ========================================
// CONSULTAR INFORMAÇÕES FINANCEIRAS
// ========================================

async function carregarFinanceiro(pedido, consulta) {

    const totalCentavos = Math.round(

        Number(pedido.valor_total) * 100

    );

    campo('detalheValorTotal').textContent =

        formatarMoeda(totalCentavos / 100);

    campo('detalheEntrada').textContent =

        formatarMoeda(

            Math.ceil(totalCentavos / 2) / 100

        );

    campo('detalhePago').textContent = '—';

    campo('detalheSaldo').textContent = '—';

    campo('situacaoFinanceira').textContent =

        'Consultando pagamentos...';

    campo('situacaoFinanceira').style.color = '#777';

    try {

        const dados = await requisicao(

            `/api/pagamentos/${pedido.id}`

        );

        if (

            consulta !== consultaDetalhes ||

            encomendaSelecionada !== pedido.id

        ) {

            return;

        }

        campo('detalhePago').textContent =

            formatarMoeda(dados.total_pago);

        campo('detalheSaldo').textContent =

            formatarMoeda(dados.saldo_restante);

        campo('situacaoFinanceira').textContent =

            dados.situacao_financeira ||

            'Situação financeira consultada';

        campo('situacaoFinanceira').style.color =

            Number(dados.saldo_restante) === 0

                ? '#166534'

                : '#b7791f';

    } catch (erro) {

        if (consulta !== consultaDetalhes) {

            return;

        }

        campo('situacaoFinanceira').textContent =

            'Não foi possível consultar os pagamentos.';

        campo('situacaoFinanceira').style.color =

            '#b91c1c';

    }

}

// ========================================
// ABRIR DETALHES
// ========================================

async function abrirDetalhes(id) {

    if (atualizandoStatus) {

        return;

    }

    const consulta = ++consultaDetalhes;

    try {

        const pedido = await requisicao(

            `${API}/${id}`

        );

        if (consulta !== consultaDetalhes) {

            return;

        }

        renderizarDetalhes(pedido, consulta);

    } catch (erro) {

        if (consulta === consultaDetalhes) {

            alert(erro.message);

        }

    }

}

// ========================================
// RENDERIZAR DETALHES
// ========================================

function renderizarDetalhes(pedido, consulta) {

    pedidoAtual = pedido;

    encomendaSelecionada = pedido.id;

    const container = campo('dadosEncomenda');

    container.replaceChildren();

    campo('tituloDetalhes').textContent =

        `Encomenda ${numeroPedido(pedido.id)}`;

    criarDetalhe(

        container,

        'Cliente',

        pedido.cliente

    );

    criarDetalhe(

        container,

        'Telefone',

        pedido.telefone

    );

    criarDetalhe(

        container,

        'Data de retirada',

        formatarData(pedido.data_retirada)

    );

    criarDetalhe(

        container,

        'Horário',

        pedido.hora_retirada

    );

    criarDetalhe(

        container,

        'Status',

        pedido.status

    );

    criarDetalhe(

        container,

        'Quantidade de itens',

        obterItens(pedido).length

    );

    exibirItens(pedido);

    configurarBotoes(pedido);

    campo('mensagemStatus').textContent = '';

    if (!campo('modalDetalhes').open) {

        campo('modalDetalhes').showModal();

    }

    carregarFinanceiro(pedido, consulta);

}

// ========================================
// FECHAR DETALHES
// ========================================

function fecharDetalhes() {

    if (atualizandoStatus) {

        return;

    }

    consultaDetalhes++;

    encomendaSelecionada = null;

    pedidoAtual = null;

    campo('modalDetalhes').close();

}

// ========================================
// CONFIGURAR BOTÕES
// ========================================

function configurarBotoes(pedido) {

    campo('statusAtual').textContent =

        'Status atual: ' + pedido.status;

    const semItens = obterItens(pedido).length === 0;

    campo('iniciarProducao').disabled =

        atualizandoStatus ||

        semItens ||

        pedido.status !== 'Confirmado';

    campo('marcarPronto').disabled =

        atualizandoStatus ||

        semItens ||

        pedido.status !== 'Em produção';

    campo('confirmarEntrega').disabled =

        atualizandoStatus ||

        semItens ||

        pedido.status !== 'Pronto';

    campo('editarPedido').disabled =

        atualizandoStatus ||

        ![

            'Pendente',

            'Confirmado',

            'Em produção'

        ].includes(pedido.status);

    campo('cancelarPedido').disabled =

        atualizandoStatus ||

        ![

            'Pendente',

            'Confirmado'

        ].includes(pedido.status);

    // As páginas de impressão ainda precisam ser atualizadas.

    campo('gerarComprovante').disabled =
    atualizandoStatus ||
    semItens;

campo('gerarFichaProducao').disabled =
    atualizandoStatus ||
    semItens ||
    pedido.status === 'Cancelado';

    // O formulário antigo não pode editar pedidos múltiplos.

    // Edição de múltiplos produtos liberada

// Edição e comprovante liberados

// Edição, comprovante e ficha de produção liberados

campo('editarPedido').title = '';

campo('gerarComprovante').title = '';

campo('gerarFichaProducao').title =
    pedido.status === 'Cancelado'
        ? 'Encomenda cancelada.'
        : '';

// Ficha de produção aguardando atualização

if (obterItens(pedido).length > 1) {

    campo('gerarFichaProducao').title =
        'Aguardando atualização da ficha de produção.';

} else {

    campo('gerarFichaProducao').title = '';

}

    campo('fecharModal').disabled = atualizandoStatus;

    campo('voltarModal').disabled = atualizandoStatus;

}

// ========================================
// ALTERAR STATUS OU CANCELAR
// ========================================

async function executarAcao(rota, opcoes) {

    if (!encomendaSelecionada || atualizandoStatus) {

        return;

    }

    const id = encomendaSelecionada;

    const mensagem = campo('mensagemStatus');

    atualizandoStatus = true;

    configurarBotoes(pedidoAtual);

    mensagem.textContent = 'Processando...';

    mensagem.style.color = '#777';

    let operacaoConcluida = false;

    try {

        const resultado = await requisicao(

            `${API}/${id}/${rota}`,

            opcoes

        );

        operacaoConcluida = true;

        const listaAtualizada = await carregarEncomendas();

        const pedido = await requisicao(`${API}/${id}`);

        const consulta = ++consultaDetalhes;

        renderizarDetalhes(pedido, consulta);

        mensagem.style.color = '#166534';

        mensagem.textContent =

            resultado.mensagem ||

            'Operação realizada com sucesso!';

        if (!listaAtualizada) {

            mensagem.textContent +=

                ' Atualize a página para recarregar a lista.';

        }

    } catch (erro) {

        mensagem.style.color = '#b91c1c';

        mensagem.textContent = operacaoConcluida

            ? 'Operação concluída, mas não foi possível atualizar os dados. Recarregue a página.'

            : erro.message;

        if (operacaoConcluida) {

            pedidoAtual = null;

        }

    } finally {

        atualizandoStatus = false;

        if (pedidoAtual) {

            configurarBotoes(pedidoAtual);

        } else {

            campo('fecharModal').disabled = false;

            campo('voltarModal').disabled = false;

        }

    }

}

// ========================================
// ALTERAR STATUS
// ========================================

async function alterarStatus(novoStatus) {

    if (

        !encomendaSelecionada ||

        !pedidoAtual ||

        atualizandoStatus

    ) {

        return;

    }

    const confirmar = window.confirm(

        `Deseja alterar o status para "${novoStatus}"?`

    );

    if (!confirmar) {

        return;

    }

    await executarAcao('status', {

        method: 'PATCH',

        headers: {

            'Content-Type': 'application/json'

        },

        body: JSON.stringify({

            status: novoStatus

        })

    });

}

// ========================================
// CANCELAR ENCOMENDA
// ========================================

async function cancelarEncomenda() {

    if (

        !encomendaSelecionada ||

        !pedidoAtual ||

        atualizandoStatus

    ) {

        return;

    }

    const confirmar = window.confirm(

        'Deseja realmente cancelar esta encomenda?'

    );

    if (!confirmar) {

        return;

    }

    await executarAcao('cancelar', {

        method: 'PATCH'

    });

}

// ========================================
// EVENTOS DE PESQUISA E FILTROS
// ========================================

campo('pesquisa').addEventListener(

    'input',

    filtrarEncomendas

);

campo('filtroStatus').addEventListener(

    'change',

    filtrarEncomendas

);

// ========================================
// EVENTOS DO MODAL
// ========================================

campo('fecharModal').addEventListener(

    'click',

    fecharDetalhes

);

campo('voltarModal').addEventListener(

    'click',

    fecharDetalhes

);

campo('modalDetalhes').addEventListener(

    'cancel',

    evento => {

        evento.preventDefault();

        fecharDetalhes();

    }

);

// ========================================
// EVENTOS DE PRODUÇÃO
// ========================================

campo('iniciarProducao').addEventListener(

    'click',

    () => alterarStatus('Em produção')

);

campo('marcarPronto').addEventListener(

    'click',

    () => alterarStatus('Pronto')

);

campo('confirmarEntrega').addEventListener(

    'click',

    () => alterarStatus('Entregue')

);

// ========================================
// GERAR COMPROVANTE
// ========================================

campo('gerarComprovante').addEventListener(

    'click',

    () => {

        if (!encomendaSelecionada || atualizandoStatus) {

            return;

        }

        window.open(

            `/comprovante.html?id=${encomendaSelecionada}`,

            '_blank',

            'noopener,noreferrer'

        );

    }

);

// ========================================
// FICHA DE PRODUÇÃO
// ========================================

campo('gerarFichaProducao').addEventListener(

    'click',

    () => {

        if (!encomendaSelecionada || atualizandoStatus) {

            return;

        }

        window.open(

            `/producao.html?id=${encomendaSelecionada}`,

            '_blank',

            'noopener,noreferrer'

        );

    }

);

// ========================================
// EDITAR ENCOMENDA
// ========================================

campo('editarPedido').addEventListener(

    'click',

    () => {

        if (!encomendaSelecionada || atualizandoStatus) {

            return;

        }

        window.location.href =

            `/editar-encomenda.html?id=${encomendaSelecionada}`;

    }

);

// ========================================
// EVENTO DE CANCELAMENTO
// ========================================

campo('cancelarPedido').addEventListener(

    'click',

    cancelarEncomenda

);

// ========================================
// INICIALIZAR PÁGINA
// ========================================

carregarEncomendas();
