
const id = Number(
    new URLSearchParams(location.search).get('id')
);

let produtos = [];

let pedidoAtual = null;

let totalPagoCentavos = 0;

let salvando = false;

let dadosCarregados = false;

let formularioAlterado = false;

const LIMITE_ITENS = 100;

const form = document.getElementById('formEdicao');

const listaItens = document.getElementById('listaItens');

const modeloItem = document.getElementById('modeloItem');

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

function moeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {

        style: 'currency',

        currency: 'BRL'

    });

}

function converterCentavos(valor) {

    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero < 0) {

        return null;

    }

    const centavos = Math.round(numero * 100);

    return Number.isSafeInteger(centavos)

        ? centavos

        : null;

}

function mostrarMensagem(texto, erro = false) {

    campo('mensagem').textContent = texto;

    campo('mensagem').style.color = erro

        ? '#b91c1c'

        : '#166534';

}

function mostrarAvisoFinanceiro(texto, erro = false) {

    campo('avisoFinanceiro').textContent = texto;

    campo('avisoFinanceiro').style.color = erro

        ? '#b91c1c'

        : '#166534';

}

// ========================================
// COMUNICAÇÃO COM O SERVIDOR
// ========================================

async function consultar(url, opcoes = {}) {

    const resposta = await fetch(url, {

        credentials: 'same-origin',

        cache: 'no-store',

        ...opcoes

    });

    if (resposta.status === 401) {

        formularioAlterado = false;

        window.location.replace('/login.html');

        throw new Error('Sessão expirada.');

    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(

            dados.erro || 'Erro na requisição.'

        );

    }

    return dados;

}

// ========================================
// CARREGAR ENCOMENDA
// ========================================

async function carregarEncomenda() {

    try {

        if (!Number.isSafeInteger(id) || id <= 0) {

            throw new Error('Encomenda inválida.');

        }

        mostrarMensagem('Carregando encomenda...');

        const [pedido, financeiro, catalogo] =
            await Promise.all([

                consultar(`/api/encomendas/${id}`),

                consultar(`/api/pagamentos/${id}`),

                consultar('/api/produtos')

            ]);

        const permitidos = [

            'Pendente',

            'Confirmado',

            'Em produção'

        ];

        if (!permitidos.includes(pedido.status)) {

            throw new Error(

                'Esta encomenda não pode ser editada.'

            );

        }

        if (!Array.isArray(catalogo)) {

            throw new Error('Catálogo de produtos inválido.');

        }

        if (

            !Array.isArray(pedido.itens) ||

            pedido.itens.length === 0

        ) {

            throw new Error(

                'A encomenda não possui itens válidos. ' +

                'Verifique a migração do banco de dados.'

            );

        }

        if (pedido.itens.length > LIMITE_ITENS) {

            throw new Error(

                'A encomenda ultrapassa o limite de itens.'

            );

        }

        pedidoAtual = pedido;

        produtos = catalogo;

        totalPagoCentavos = converterCentavos(

            financeiro.total_pago

        );

        if (

            financeiro.total_pago == null ||

            totalPagoCentavos === null

        ) {

            throw new Error(

                'Não foi possível validar os pagamentos.'

            );

        }

        campo('titulo').textContent =

            'Editar encomenda #' +

            String(id).padStart(3, '0');

        campo('cliente').value = pedido.cliente;

        campo('statusPedido').value = pedido.status;

        campo('data_retirada').value =

            pedido.data_retirada;

        campo('hora_retirada').value =

            pedido.hora_retirada;

        campo('valorOriginal').textContent =

            moeda(pedido.valor_total);

        campo('totalPago').textContent =

            moeda(totalPagoCentavos / 100);

        listaItens.replaceChildren();

        dadosCarregados = true;

        // Carregar todos os itens existentes

        pedido.itens.forEach(item => {

            adicionarItem(item, true);

        });

        formularioAlterado = false;

        form.hidden = false;

        mostrarMensagem('');

        atualizarValores();

    } catch (erro) {

        dadosCarregados = false;

        form.hidden = true;

        mostrarMensagem(erro.message, true);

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
// ADICIONAR ITEM
// ========================================

function adicionarItem(dados = null, carregando = false) {

    if (!dadosCarregados || salvando) {

        return;

    }

    if (obterItens().length >= LIMITE_ITENS) {

        mostrarMensagem(

            'Limite de 100 itens por encomenda.',

            true

        );

        return;

    }

    const fragmento = modeloItem.content.cloneNode(true);

    const item = fragmento.querySelector('.item-encomenda');

    const select = campoItem(item, 'produto_id');

    preencherProdutos(select);

    // Preencher informações de um item existente

    if (dados) {

        const campos = [

            'produto_id',

            'quantidade',

            'peso',

            'sabor',

            'recheio',

            'decoracao',

            'mensagem_bolo',

            'observacoes',

            'valor_total'

        ];

        campos.forEach(nome => {

            campoItem(item, nome).value =

                dados[nome] ?? '';

        });

        // Preservar o preço originalmente negociado

        item.dataset.valorManual = 'true';

    }

    // Alteração de produto

    select.addEventListener('change', () => {

        delete item.dataset.valorManual;

        sugerirValor(item);

    });

    // Alteração de quantidade

    campoItem(item, 'quantidade').addEventListener(

        'input',

        () => {

            sugerirValor(item);

        }

    );

    // Alteração manual do subtotal

    campoItem(item, 'valor_total').addEventListener(

        'input',

        () => {

            item.dataset.valorManual = 'true';

            atualizarValores();

        }

    );

    // Remover item

    item.querySelector('.btn-remover-item')

        .addEventListener('click', () => {

            removerItem(item);

        });

    listaItens.appendChild(fragmento);

    if (!carregando) {

        formularioAlterado = true;

        select.focus();

    }

    atualizarValores();

}

// ========================================
// SUGERIR PREÇO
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

        atualizarValores();

        return;

    }

    // Não alterar valores negociados automaticamente

    if (item.dataset.valorManual === 'true') {

        atualizarValores();

        return;

    }

    let precoCentavos = Number(produto.preco_centavos);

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

        inputValor.value =

            (subtotal / 100).toFixed(2);

    } else {

        inputValor.value = '';

    }

    atualizarValores();

}

