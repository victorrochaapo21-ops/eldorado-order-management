const API = '/api/produtos';

let produtos = [];

const form = document.getElementById('formProduto');
const tabela = document.getElementById('tabelaProdutos');
const pesquisa = document.getElementById('pesquisaProduto');
const mensagem = document.getElementById('mensagemProduto');
const botaoSalvar = document.getElementById('salvarProduto');

function campo(id) {
    return document.getElementById(id);
}

// Formatar dinheiro
function formatarMoeda(valor) {

    return Number(valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });

}

// Comunicação com a API
async function requisicao(rota = '', opcoes = {}) {

    const resposta = await fetch(API + rota, opcoes);

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(
            dados.erro || `Erro na API (${resposta.status})`
        );

    }

    return dados;
}

// Exibir mensagens
function exibirMensagem(texto, erro = false) {

    mensagem.textContent = texto;

    mensagem.style.color = erro
        ? '#b91c1c'
        : '#166534';

}

// Carregar produtos
async function carregarProdutos() {

    try {

        produtos = await requisicao();

        filtrarProdutos();

        campo('mensagemLista').textContent = '';

    } catch (erro) {

        campo('mensagemLista').textContent = erro.message;
        campo('mensagemLista').style.color = '#b91c1c';

    }

}

// Criar células da tabela
function criarCelula(linha, texto, classe = '') {

    const celula = linha.insertCell();

    celula.textContent = texto;

    if (classe) {
        celula.className = classe;
    }

    return celula;

}

// Exibir produtos
function exibirProdutos(lista) {

    tabela.replaceChildren();

    campo('totalProdutos').textContent =
        `${lista.length} produto(s) encontrado(s)`;

    if (lista.length === 0) {

        const linha = tabela.insertRow();
        const celula = linha.insertCell();

        celula.colSpan = 5;
        celula.textContent = 'Nenhum produto encontrado.';

        return;

    }

    lista.forEach(produto => {

        const linha = tabela.insertRow();

        criarCelula(
            linha,
            '#' + String(produto.id).padStart(3, '0')
        );

        criarCelula(linha, produto.nome);

        const celulaCategoria = linha.insertCell();
        const categoria = document.createElement('span');

        categoria.className = 'categoria-produto';
        categoria.textContent = produto.categoria;

        celulaCategoria.appendChild(categoria);

        criarCelula(
            linha,
            formatarMoeda(produto.preco),
            'preco-produto'
        );

        const acoes = linha.insertCell();

        const botao = document.createElement('button');

        botao.type = 'button';
        botao.className = 'btn-editar';
        botao.textContent = 'Editar';

        botao.addEventListener('click', () => {
            editarProduto(produto);
        });

        acoes.appendChild(botao);
        // Botão de exclusão
const botaoExcluir = document.createElement('button');

botaoExcluir.type = 'button';
botaoExcluir.className = 'btn-excluir';
botaoExcluir.textContent = 'Excluir';

botaoExcluir.addEventListener('click', () => {
    excluirProduto(produto, botaoExcluir);
});

acoes.appendChild(botaoExcluir);

    });

}

// Normalizar pesquisa
function normalizar(texto) {

    return String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

}

// Pesquisar produtos
function filtrarProdutos() {

    const termo = normalizar(pesquisa.value.trim());

    const resultado = produtos.filter(produto => {

        return normalizar(produto.nome).includes(termo) ||
            normalizar(produto.categoria).includes(termo);

    });

    exibirProdutos(resultado);

}

pesquisa.addEventListener('input', filtrarProdutos);

// Editar produto
function editarProduto(produto) {

    campo('produtoId').value = produto.id;
    campo('nome').value = produto.nome;
    campo('categoria').value = produto.categoria;
    campo('preco').value = produto.preco;

    campo('tituloFormulario').textContent =
        'Editar produto';

    botaoSalvar.textContent = 'Salvar alterações';

    campo('cancelarEdicao').hidden = false;

    mensagem.textContent = '';

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });

    campo('nome').focus();

}

// Limpar formulário
function limparFormulario() {

    form.reset();

    campo('produtoId').value = '';

    campo('tituloFormulario').textContent =
        'Cadastrar produto';

    botaoSalvar.textContent = 'Salvar produto';

    campo('cancelarEdicao').hidden = true;

}

// Cancelar edição
campo('cancelarEdicao').addEventListener('click', () => {

    limparFormulario();

    mensagem.textContent = '';

});

// Salvar produto
form.addEventListener('submit', async evento => {

    evento.preventDefault();

    const id = campo('produtoId').value;

    const produto = {

        nome: campo('nome').value.trim(),

        categoria: campo('categoria').value.trim(),

        preco: Number(campo('preco').value)

    };

    if (
        !produto.nome ||
        !produto.categoria ||
        !Number.isFinite(produto.preco) ||
        produto.preco <= 0
    ) {

        exibirMensagem(
            'Preencha todos os campos corretamente.',
            true
        );

        return;

    }

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = 'Salvando...';

    try {

        await requisicao(id ? `/${id}` : '', {

            method: id ? 'PUT' : 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify(produto)

        });

        limparFormulario();

        exibirMensagem(
            id
                ? 'Produto atualizado com sucesso!'
                : 'Produto cadastrado com sucesso!'
        );

        await carregarProdutos();

    } catch (erro) {

        exibirMensagem(erro.message, true);

    } finally {

        botaoSalvar.disabled = false;

        botaoSalvar.textContent =
            campo('produtoId').value
                ? 'Salvar alterações'
                : 'Salvar produto';

    }

});
// Excluir produto
async function excluirProduto(produto, botaoExcluir) {

    const confirmar = window.confirm(
        `Deseja realmente excluir o produto "${produto.nome}"?\n\n` +
        'Esta ação não poderá ser desfeita.'
    );

    if (!confirmar) {
        return;
    }

    const mensagemLista = campo('mensagemLista');

    botaoExcluir.disabled = true;
    botaoExcluir.textContent = 'Excluindo...';

    try {

        await requisicao(`/${produto.id}`, {
            method: 'DELETE'
        });

        // Limpar formulário caso o produto esteja em edição
        if (
            Number(campo('produtoId').value) ===
            Number(produto.id)
        ) {
            limparFormulario();
            mensagem.textContent = '';
        }

        await carregarProdutos();

        mensagemLista.textContent =
            'Produto excluído com sucesso!';

        mensagemLista.style.color = '#166534';

    } catch (erro) {

        mensagemLista.textContent = erro.message;
        mensagemLista.style.color = '#b91c1c';

    } finally {

        botaoExcluir.disabled = false;
        botaoExcluir.textContent = 'Excluir';

    }

}

// Inicializar página
carregarProdutos();
