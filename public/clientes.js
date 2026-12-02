const API = '/api/clientes';

let clientes = [];

const form = document.getElementById('formCliente');
const tabela = document.getElementById('tabelaClientes');
const pesquisa = document.getElementById('pesquisaCliente');
const mensagem = document.getElementById('mensagemCliente');
const botaoSalvar = document.getElementById('salvarCliente');

function campo(id) {
    return document.getElementById(id);
}

// Comunicação com o servidor
async function requisicao(rota = '', opcoes = {}) {

    const resposta = await fetch(API + rota, opcoes);

    const dados = await resposta.json();

    if (!resposta.ok) {
        throw new Error(
            dados.erro || 'Erro na comunicação com o servidor'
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

// Carregar clientes do banco
async function carregarClientes() {

    const mensagemLista = campo('mensagemLista');

    try {

        clientes = await requisicao();

        filtrarClientes();

        mensagemLista.textContent = '';

    } catch (erro) {

        mensagemLista.textContent = erro.message;
        mensagemLista.style.color = '#b91c1c';

    }
}

// Criar células da tabela
function criarCelula(linha, texto) {

    const celula = linha.insertCell();

    celula.textContent = texto;
}

// Exibir clientes
function exibirClientes(lista) {

    tabela.replaceChildren();

    campo('totalClientes').textContent =
        `${lista.length} cliente(s) encontrado(s)`;

    if (lista.length === 0) {

        const linha = tabela.insertRow();
        const celula = linha.insertCell();

        celula.colSpan = 4;
        celula.textContent = 'Nenhum cliente encontrado.';

        return;
    }

    lista.forEach(cliente => {

        const linha = tabela.insertRow();

        criarCelula(
            linha,
            '#' + String(cliente.id).padStart(3, '0')
        );

        criarCelula(linha, cliente.nome);
        criarCelula(linha, cliente.telefone);

        const acoes = linha.insertCell();

        const botao = document.createElement('button');

        botao.type = 'button';
        botao.className = 'btn-editar';
        botao.textContent = 'Editar';

        botao.addEventListener('click', () => {
            editarCliente(cliente);
        });

        acoes.appendChild(botao);
        // Botão de exclusão
const botaoExcluir = document.createElement('button');

botaoExcluir.type = 'button';
botaoExcluir.className = 'btn-excluir';
botaoExcluir.textContent = 'Excluir';

botaoExcluir.addEventListener('click', () => {
    excluirCliente(cliente, botaoExcluir);
});

acoes.appendChild(botaoExcluir);

    });
}

// Normalizar textos para pesquisa
function normalizar(texto) {

    return String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

// Pesquisar clientes
function filtrarClientes() {

    const termo = normalizar(pesquisa.value.trim());

    const numeros = termo.replace(/\D/g, '');

    const resultado = clientes.filter(cliente => {

        const nome = normalizar(cliente.nome);

        const telefone = String(cliente.telefone || '')
            .replace(/\D/g, '');

        return nome.includes(termo) ||
            (numeros.length > 0 &&
             telefone.includes(numeros));

    });

    exibirClientes(resultado);
}

pesquisa.addEventListener('input', filtrarClientes);

// Formatar telefone automaticamente
campo('telefone').addEventListener('input', evento => {

    let numero = evento.target.value
        .replace(/\D/g, '')
        .slice(0, 11);

    if (numero.length > 10) {

        numero = numero.replace(
            /^(\d{2})(\d{5})(\d{4})$/,
            '($1) $2-$3'
        );

    } else if (numero.length > 6) {

        numero = numero.replace(
            /^(\d{2})(\d{4})(\d{1,4})$/,
            '($1) $2-$3'
        );

    } else if (numero.length > 2) {

        numero = numero.replace(
            /^(\d{2})(\d+)$/,
            '($1) $2'
        );

    }

    evento.target.value = numero;
});

// Preparar edição
function editarCliente(cliente) {

    campo('clienteId').value = cliente.id;
    campo('nome').value = cliente.nome;
    campo('telefone').value = cliente.telefone;

    campo('tituloFormulario').textContent =
        'Editar cliente';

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

    campo('clienteId').value = '';

    campo('tituloFormulario').textContent =
        'Cadastrar cliente';

    botaoSalvar.textContent = 'Salvar cliente';

    campo('cancelarEdicao').hidden = true;
}

campo('cancelarEdicao').addEventListener('click', () => {

    limparFormulario();
    mensagem.textContent = '';

});

// Cadastrar ou atualizar cliente
form.addEventListener('submit', async evento => {

    evento.preventDefault();

    const id = campo('clienteId').value;

    const cliente = {
        nome: campo('nome').value.trim(),
        telefone: campo('telefone').value
            .replace(/\D/g, '')
    };

    if (
        !cliente.nome ||
        ![10, 11].includes(cliente.telefone.length)
    ) {

        exibirMensagem(
            'Informe um nome e telefone válido com DDD.',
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

            body: JSON.stringify(cliente)

        });

        limparFormulario();

        exibirMensagem(
            id
                ? 'Cliente atualizado com sucesso!'
                : 'Cliente cadastrado com sucesso!'
        );

        await carregarClientes();

    } catch (erro) {

        exibirMensagem(erro.message, true);

    } finally {

        botaoSalvar.disabled = false;

        botaoSalvar.textContent =
            campo('clienteId').value
                ? 'Salvar alterações'
                : 'Salvar cliente';

    }

});
// Excluir cliente
async function excluirCliente(cliente, botaoExcluir) {

    const confirmar = window.confirm(
        `Deseja realmente excluir o cliente "${cliente.nome}"?\n\n` +
        'Esta ação não poderá ser desfeita.'
    );

    if (!confirmar) {
        return;
    }

    const mensagemLista = campo('mensagemLista');

    botaoExcluir.disabled = true;
    botaoExcluir.textContent = 'Excluindo...';

    try {

        await requisicao(`/${cliente.id}`, {
            method: 'DELETE'
        });

        // Limpar formulário caso o cliente esteja em edição
        if (
            Number(campo('clienteId').value) ===
            Number(cliente.id)
        ) {
            limparFormulario();
            mensagem.textContent = '';
        }

        await carregarClientes();

        mensagemLista.textContent =
            'Cliente excluído com sucesso!';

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
carregarClientes();
