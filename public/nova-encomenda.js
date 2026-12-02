
const API = '/api';

const form = document.getElementById('formEncomenda');

const mensagem = document.getElementById('mensagemForm');

const botaoSalvar = document.getElementById(
    'salvarEncomenda'
);

const botaoAdicionar = document.getElementById(
    'adicionarProduto'
);

const listaItens = document.getElementById('listaItens');

const modeloItem = document.getElementById('modeloItem');

let produtos = [];

let dadosCarregados = false;

let salvando = false;

const LIMITE_ITENS = 100;

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

function campo(id) {

    return document.getElementById(id);

}

function campoItem(item, nome) {

    return item.querySelector(
        `[data-campo="${nome}"]`
    );

}

function obterItens() {

    return Array.from(
        listaItens.querySelectorAll('.item-encomenda')
    );

}

function formatarMoeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',

        currency: 'BRL'

    });

}

function converterCentavos(valor) {

    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero <= 0) {

        return 0;

    }

    const centavos = Math.round(numero * 100);

    return Number.isSafeInteger(centavos)
        ? centavos
        : 0;

}

function exibirMensagem(texto, erro = false) {

    mensagem.textContent = texto;

    mensagem.style.color = erro
        ? '#b91c1c'
        : '#166534';

}

// ========================================
// COMUNICAÇÃO COM O SERVIDOR
// ========================================

async function requisicao(rota, opcoes = {}) {

    const resposta = await fetch(

        `${API}${rota}`,

        {

            credentials: 'same-origin',

            cache: 'no-store',

            ...opcoes

        }

    );

    if (resposta.status === 401) {

        window.location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(

            dados.erro ||
            'Erro na comunicação com o servidor'

        );

    }

    return dados;

}

// ========================================
// CARREGAR CLIENTES E PRODUTOS
// ========================================

async function carregarDados() {

    try {

        const [clientes, produtosCadastrados] =
            await Promise.all([

                requisicao('/clientes'),

                requisicao('/produtos')

            ]);

        produtos = produtosCadastrados;

        clientes.forEach(cliente => {

            const option = document.createElement('option');

            option.value = cliente.id;

            option.textContent = cliente.nome;

            campo('cliente_id').appendChild(option);

        });

        if (!clientes.length || !produtos.length) {

            exibirMensagem(

                'Cadastre clientes e produtos antes de continuar.',

                true

            );

            return;

        }

        dadosCarregados = true;

        adicionarItem();

    } catch (erro) {

        exibirMensagem(erro.message, true);

    }

}

// ========================================
// PREENCHER PRODUTOS
// ========================================

function preencherProdutos(select) {

    produtos.forEach(produto => {

        const option = document.createElement('option');

        option.value = produto.id;

        option.textContent = produto.nome;

        select.appendChild(option);

    });

}

// ========================================
// ADICIONAR PRODUTO
// ========================================

function adicionarItem() {

    if (!dadosCarregados || salvando) {

        return;

    }

    if (obterItens().length >= LIMITE_ITENS) {

        exibirMensagem(

            'Limite de 100 produtos por encomenda.',

            true

        );

        return;

    }

    const fragmento = modeloItem.content.cloneNode(true);

    const item = fragmento.querySelector('.item-encomenda');

    const selectProduto = campoItem(item, 'produto_id');

    const inputValor = campoItem(item, 'valor_total');

    preencherProdutos(selectProduto);

    // Atualizar valor sugerido quando selecionar produto

    selectProduto.addEventListener('change', () => {

        sugerirValor(item);

    });

    // Atualizar valor quando mudar quantidade

    campoItem(item, 'quantidade').addEventListener(

        'input',

        () => sugerirValor(item)

    );

    // Permitir valor personalizado

    inputValor.addEventListener('input', () => {

        item.dataset.valorManual = 'true';

        calcularFinanceiro();

    });

    // Remover produto

    item.querySelector('.btn-remover-item')
        .addEventListener('click', () => {

            removerItem(item);

        });

    listaItens.appendChild(fragmento);

    atualizarItens();

    calcularFinanceiro();

    selectProduto.focus();

}

// ========================================
// SUGERIR VALOR DO PRODUTO
// ========================================

function sugerirValor(item) {

    const produtoId = Number(

        campoItem(item, 'produto_id').value

    );

    const quantidade = Number(

        campoItem(item, 'quantidade').value

    );

    const produto = produtos.find(

        registro => Number(registro.id) === produtoId

    );

    const inputValor = campoItem(item, 'valor_total');

    if (!produto) {

        inputValor.value = '';

        delete item.dataset.valorManual;

        calcularFinanceiro();

        return;

    }

    // Não sobrescrever preço personalizado

    if (item.dataset.valorManual === 'true') {

        calcularFinanceiro();

        return;

    }

    let precoCentavos = Number(produto.preco_centavos);

    // Compatibilidade com a API de produtos

    if (
        produto.preco_centavos == null ||
        !Number.isSafeInteger(precoCentavos) ||
        precoCentavos < 0
    ) {

        precoCentavos = converterCentavos(produto.preco);

    }

    const subtotal = precoCentavos * quantidade;

    if (

        Number.isSafeInteger(quantidade) &&

        quantidade > 0 &&

        Number.isSafeInteger(subtotal) &&

        subtotal > 0

    ) {

        inputValor.value = (subtotal / 100).toFixed(2);

    } else {

        inputValor.value = '';

    }

    calcularFinanceiro();

}

// ========================================
// REMOVER PRODUTO
// ========================================

