
let encomenda = null;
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

function formatarData(data) {

    if (!data) return 'Não informada';

    return data.split('-').reverse().join('/');

}

function normalizar(texto) {

    return String(texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

}

function mostrarMensagem(texto, erro = false) {

    campo('mensagem').textContent = texto;

    campo('mensagem').style.color = erro
        ? '#b91c1c'
        : '#785334';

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

    const dados = await resposta.json()
        .catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(

            dados.erro ||
            'Erro ao consultar encomenda.'

        );

    }

    return dados;

}

// ========================================
// VALIDAR ENCOMENDA
// ========================================

function validarEncomenda() {

    if (
        !Array.isArray(encomenda.itens) ||
        encomenda.itens.length === 0
    ) {

        throw new Error(

            'Nenhum produto encontrado nesta encomenda.'

        );

    }

    itens = encomenda.itens;

    itens.forEach((item, indice) => {

        if (

            typeof item.produto !== 'string' ||

            !item.produto.trim() ||

            !Number.isSafeInteger(
                Number(item.quantidade)
            ) ||

            Number(item.quantidade) <= 0

        ) {

            throw new Error(

                `Produto ${indice + 1} possui dados inválidos.`

            );

        }

    });

}

// ========================================
// CRIAR INFORMAÇÃO
// ========================================

function adicionarDado(container, titulo, valor) {

    if (

        valor === null ||

        valor === undefined ||

        valor === ''

    ) {

        return;

    }

    const item = document.createElement('div');

    item.className = 'dado';

    const label = document.createElement('span');

    label.textContent = titulo;

    const texto = document.createElement('strong');

    texto.textContent = valor;

    item.append(label, texto);

    container.appendChild(item);

}

// ========================================
// CRIAR CAMPO DE INSTRUÇÃO
// ========================================

function adicionarInstrucao(

    container,
    titulo,
    valor,
    classe = 'campo-destaque'

) {

    const secao = document.createElement('div');

    secao.className = 'instrucao-produto';

    const label = document.createElement('h4');

    label.textContent = titulo;

    const texto = document.createElement('div');

    texto.className = classe;

    texto.textContent =

        valor || 'Não informado.';

    secao.append(label, texto);

    container.appendChild(secao);

}

// ========================================
// DEFINIR ETAPAS DE CADA PRODUTO
// ========================================

function obterEtapas(item) {

    const produto = normalizar(item.produto);

    const categoria = normalizar(item.categoria);

    if (

        produto.includes('bolo') ||

        categoria.includes('bolo')

    ) {

        return [

            'Separação dos ingredientes',

            'Preparação da massa',

            'Preparação do recheio',

            'Montagem do bolo',

            'Decoração e mensagem',

            'Conferência final',

            'Embalagem'

        ];

    }

    if (

        produto.includes('torta') ||

        categoria.includes('torta')

    ) {

        return [

            'Separação dos ingredientes',

            'Preparação da massa',

            'Preparação do recheio',

            'Montagem da torta',

            'Finalização',

            'Conferência final',

            'Embalagem'

        ];

    }

    if (

        produto.includes('coxinha') ||

        produto.includes('salgado') ||

        produto.includes('risole') ||

        produto.includes('quibe') ||

        produto.includes('empada') ||

        categoria.includes('salgado')

    ) {

        return [

            'Separação dos ingredientes',

            'Preparação do recheio',

            'Preparação e modelagem dos salgados',

            'Conferência da quantidade',

            'Conferência da qualidade',

            'Embalagem'

        ];

    }

    return [

        'Separação dos ingredientes',

        'Preparação do produto',

        'Conferência da quantidade',

        'Conferência da qualidade',

        'Embalagem'

    ];

}

// ========================================
// CRIAR CHECKLIST INDIVIDUAL
// ========================================