// ========================================
// REMOVER ITEM
// ========================================

function removerItem(item) {

    if (salvando) {

        return;

    }

    if (obterItens().length <= 1) {

        mostrarMensagem(

            'A encomenda precisa ter pelo menos um produto.',

            true

        );

        return;

    }

    const confirmar = window.confirm(

        'Deseja remover este produto da encomenda?'

    );

    if (!confirmar) {

        return;

    }

    item.remove();

    formularioAlterado = true;

    atualizarValores();

}

// ========================================
// ATUALIZAR NUMERAÇÃO
// ========================================

function atualizarItens() {

    const itens = obterItens();

    itens.forEach((item, indice) => {

        item.querySelector('.titulo-item').textContent =

            `Produto ${indice + 1}`;

        item.querySelector('.btn-remover-item').disabled =

            salvando || itens.length <= 1;

    });

    campo('contadorItens').textContent =

        `${itens.length} item(ns) na encomenda`;

    campo('adicionarProduto').disabled =

        !dadosCarregados ||

        salvando ||

        itens.length >= LIMITE_ITENS;

}

// ========================================
// CALCULAR VALORES FINANCEIROS
// ========================================

function atualizarValores() {

    atualizarItens();

    const itens = obterItens();

    let totalCentavos = 0;

    let valoresValidos = itens.length > 0;

    for (const item of itens) {

        const valor = converterCentavos(

            campoItem(item, 'valor_total').value

        );

        if (valor === null || valor <= 0) {

            valoresValidos = false;

        }

        item.querySelector('.valor-subtotal').textContent =

            moeda((valor ?? 0) / 100);

        totalCentavos += valor ?? 0;

    }

    if (!Number.isSafeInteger(totalCentavos)) {

        campo('novoTotal').textContent = 'Valor inválido';

        campo('novaEntrada').textContent = '—';

        campo('novoSaldo').textContent = '—';

        campo('salvar').disabled = true;

        mostrarAvisoFinanceiro(

            'O valor total ultrapassa o limite permitido.',

            true

        );

        return false;

    }

    const entradaMinima = Math.ceil(

        totalCentavos / 2

    );

    const saldo = totalCentavos - totalPagoCentavos;

    campo('novoTotal').textContent =

        moeda(totalCentavos / 100);

    campo('novaEntrada').textContent =

        moeda(entradaMinima / 100);

    campo('novoSaldo').textContent =

        moeda(Math.max(0, saldo) / 100);

    let permitido =

        dadosCarregados &&

        valoresValidos &&

        totalCentavos > 0 &&

        saldo >= 0;

    if (!valoresValidos) {

        mostrarAvisoFinanceiro(

            'Informe um valor válido para cada produto.',

            true

        );

    } else if (saldo < 0) {

        mostrarAvisoFinanceiro(

            'O novo valor não pode ser inferior ' +

            'ao total já recebido.',

            true

        );

    } else if (

        pedidoAtual?.status === 'Em produção' &&

        totalPagoCentavos < entradaMinima

    ) {

        permitido = false;

        mostrarAvisoFinanceiro(

            'Esta encomenda está em produção. ' +

            'A alteração exige uma entrada maior ' +

            'e não pode ser salva nas condições atuais.',

            true

        );

    } else if (totalPagoCentavos < entradaMinima) {

        const complemento =

            entradaMinima - totalPagoCentavos;

        mostrarAvisoFinanceiro(

            `Entrada complementar: ${moeda(complemento / 100)}. ` +

            'A encomenda ficará com status Pendente.',

            true

        );

    } else {

        mostrarAvisoFinanceiro(

            'Entrada mínima atingida. ' +

            'Os pagamentos anteriores serão preservados.'

        );

    }

    campo('salvar').disabled =

        salvando || !permitido;

    return permitido;

}

