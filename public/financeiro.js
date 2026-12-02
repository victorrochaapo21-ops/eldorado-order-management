
let registros = [];
let pedidoSelecionado = null;
let financeiroAtual = null;

let registrando = false;
let carregando = false;
let abrindoPagamento = false;
let pagamentoBloqueado = true;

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

function centavos(valor) {

    if (valor === null || valor === undefined || valor === '') {
        throw new Error('Valor financeiro não informado.');
    }

    const numero = Number(valor);
    const resultado = Math.round(numero * 100);

    if (
        !Number.isFinite(numero) ||
        !Number.isSafeInteger(resultado) ||
        resultado < 0
    ) {
        throw new Error('Valor financeiro inválido.');
    }

    return resultado;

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

function mostrarMensagem(id, texto, erro = false) {

    campo(id).textContent = texto;

    campo(id).style.color = erro
        ? '#b91c1c'
        : '#166534';

}

// ========================================
// COMUNICAÇÃO COM A API
// ========================================

async function requisicao(url, opcoes = {}) {

    const resposta = await fetch(url, {

        ...opcoes,

        credentials: 'same-origin',

        cache: 'no-store'

    });

    if (resposta.status === 401) {

        location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(
            dados.erro || `Erro na API (${resposta.status})`
        );

    }

    return dados;

}

// ========================================
// VALIDAR VALORES
// ========================================

function validarFinanceiro(pedido, financeiro) {

    const itens = obterItens(pedido);

    if (!itens.length) {

        throw new Error(
            `Encomenda #${pedido.id} sem produtos registrados.`
        );

    }

    const totalItens = itens.reduce(
        (total, item) => total + centavos(item.valor_total),
        0
    );

    const total = centavos(financeiro.valor_total);
    const recebido = centavos(financeiro.total_pago);
    const saldo = centavos(financeiro.saldo_restante);
    const entrada = centavos(financeiro.entrada_minima);

    if (
        !Number.isSafeInteger(totalItens) ||
        totalItens !== centavos(pedido.valor_total) ||
        totalItens !== total ||
        recebido + saldo !== total ||
        entrada !== Math.ceil(total / 2) ||
        (
            financeiro.status_encomenda &&
            financeiro.status_encomenda !== pedido.status
        )
    ) {

        throw new Error(
            `Dados divergentes na encomenda #${pedido.id}. ` +
            'Atualize a consulta.'
        );

    }

}

// ========================================
// CARREGAR FINANCEIRO
// ========================================

async function carregarFinanceiro() {

    if (carregando) return false;

    carregando = true;

    campo('atualizar').disabled = true;

    try {

        mostrarMensagem(
            'mensagemLista',
            'Carregando pagamentos...'
        );

        const encomendas = await requisicao('/api/encomendas');

        if (!Array.isArray(encomendas)) {
            throw new Error('Resposta inválida da API.');
        }

        const pedidos = encomendas.filter(
            pedido => pedido.status !== 'Cancelado'
        );

        const novosRegistros = [];

        // Consultar em grupos para evitar excesso
        // de requisições simultâneas.

        const tamanhoGrupo = 8;

        for (
            let i = 0;
            i < pedidos.length;
            i += tamanhoGrupo
        ) {

            const grupo = pedidos.slice(i, i + tamanhoGrupo);

            const resultados = await Promise.all(

                grupo.map(async pedido => {

                    const financeiro = await requisicao(
                        `/api/pagamentos/${pedido.id}`
                    );

                    validarFinanceiro(pedido, financeiro);

                    return {
                        ...pedido,
                        financeiro
                    };

                })

            );

            novosRegistros.push(...resultados);

        }

        registros = novosRegistros;

        atualizarIndicadores();
        filtrarRegistros();

        mostrarMensagem('mensagemLista', '');

        return true;

    } catch (erro) {

        registros = [];

        campo('totalPedidos').textContent = '—';
        campo('totalRecebido').textContent = '—';
        campo('totalPendente').textContent = '—';

        filtrarRegistros();

        mostrarMensagem(
            'mensagemLista',
            erro.message,
            true
        );

        return false;

    } finally {

        carregando = false;

        campo('atualizar').disabled = false;

    }

}

// ========================================
// INDICADORES FINANCEIROS
// ========================================

function atualizarIndicadores() {

    let total = 0;
    let recebido = 0;
    let saldo = 0;

    registros.forEach(pedido => {

        total += centavos(pedido.financeiro.valor_total);

        recebido += centavos(pedido.financeiro.total_pago);

        saldo += centavos(pedido.financeiro.saldo_restante);

    });

    campo('totalPedidos').textContent = moeda(total / 100);

    campo('totalRecebido').textContent = moeda(recebido / 100);

    campo('totalPendente').textContent = moeda(saldo / 100);

}

// ========================================
// MONTAR TABELA
// ========================================

function criarCelula(linha, texto, classe = '') {

    const celula = linha.insertCell();

    celula.textContent = texto;

    if (classe) {
        celula.className = classe;
    }

    return celula;

}

function exibirRegistros(lista) {

    const tabela = campo('tabelaFinanceiro');

    tabela.replaceChildren();

    campo('totalResultados').textContent =
        `${lista.length} encomenda(s) encontrada(s)`;

    if (!lista.length) {

        const linha = tabela.insertRow();
        const celula = linha.insertCell();

        celula.colSpan = 8;
        celula.textContent = 'Nenhuma encomenda encontrada.';

        return;

    }

    lista.forEach(pedido => {

        const linha = tabela.insertRow();
        const financeiro = pedido.financeiro;

        criarCelula(
            linha,
            '#' + String(pedido.id).padStart(3, '0')
        );

        criarCelula(linha, pedido.cliente);

        const celulaProdutos = linha.insertCell();

        celulaProdutos.className = 'produtos-financeiro';

        obterItens(pedido).forEach(item => {

            const produto = document.createElement('div');

            produto.textContent =
                `${item.quantidade} × ${item.produto}`;

            celulaProdutos.appendChild(produto);

        });

        criarCelula(
            linha,
            moeda(financeiro.valor_total)
        );

        criarCelula(
            linha,
            moeda(financeiro.total_pago),
            'valor-recebido'
        );

        criarCelula(
            linha,
            moeda(financeiro.saldo_restante),
            'valor-pendente'
        );

        criarCelula(
            linha,
            financeiro.situacao_financeira
        );

        const acoes = linha.insertCell();

        const botao = document.createElement('button');

        botao.type = 'button';
        botao.className = 'btn-editar';
        botao.textContent = 'Gerenciar';

        botao.addEventListener('click', () => {
            abrirPagamento(pedido);
        });

        acoes.appendChild(botao);

    });

}

// ========================================
// PESQUISAR E FILTRAR
// ========================================

function filtrarRegistros() {

    const termo = normalizar(
        campo('pesquisa').value.trim()
    );

    const situacao = campo('filtroFinanceiro').value;

    const resultado = registros.filter(pedido => {

        const numero =
            '#' + String(pedido.id).padStart(3, '0');

        const produtos = obterItens(pedido)
            .map(item => item.produto)
            .join(' ');

        const pesquisa = normalizar(
            `${numero} ${pedido.id} ${pedido.cliente} ${produtos}`
        );

        return pesquisa.includes(termo) && (
            !situacao ||
            pedido.financeiro.situacao_financeira === situacao
        );

    });

    exibirRegistros(resultado);

}

// ========================================
// PRODUTOS NO MODAL
// ========================================

function exibirProdutos(pedido) {

    const container = campo('produtosPagamento');

    container.replaceChildren();

    campo('clientePagamento').textContent =
        'Cliente: ' + pedido.cliente;

    obterItens(pedido).forEach(item => {

        const linha = document.createElement('div');

        linha.className = 'item-financeiro';

        const nome = document.createElement('span');

        nome.textContent =
            `${item.quantidade} × ${item.produto}`;

        const valor = document.createElement('strong');

        valor.textContent = moeda(item.valor_total);

        linha.append(nome, valor);

        container.appendChild(linha);

    });

}

// ========================================
// RESUMO FINANCEIRO
// ========================================

function criarDetalhe(titulo, valor) {

    const item = document.createElement('div');

    item.className = 'detalhe-item';

    const label = document.createElement('p');
    label.textContent = titulo;

    const texto = document.createElement('strong');
    texto.textContent = valor;

    item.append(label, texto);

    campo('resumoPagamento').appendChild(item);

}

function controlarFormulario() {

    const bloqueado =
        registrando ||
        pagamentoBloqueado ||
        !financeiroAtual ||
        Number(financeiroAtual.saldo_restante) <= 0 ||
        financeiroAtual.status_encomenda === 'Cancelado';

    campo('registrarPagamento').disabled = bloqueado;

    campo('valor').disabled = bloqueado;

    campo('formaPagamento').disabled = bloqueado;

    campo('fecharModal').disabled = registrando;

    campo('registrarPagamento').textContent =
        registrando
            ? 'Registrando...'
            : 'Registrar pagamento';

}

function exibirResumo(dados) {

    financeiroAtual = dados;

    campo('resumoPagamento').replaceChildren();

    criarDetalhe(
        'Valor total',
        moeda(dados.valor_total)
    );

    criarDetalhe(
        'Entrada mínima (50%)',
        moeda(dados.entrada_minima)
    );

    criarDetalhe(
        'Total recebido',
        moeda(dados.total_pago)
    );

    criarDetalhe(
        'Saldo restante',
        moeda(dados.saldo_restante)
    );

    criarDetalhe(
        'Situação financeira',
        dados.situacao_financeira
    );

    criarDetalhe(
        'Status da encomenda',
        dados.status_encomenda
    );

    const saldo = centavos(dados.saldo_restante);

    const entradaRestante = Math.max(
        0,
        centavos(dados.entrada_minima) -
        centavos(dados.total_pago)
    );

    const sugerido = Math.min(
        saldo,
        entradaRestante > 0
            ? entradaRestante
            : saldo
    );

    campo('valor').max = (saldo / 100).toFixed(2);

    campo('valor').value = (sugerido / 100).toFixed(2);

    exibirHistorico(dados.pagamentos);

    controlarFormulario();

}

// ========================================
// HISTÓRICO DE PAGAMENTOS
// ========================================

function exibirHistorico(pagamentos) {

    const tabela = campo('historicoPagamentos');

    tabela.replaceChildren();

    const lista = Array.isArray(pagamentos)
        ? pagamentos
        : [];

    if (!lista.length) {

        const linha = tabela.insertRow();
        const celula = linha.insertCell();

        celula.colSpan = 2;

        celula.textContent =
            'Nenhum pagamento registrado.';

        return;

    }

    lista.forEach(pagamento => {

        const linha = tabela.insertRow();

        criarCelula(
            linha,
            pagamento.forma_pagamento
        );

        const valor = pagamento.valor ??
            (
                pagamento.valor_centavos != null
                    ? pagamento.valor_centavos / 100
                    : null
            );

        criarCelula(
            linha,
            valor == null
                ? 'Não informado'
                : moeda(valor)
        );

    });

}

// ========================================
// CONSULTAR DADOS ATUALIZADOS DO PEDIDO
// ========================================

async function atualizarModal(id) {

    const [pedido, financeiro] = await Promise.all([

        requisicao(`/api/encomendas/${id}`),

        requisicao(`/api/pagamentos/${id}`)

    ]);

    validarFinanceiro(pedido, financeiro);

    exibirProdutos(pedido);

    exibirResumo(financeiro);

    return { pedido, financeiro };

}

// ========================================
// ABRIR MODAL
// ========================================

async function abrirPagamento(pedido) {

    if (
        registrando ||
        abrindoPagamento ||
        carregando ||
        campo('modalPagamento').open
    ) return;

    abrindoPagamento = true;

    pagamentoBloqueado = true;

    financeiroAtual = null;

    pedidoSelecionado = pedido.id;

    campo('tituloPagamento').textContent =
        'Pagamento da encomenda #' +
        String(pedido.id).padStart(3, '0');

    mostrarMensagem('mensagemPagamento', '');

    try {

        await atualizarModal(pedido.id);

        pagamentoBloqueado = false;

        controlarFormulario();

        campo('modalPagamento').showModal();

    } catch (erro) {

        mostrarMensagem(
            'mensagemLista',
            erro.message,
            true
        );

    } finally {

        abrindoPagamento = false;

    }

}

// ========================================
// REGISTRAR PAGAMENTO
// ========================================

campo('formPagamento').addEventListener(
    'submit',
    async evento => {

        evento.preventDefault();

        if (
            registrando ||
            pagamentoBloqueado ||
            !pedidoSelecionado ||
            !financeiroAtual
        ) return;

        const id = pedidoSelecionado;

        const valor = Number(campo('valor').value);

        const forma = campo('formaPagamento').value;

        const formasPermitidas = [
            'Pix',
            'Dinheiro',
            'Débito',
            'Crédito'
        ];

        if (
            !Number.isFinite(valor) ||
            valor <= 0 ||
            !Number.isSafeInteger(Math.round(valor * 100)) ||
            Math.round(valor * 100) >
                centavos(financeiroAtual.saldo_restante) ||
            !formasPermitidas.includes(forma)
        ) {

            mostrarMensagem(
                'mensagemPagamento',
                'Informe um valor e uma forma de pagamento válidos.',
                true
            );

            return;

        }

        if (!confirm(
            `Confirmar recebimento de ${moeda(valor)} via ${forma}?`
        )) return;

        registrando = true;

        pagamentoBloqueado = true;

        controlarFormulario();

        try {

            await requisicao(
                `/api/pagamentos/${id}`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        valor,
                        forma_pagamento: forma
                    })
                }
            );

        } catch (erro) {

            try {

                await atualizarModal(id);

                mostrarMensagem(
                    'mensagemPagamento',
                    erro.message +
                    '. Confira o histórico. Feche e reabra ' +
                    'a janela antes de tentar novamente.',
                    true
                );

            } catch (erroConsulta) {

                mostrarMensagem(
                    'mensagemPagamento',
                    'Não foi possível confirmar o resultado. ' +
                    'Não repita o pagamento sem conferir o histórico.',
                    true
                );

            }

            registrando = false;

            controlarFormulario();

            await carregarFinanceiro();

            return;

        }

        // O servidor confirmou o pagamento.

        try {

            await atualizarModal(id);

            pagamentoBloqueado = false;

            mostrarMensagem(
                'mensagemPagamento',
                'Pagamento registrado com sucesso!'
            );

        } catch (erro) {

            mostrarMensagem(
                'mensagemPagamento',
                'Pagamento registrado. Feche e reabra ' +
                'a janela para consultar o saldo atualizado.',
                true
            );

        } finally {

            registrando = false;

            controlarFormulario();

        }

        await carregarFinanceiro();

    }
);

// ========================================
// EVENTOS
// ========================================

campo('pesquisa').addEventListener(
    'input',
    filtrarRegistros
);

campo('filtroFinanceiro').addEventListener(
    'change',
    filtrarRegistros
);

campo('atualizar').addEventListener(
    'click',
    carregarFinanceiro
);

campo('fecharModal').addEventListener('click', () => {

    if (!registrando) {
        campo('modalPagamento').close();
    }

});

campo('modalPagamento').addEventListener(
    'cancel',
    evento => {

        if (registrando) {
            evento.preventDefault();
        }

    }
);

campo('modalPagamento').addEventListener('close', () => {

    pedidoSelecionado = null;

    financeiroAtual = null;

    pagamentoBloqueado = true;

});

// ========================================
// INICIALIZAR
// ========================================

carregarFinanceiro();