function criarChecklist(item, indiceProduto) {

    const container = document.createElement('div');

    container.className = 'checklist-produto';

    const cabecalho = document.createElement('div');

    cabecalho.className = 'cabecalho-checklist';

    const titulo = document.createElement('h4');

    titulo.textContent = 'Checklist de produção';

    const contador = document.createElement('span');

    contador.className = 'contador-etapas';

    cabecalho.append(titulo, contador);

    container.appendChild(cabecalho);

    const etapas = obterEtapas(item);

    etapas.forEach((etapa, indiceEtapa) => {

        const label = document.createElement('label');

        label.className = 'item-checklist';

        const checkbox = document.createElement('input');

        checkbox.type = 'checkbox';

        checkbox.id =

            `produto-${indiceProduto}-etapa-${indiceEtapa}`;

        checkbox.disabled =

            encomenda.status === 'Cancelado';

        const texto = document.createElement('span');

        texto.textContent = etapa;

        checkbox.addEventListener('change', () => {

            label.classList.toggle(

                'concluido',

                checkbox.checked

            );

            atualizarProgresso();

        });

        label.append(checkbox, texto);

        container.appendChild(label);

    });

    contador.textContent =

        `0 de ${etapas.length} etapas`;

    return container;

}

// ========================================
// EXIBIR PRODUTOS INDIVIDUAIS
// ========================================

function exibirProdutos() {

    const lista = campo('listaProdutos');

    lista.replaceChildren();

    campo('quantidadeItens').textContent =

        `${itens.length} item(ns)`;

    itens.forEach((item, indice) => {

        const produto = document.createElement('article');

        produto.className = 'produto-producao';

        // Cabeçalho do produto

        const cabecalho = document.createElement('div');

        cabecalho.className = 'cabecalho-produto';

        const titulo = document.createElement('h3');

        titulo.textContent =

            `${String(indice + 1).padStart(2, '0')} — ${item.produto}`;

        const situacao = document.createElement('span');

        situacao.className = 'situacao-produto';

        situacao.textContent =

            encomenda.status === 'Cancelado'

                ? 'Cancelado'

                : 'A conferir';

        cabecalho.append(titulo, situacao);

        produto.appendChild(cabecalho);

        // Informações individuais

        const dados = document.createElement('div');

        dados.className = 'dados-grid';

        adicionarDado(

            dados,

            'Produto',

            item.produto

        );

        adicionarDado(

            dados,

            'Quantidade',

            item.quantidade

        );

        adicionarDado(

            dados,

            'Categoria',

            item.categoria

        );

        if (item.peso) {

            adicionarDado(

                dados,

                'Peso informado',

                `${item.peso} kg`

            );

        }

        adicionarDado(

            dados,

            'Sabor',

            item.sabor

        );

        adicionarDado(

            dados,

            'Recheio',

            item.recheio

        );

        produto.appendChild(dados);

        // Instruções de decoração

        if (item.decoracao) {

            adicionarInstrucao(

                produto,

                'Instruções de decoração',

                item.decoracao

            );

        }

        // Mensagem no bolo

        if (item.mensagem_bolo) {

            adicionarInstrucao(

                produto,

                'Mensagem no bolo',

                item.mensagem_bolo,

                'campo-mensagem'

            );

        }

        // Observações individuais

        adicionarInstrucao(

            produto,

            'Observações adicionais',

            item.observacoes ||

            'Nenhuma observação adicional.'

        );

        // Checklist individual

        produto.appendChild(

            criarChecklist(item, indice)

        );

        lista.appendChild(produto);

    });

    atualizarProgresso();

}

// ========================================
// ATUALIZAR PROGRESSO
// ========================================

