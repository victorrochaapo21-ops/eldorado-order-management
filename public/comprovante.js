
let encomenda = null;
let financeiro = null;
let itens = [];

const parametros = new URLSearchParams(
    window.location.search
);

const id = Number(parametros.get('id'));

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

function campo(id) {

    return document.getElementById(id);

}

function moeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',

        currency: 'BRL'

    });

}

function formatarData(data) {

    if (!data) return 'Não informada';

    return data.split('-').reverse().join('/');

}

function numeroPedido() {

    return '#' + String(id).padStart(3, '0');

}

function converterCentavos(valor) {

    if (

        valor === null ||

        valor === undefined ||

        valor === ''

    ) {

        throw new Error('Valor financeiro não informado.');

    }

    const numero = Number(valor);

    const centavos = Math.round(numero * 100);

    if (

        !Number.isFinite(numero) ||

        !Number.isSafeInteger(centavos) ||

        centavos < 0

    ) {

        throw new Error('Valor financeiro inválido.');

    }

    return centavos;

}

function mostrarMensagem(texto, erro = false) {

    campo('mensagem').textContent = texto;

    campo('mensagem').style.color = erro

        ? '#b91c1c'

        : '#795637';

}

// ========================================
// CONSULTAR API
// ========================================

async function consultar(url) {

    const resposta = await fetch(url, {

        credentials: 'same-origin',

        cache: 'no-store'

    });

    if (resposta.status === 401) {

        window.location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(

            dados.erro || 'Erro ao consultar dados.'

        );

    }

    return dados;

}

// ========================================
// VALIDAR ITENS E VALORES
// ========================================

function validarComprovante() {

    if (

        !Array.isArray(encomenda.itens) ||

        encomenda.itens.length === 0

    ) {

        throw new Error(

            'Nenhum produto encontrado nesta encomenda.'

        );

    }

    itens = encomenda.itens;

    let totalItens = 0;

    itens.forEach((item, indice) => {

        if (

            typeof item.produto !== 'string' ||

            !item.produto.trim() ||

            !Number.isSafeInteger(Number(item.quantidade)) ||

            Number(item.quantidade) <= 0

        ) {

            throw new Error(

                `Produto ${indice + 1} possui dados inválidos.`

            );

        }

        totalItens += converterCentavos(item.valor_total);

    });

    if (!Number.isSafeInteger(totalItens)) {

        throw new Error('Valor total dos produtos inválido.');

    }

    const totalEncomenda = converterCentavos(

        encomenda.valor_total

    );

    const totalFinanceiro = converterCentavos(

        financeiro.valor_total

    );

    const totalPago = converterCentavos(

        financeiro.total_pago

    );

    const saldo = converterCentavos(

        financeiro.saldo_restante

    );

    const entrada = converterCentavos(

        financeiro.entrada_minima

    );

    if (

        totalItens !== totalEncomenda ||

        totalEncomenda !== totalFinanceiro ||

        totalPago + saldo !== totalFinanceiro ||

        entrada !== Math.ceil(totalFinanceiro / 2)

    ) {

        throw new Error(

            'Os valores da encomenda estão divergentes. ' +

            'Atualize a página antes de emitir o comprovante.'

        );

    }

    if (

        financeiro.status_encomenda &&

        financeiro.status_encomenda !== encomenda.status

    ) {

        throw new Error(

            'O status da encomenda foi alterado. ' +

            'Atualize a página.'

        );

    }

}

// ========================================
// CRIAR LINHA DE INFORMAÇÃO
// ========================================

function adicionarLinha(container, titulo, valor) {

    if (

        valor === null ||

        valor === undefined ||

        valor === ''

    ) {

        return;

    }

    const destino = typeof container === 'string'

        ? campo(container)

        : container;

    const linha = document.createElement('div');

    linha.className = 'linha-dado';

    const label = document.createElement('span');

    label.textContent = titulo + ':';

    const texto = document.createElement('strong');

    texto.textContent = valor;

    linha.append(label, texto);

    destino.appendChild(linha);

}

// ========================================
// EXIBIR PRODUTOS
// ========================================