function removerItem(item) {

    if (salvando) {

        return;

    }

    if (obterItens().length <= 1) {

        exibirMensagem(

            'A encomenda precisa ter pelo menos um produto.',

            true

        );

        return;

    }

    item.remove();

    atualizarItens();

    calcularFinanceiro();

}

// ========================================
// ATUALIZAR NUMERAÇÃO DOS PRODUTOS
// ========================================

function atualizarItens() {

    const itens = obterItens();

    itens.forEach((item, indice) => {

        item.querySelector('.titulo-item').textContent =

            `Produto ${indice + 1}`;

        item.querySelector('.btn-remover-item').disabled =

            itens.length <= 1 || salvando;

    });

    campo('contadorItens').textContent =

        `${itens.length} item(ns) na encomenda`;

    botaoAdicionar.disabled =

        !dadosCarregados ||

        salvando ||

        itens.length >= LIMITE_ITENS;

    botaoSalvar.disabled =

        !dadosCarregados ||

        salvando ||

        itens.length === 0;

}

// ========================================
// CALCULAR INFORMAÇÕES FINANCEIRAS
// ========================================

function calcularFinanceiro() {

    let totalCentavos = 0;

    for (const item of obterItens()) {

        const valor = converterCentavos(

            campoItem(item, 'valor_total').value

        );

        item.querySelector('.valor-subtotal').textContent =

            formatarMoeda(valor / 100);

        totalCentavos += valor;

    }

    if (!Number.isSafeInteger(totalCentavos)) {

        campo('valorTotal').textContent = 'Valor inválido';

        campo('valorEntrada').textContent = '—';

        campo('valorRestante').textContent = '—';

        botaoSalvar.disabled = true;

        return;

    }

    const entrada = Math.ceil(totalCentavos / 2);

    const restante = totalCentavos - entrada;

    campo('valorTotal').textContent =

        formatarMoeda(totalCentavos / 100);

    campo('valorEntrada').textContent =

        formatarMoeda(entrada / 100);

    campo('valorRestante').textContent =

        formatarMoeda(restante / 100);

    atualizarItens();

}

// ========================================
// COLETAR PRODUTOS DA ENCOMENDA
// ========================================

function coletarItens() {

    return obterItens().map((item, indice) => {

        const produtoId = Number(

            campoItem(item, 'produto_id').value

        );

        const quantidade = Number(

            campoItem(item, 'quantidade').value

        );

        const peso = campoItem(item, 'peso').value;

        const valorCentavos = converterCentavos(

            campoItem(item, 'valor_total').value

        );

        if (

            !Number.isSafeInteger(produtoId) ||

            produtoId <= 0 ||

            !Number.isSafeInteger(quantidade) ||

            quantidade <= 0 ||

            valorCentavos <= 0

        ) {

            throw new Error(

                `Verifique os dados do produto ${indice + 1}.`

            );

        }

        return {

            produto_id: produtoId,

            quantidade,

            peso: peso ? Number(peso) : null,

            sabor: campoItem(item, 'sabor').value.trim(),

            recheio: campoItem(item, 'recheio').value.trim(),

            decoracao: campoItem(
                item, 'decoracao'
            ).value.trim(),

            mensagem_bolo: campoItem(
                item, 'mensagem_bolo'
            ).value.trim(),

            observacoes: campoItem(
                item, 'observacoes'
            ).value.trim(),

            valor_total: valorCentavos / 100

        };

    });

}

// ========================================
// BLOQUEAR FORMULÁRIO DURANTE ENVIO
// ========================================

function bloquearFormulario(bloqueado) {

    salvando = bloqueado;

    form.querySelectorAll('input, select, textarea')
        .forEach(elemento => {

            elemento.disabled = bloqueado;

        });

    botaoSalvar.textContent = bloqueado

        ? 'Salvando...'

        : 'Salvar encomenda';

    atualizarItens();

}

// ========================================
// SALVAR ENCOMENDA
// ========================================

form.addEventListener('submit', async evento => {

    evento.preventDefault();

    if (salvando || !dadosCarregados) {

        return;

    }

    exibirMensagem('');

    try {

        const itens = coletarItens();

        if (!itens.length || itens.length > LIMITE_ITENS) {

            throw new Error(

                'Informe entre 1 e 100 produtos.'

            );

        }

        const totalCentavos = itens.reduce(

            (total, item) => total +
                converterCentavos(item.valor_total),

            0

        );

        if (

            !Number.isSafeInteger(totalCentavos) ||

            totalCentavos <= 0

        ) {

            throw new Error('Valor total inválido.');

        }

        const encomenda = {

            cliente_id: Number(campo('cliente_id').value),

            data_retirada: campo('data_retirada').value,

            hora_retirada: campo('hora_retirada').value,

            itens

        };

        bloquearFormulario(true);

        const resultado = await requisicao(

            '/encomendas',

            {

                method: 'POST',

                headers: {

                    'Content-Type': 'application/json'

                },

                body: JSON.stringify(encomenda)

            }

        );

        alert(

            `Encomenda #${resultado.id} cadastrada com sucesso!\n\n` +

            `Produtos: ${resultado.total_itens}\n` +

            `Valor total: ${formatarMoeda(resultado.valor_total)}\n` +

            `Entrada prevista: ${formatarMoeda(resultado.entrada_minima)}`

        );

        window.location.href = '/';

    } catch (erro) {

        exibirMensagem(erro.message, true);

        bloquearFormulario(false);

        calcularFinanceiro();

    }

});

// ========================================
// EVENTOS
// ========================================

botaoAdicionar.addEventListener(

    'click',

    adicionarItem

);

// ========================================
// INICIALIZAR PÁGINA
// ========================================

carregarDados();