function atualizarProgresso() {

    const produtos = campo('listaProdutos')

        .querySelectorAll('.produto-producao');

    let totalEtapas = 0;

    let totalConcluidas = 0;

    produtos.forEach(produto => {

        const etapas = produto.querySelectorAll(

            'input[type="checkbox"]'

        );

        const concluidas = produto.querySelectorAll(

            'input[type="checkbox"]:checked'

        );

        totalEtapas += etapas.length;

        totalConcluidas += concluidas.length;

        produto.querySelector('.contador-etapas')

            .textContent =

            `${concluidas.length} de ${etapas.length} etapas`;

        const situacao = produto.querySelector(

            '.situacao-produto'

        );

        situacao.classList.remove(

            'finalizado',

            'em-andamento'

        );

        if (encomenda.status === 'Cancelado') {

            situacao.textContent = 'Cancelado';

        } else if (

            etapas.length > 0 &&

            concluidas.length === etapas.length

        ) {

            situacao.textContent = 'Concluído';

            situacao.classList.add('finalizado');

        } else if (concluidas.length > 0) {

            situacao.textContent = 'Em andamento';

            situacao.classList.add('em-andamento');

        } else {

            situacao.textContent = 'A conferir';

        }

    });

    const percentual = totalEtapas

        ? Math.round(

            totalConcluidas / totalEtapas * 100

        )

        : 0;

    campo('progresso').style.width =

        percentual + '%';

    campo('percentualProgresso').textContent =

        percentual + '%';

    campo('textoProgresso').textContent =

        `${totalConcluidas} de ${totalEtapas} etapas concluídas`;

}

// ========================================
// EXIBIR FICHA DE PRODUÇÃO
// ========================================

function exibirFicha() {

    const numero =

        '#' + String(id).padStart(3, '0');

    campo('numeroPedido').textContent = numero;

    document.title =

        `Ficha de produção ${numero} | Eldorado`;

    campo('dataRetirada').textContent =

        formatarData(encomenda.data_retirada);

    campo('horaRetirada').textContent =

        encomenda.hora_retirada || 'Não informado';

    const dados = campo('dadosProducao');

    dados.replaceChildren();

    adicionarDado(

        dados,

        'Cliente',

        encomenda.cliente

    );

    adicionarDado(

        dados,

        'Status da encomenda',

        encomenda.status

    );

    adicionarDado(

        dados,

        'Itens na encomenda',

        itens.length

    );

    const aviso = campo('avisoStatus');

    aviso.hidden = true;

    if (encomenda.status === 'Cancelado') {

        aviso.textContent =

            'ENCOMENDA CANCELADA — NÃO PRODUZIR';

        aviso.className =

            'aviso-status aviso-cancelado';

        aviso.hidden = false;

    } else if (encomenda.status === 'Pendente') {

        aviso.textContent =

            'ENCOMENDA PENDENTE — AGUARDE A CONFIRMAÇÃO';

        aviso.className =

            'aviso-status aviso-pendente';

        aviso.hidden = false;

    } else if (encomenda.status === 'Entregue') {

        aviso.textContent =

            'ENCOMENDA JÁ ENTREGUE';

        aviso.className =

            'aviso-status aviso-entregue';

        aviso.hidden = false;

    } else if (encomenda.status === 'Pronto') {

        aviso.textContent =

            'ENCOMENDA PRONTA — AGUARDANDO ENTREGA';

        aviso.className =

            'aviso-status aviso-entregue';

        aviso.hidden = false;

    }

    exibirProdutos();

    campo('dataEmissao').textContent =

        'Emitido em: ' +

        new Date().toLocaleString('pt-BR', {

            timeZone: 'America/Belem'

        });

}

// ========================================
// CARREGAR FICHA
// ========================================

async function carregarProducao() {

    campo('imprimir').disabled = true;

    campo('fichaProducao').hidden = true;

    if (!Number.isSafeInteger(id) || id <= 0) {

        mostrarMensagem(

            'Encomenda inválida.',

            true

        );

        return;

    }

    try {

        mostrarMensagem(

            'Carregando ficha de produção...'

        );

        encomenda = await consultar(

            `/api/encomendas/${id}`

        );

        validarEncomenda();

        exibirFicha();

        campo('fichaProducao').hidden = false;

        mostrarMensagem('');

        campo('imprimir').disabled =

            encomenda.status === 'Cancelado';

    } catch (erro) {

        encomenda = null;

        itens = [];

        mostrarMensagem(erro.message, true);

    }

}

// ========================================
// EVENTOS
// ========================================

campo('voltar').addEventListener('click', () => {

    window.location.href = '/encomendas.html';

});

campo('imprimir').addEventListener('click', () => {

    if (

        !encomenda ||

        !itens.length ||

        encomenda.status === 'Cancelado'

    ) {

        return;

    }

    window.print();

});

// ========================================
// INICIALIZAR
// ========================================

carregarProducao();
