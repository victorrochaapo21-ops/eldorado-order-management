const formulario = document.getElementById('formLogin');

const usuario = document.getElementById('usuario');

const senha = document.getElementById('senha');

const mensagem = document.getElementById('mensagem');

const botaoEntrar = document.getElementById('entrar');

const mostrarSenha = document.getElementById('mostrarSenha');

let autenticando = false;

// Mostrar ou ocultar senha

mostrarSenha.addEventListener('click', () => {

    const visivel = senha.type === 'text';

    senha.type = visivel
        ? 'password'
        : 'text';

    mostrarSenha.textContent = visivel
        ? 'Mostrar'
        : 'Ocultar';

    mostrarSenha.setAttribute(
        'aria-label',
        visivel ? 'Mostrar senha' : 'Ocultar senha'
    );

});

// Exibir mensagens

function mostrarMensagem(texto, tipo) {

    mensagem.textContent = texto;

    mensagem.className = tipo;

}

// Realizar login

formulario.addEventListener('submit', async evento => {

    evento.preventDefault();

    if (autenticando) return;

    autenticando = true;

    botaoEntrar.disabled = true;

    botaoEntrar.textContent = 'Autenticando...';

    mostrarMensagem('', '');

    try {

        const resposta = await fetch('/api/auth/login', {

            method: 'POST',

            credentials: 'same-origin',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({

                usuario: usuario.value.trim(),

                senha: senha.value

            })

        });

        const dados = await resposta.json();

        if (!resposta.ok) {

            throw new Error(
                dados.erro || 'Não foi possível entrar'
            );

        }

        mostrarMensagem(
            'Login realizado com sucesso!',
            'sucesso'
        );

        senha.value = '';

        window.location.replace('/index.html');

    } catch (erro) {

        mostrarMensagem(
            erro.message,
            'erro'
        );

        senha.value = '';

        senha.focus();

    } finally {

        autenticando = false;

        botaoEntrar.disabled = false;

        botaoEntrar.textContent = 'Entrar no sistema';

    }

});

// Verificar se já existe uma sessão ativa

async function verificarSessao() {

    try {

        const resposta = await fetch(
            '/api/auth/sessao',
            {
                credentials: 'same-origin',
                cache: 'no-store'
            }
        );

        if (resposta.ok) {

            window.location.replace('/index.html');

        }

    } catch (erro) {

        console.error(
            'Erro ao verificar sessão:',
            erro
        );

    }

}

verificarSessao();