function exibirProdutos() {

    const container = campo('dadosProduto');

    container.replaceChildren();

    campo('quantidadeItens').textContent =

        `${itens.length} item(ns)`;

    let totalCentavos = 0;

    itens.forEach((item, indice) => {

        const produto = document.createElement('article');

        produto.className = 'produto-comprovante';

        const cabecalho = document.createElement('div');

        cabecalho.className = 'produto-cabecalho';

        const titulo = document.createElement('h4');

        titulo.textContent =

            `${String(indice + 1).padStart(2, '0')} — ${item.produto}`;

        const valor = document.createElement('strong');

        valor.className = 'produto-valor';

        valor.textContent = moeda(item.valor_total);

        cabecalho.append(titulo, valor);

        produto.appendChild(cabecalho);

        adicionarLinha(

            produto,

            'Quantidade',

            item.quantidade

        );

        if (item.peso) {

            adicionarLinha(

                produto,

                'Peso',

                `${item.peso} kg`

            );

        }

        adicionarLinha(produto, 'Sabor', item.sabor);

        adicionarLinha(produto, 'Recheio', item.recheio);

        adicionarLinha(produto, 'Decoração', item.decoracao);

        adicionarLinha(

            produto,

            'Mensagem no bolo',

            item.mensagem_bolo

        );

        adicionarLinha(

            produto,

            'Observações',

            item.observacoes

        );

        totalCentavos += converterCentavos(

            item.valor_total

        );

        container.appendChild(produto);

    });

    campo('totalProdutos').textContent =

        moeda(totalCentavos / 100);

}

// ========================================
// PREENCHER COMPROVANTE
// ========================================

function exibirComprovante() {

    campo('numeroPedido').textContent =

        numeroPedido();

    campo('statusPedido').textContent =

        'Status: ' + encomenda.status;

    document.title =

        `Comprovante ${numeroPedido()} | Eldorado`;

    const cancelada = encomenda.status === 'Cancelado';

    campo('avisoCancelamento').hidden = !cancelada;

    campo('dadosCliente').replaceChildren();

    campo('dadosFinanceiros').replaceChildren();

    // Dados do cliente

    adicionarLinha(

        'dadosCliente',

        'Cliente',

        encomenda.cliente

    );

    adicionarLinha(

        'dadosCliente',

        'Telefone',

        encomenda.telefone

    );

    // Produtos

    exibirProdutos();

    // Retirada

    campo('dataRetirada').textContent =

        formatarData(encomenda.data_retirada);

    campo('horaRetirada').textContent =

        encomenda.hora_retirada;

    // Financeiro

    adicionarLinha(

        'dadosFinanceiros',

        'Valor total',

        moeda(financeiro.valor_total)

    );

    adicionarLinha(

        'dadosFinanceiros',

        'Entrada mínima (50%)',

        moeda(financeiro.entrada_minima)

    );

    adicionarLinha(

        'dadosFinanceiros',

        'Valor recebido',

        moeda(financeiro.total_pago)

    );

    adicionarLinha(

        'dadosFinanceiros',

        cancelada ? 'Saldo registrado' : 'Saldo restante',

        moeda(financeiro.saldo_restante)

    );

    const situacao = campo('situacaoFinanceira');

    if (cancelada) {

        situacao.textContent = 'PEDIDO CANCELADO';

        situacao.className = 'cancelado';

    } else {

        situacao.textContent = String(

            financeiro.situacao_financeira || ''

        ).toUpperCase();

        situacao.className =

            Number(financeiro.saldo_restante) === 0

                ? 'quitado'

                : 'pendente';

    }

    campo('dataEmissao').textContent =

        'Emitido em: ' +

        new Date().toLocaleString('pt-BR', {

            timeZone: 'America/Belem'

        });

}

// ========================================
// CARREGAR COMPROVANTE
// ========================================