// ========================================
// COLETAR ITENS
// ========================================

function coletarItens() {

    return obterItens().map((item, indice) => {

        const produtoId = Number(

            campoItem(item, 'produto_id').value

        );

        const quantidade = Number(

            campoItem(item, 'quantidade').value

        );

        const pesoInformado =

            campoItem(item, 'peso').value;

        const peso = pesoInformado

            ? Number(pesoInformado)

            : null;

        const valorCentavos = converterCentavos(

            campoItem(item, 'valor_total').value

        );

        if (

            !Number.isSafeInteger(produtoId) ||

            produtoId <= 0 ||

            !Number.isSafeInteger(quantidade) ||

            quantidade <= 0 ||

            valorCentavos === null ||

            valorCentavos <= 0 ||

            (

                peso !== null &&

                (

                    !Number.isFinite(peso) ||

                    peso <= 0

                )

            )

        ) {

            throw new Error(

                `Verifique os dados do produto ${indice + 1}.`

            );

        }

        return {

            produto_id: produtoId,

            quantidade,

            peso,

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
// BLOQUEAR FORMULÁRIO
// ========================================

function bloquearFormulario(bloqueado) {

    salvando = bloqueado;

    form.querySelectorAll('input, select, textarea')

        .forEach(elemento => {

            elemento.disabled = bloqueado;

        });

    // Cliente e status não são editáveis

    campo('cliente').disabled = true;

    campo('statusPedido').disabled = true;

    campo('voltar').disabled = bloqueado;

    campo('salvar').textContent = bloqueado

        ? 'Salvando...'

        : 'Salvar alterações';

    atualizarValores();

}

// ========================================
// SALVAR ALTERAÇÕES
// ========================================

form.addEventListener('submit', async evento => {

    evento.preventDefault();

    if (salvando || !dadosCarregados) {

        return;

    }

    mostrarMensagem('');

    try {

        if (!atualizarValores()) {

            throw new Error(

                'Revise as informações financeiras.'

            );

        }

        const itens = coletarItens();

        if (!itens.length || itens.length > LIMITE_ITENS) {

            throw new Error(

                'Informe entre 1 e 100 produtos.'

            );

        }

        const dados = {

            data_retirada: campo('data_retirada').value,

            hora_retirada: campo('hora_retirada').value,

            itens

        };

        const confirmar = window.confirm(

            'Deseja salvar as alterações desta encomenda?'

        );

        if (!confirmar) {

            return;

        }

        bloquearFormulario(true);

        const resposta = await consultar(

            `/api/encomendas/${id}`,

            {

                method: 'PUT',

                headers: {

                    'Content-Type': 'application/json'

                },

                body: JSON.stringify(dados)

            }

        );

        formularioAlterado = false;

        alert(

            `${resposta.mensagem}\n\n` +

            `Status: ${resposta.status}\n` +

            `Produtos: ${resposta.total_itens}\n` +

            `Novo total: ${moeda(resposta.valor_total)}\n` +

            `Total pago: ${moeda(resposta.total_pago)}\n` +

            `Saldo restante: ${moeda(resposta.saldo_restante)}`

        );

        window.location.href = '/encomendas.html';

    } catch (erro) {

        mostrarMensagem(erro.message, true);

        bloquearFormulario(false);

    }

});

// ========================================
// ADICIONAR PRODUTO
// ========================================

campo('adicionarProduto').addEventListener(

    'click',

    () => adicionarItem()

);

// ========================================
// DETECTAR ALTERAÇÕES
// ========================================

form.addEventListener('input', () => {

    formularioAlterado = true;

});

form.addEventListener('change', () => {

    formularioAlterado = true;

});

// ========================================
// VOLTAR PARA ENCOMENDAS
// ========================================

campo('voltar').addEventListener('click', () => {

    if (salvando) {

        return;

    }

    if (formularioAlterado) {

        const confirmar = window.confirm(

            'Existem alterações não salvas. Deseja sair?'

        );

        if (!confirmar) {

            return;

        }

    }

    formularioAlterado = false;

    window.location.href = '/encomendas.html';

});

// ========================================
// PROTEGER ALTERAÇÕES NÃO SALVAS
// ========================================

window.addEventListener('beforeunload', evento => {

    if (formularioAlterado || salvando) {

        evento.preventDefault();

        evento.returnValue = '';

    }

});

// ========================================
// INICIALIZAR PÁGINA
// ========================================

carregarEncomenda();