async function carregarComprovante() {

    campo('imprimir').disabled = true;

    campo('whatsapp').disabled = true;

    campo('comprovante').hidden = true;

    if (!Number.isSafeInteger(id) || id <= 0) {

        mostrarMensagem('Encomenda inválida.', true);

        return;

    }

    try {

        mostrarMensagem('Carregando comprovante...');

        [encomenda, financeiro] = await Promise.all([

            consultar(`/api/encomendas/${id}`),

            consultar(`/api/pagamentos/${id}`)

        ]);

        validarComprovante();

        exibirComprovante();

        campo('comprovante').hidden = false;

        mostrarMensagem('');

        campo('imprimir').disabled = false;

        campo('whatsapp').disabled =

            encomenda.status === 'Cancelado';

    } catch (erro) {

        encomenda = null;

        financeiro = null;

        itens = [];

        mostrarMensagem(erro.message, true);

    }

}

// ========================================
// GERAR MENSAGEM PARA WHATSAPP
// ========================================

function gerarMensagemWhatsApp() {

    const linhas = [

        '*PANIFICADORA ELDORADO*',

        '*COMPROVANTE DE ENCOMENDA*',

        '',

        `Pedido: ${numeroPedido()}`,

        `Cliente: ${encomenda.cliente}`,

        `Status: ${encomenda.status}`,

        '',

        '*PRODUTOS DA ENCOMENDA*'

    ];

    itens.forEach((item, indice) => {

        linhas.push(

            '',

            `*${indice + 1}. ${item.produto}*`,

            `Quantidade: ${item.quantidade}`

        );

        if (item.peso) {

            linhas.push(`Peso: ${item.peso} kg`);

        }

        if (item.sabor) {

            linhas.push(`Sabor: ${item.sabor}`);

        }

        if (item.recheio) {

            linhas.push(`Recheio: ${item.recheio}`);

        }

        if (item.decoracao) {

            linhas.push(`Decoração: ${item.decoracao}`);

        }

        if (item.mensagem_bolo) {

            linhas.push(

                `Mensagem no bolo: ${item.mensagem_bolo}`

            );

        }

        if (item.observacoes) {

            linhas.push(

                `Observações: ${item.observacoes}`

            );

        }

        linhas.push(

            `Subtotal: ${moeda(item.valor_total)}`

        );

    });

    linhas.push(

        '',

        '*DATA E HORÁRIO DA RETIRADA*',

        `Data: ${formatarData(encomenda.data_retirada)}`,

        `Horário: ${encomenda.hora_retirada}`,

        '',

        '*INFORMAÇÕES FINANCEIRAS*',

        `Valor total: ${moeda(financeiro.valor_total)}`,

        `Entrada mínima: ${moeda(financeiro.entrada_minima)}`,

        `Valor recebido: ${moeda(financeiro.total_pago)}`,

        `*Saldo restante: ${moeda(financeiro.saldo_restante)}*`,

        `Situação: ${financeiro.situacao_financeira}`,

        '',

        '50% de entrada e o saldo restante na retirada.',

        '',

        'Obrigado pela preferência!',

        'Panificadora Eldorado',

        'Comprovante não fiscal'

    );

    return linhas.join('\n');

}

// ========================================
// ENVIAR PELO WHATSAPP
// ========================================

function enviarWhatsApp() {

    if (

        !encomenda ||

        !financeiro ||

        !itens.length ||

        encomenda.status === 'Cancelado'

    ) {

        return;

    }

    let telefone = String(

        encomenda.telefone || ''

    ).replace(/\D/g, '');

    // Adicionar código do Brasil

    if (

        telefone.length === 10 ||

        telefone.length === 11

    ) {

        telefone = '55' + telefone;

    }

    if (!/^55\d{10,11}$/.test(telefone)) {

        alert(

            'O cliente não possui um telefone brasileiro válido.'

        );

        return;

    }

    const mensagem = gerarMensagemWhatsApp();

    const url =

        `https://wa.me/${telefone}?text=` +

        encodeURIComponent(mensagem);

    window.open(

        url,

        '_blank',

        'noopener,noreferrer'

    );

}

// ========================================
// EVENTOS
// ========================================

campo('voltar').addEventListener('click', () => {

    window.location.href = '/encomendas.html';

});

campo('imprimir').addEventListener('click', () => {

    if (!encomenda || !financeiro || !itens.length) {

        return;

    }

    window.print();

});

campo('whatsapp').addEventListener(

    'click',

    enviarWhatsApp

);

// ========================================
// INICIALIZAR
// ========================================

carregarComprovante();
