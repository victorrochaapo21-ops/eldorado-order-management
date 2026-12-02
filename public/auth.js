// Gerenciamento da sessão do funcionário

let usuarioAutenticado = null;

// Verificar autenticação

async function verificarAutenticacao() {

    try {

        const resposta = await fetch(
            '/api/auth/sessao',
            {
                credentials: 'same-origin',
                cache: 'no-store'
            }
        );

        if (resposta.status === 401) {

            window.location.replace('/login.html');

            return;

        }

        if (!resposta.ok) {

            throw new Error(
                'Erro ao verificar autenticação'
            );

        }

        const dados = await resposta.json();

        usuarioAutenticado = dados.usuario;

        exibirFuncionario();
        aplicarPermissoes();

        document.documentElement.classList.remove(
            'verificando-sessao'
        );

    } catch (erro) {

        console.error(erro);

        alert(
            'Não foi possível verificar sua sessão.'
        );

        window.location.replace('/login.html');

    }

}

// Exibir funcionário na barra lateral

function exibirFuncionario() {

    const sidebar = document.querySelector('.sidebar');

    if (!sidebar || !usuarioAutenticado) return;

    if (document.getElementById('usuarioLogado')) return;

    const container = document.createElement('div');

    container.id = 'usuarioLogado';

    container.className = 'usuario-logado';

    const avatar = document.createElement('div');

    avatar.className = 'usuario-avatar';

    avatar.textContent = usuarioAutenticado.nome
        .split(' ')
        .slice(0, 2)
        .map(nome => nome.charAt(0))
        .join('')
        .toUpperCase();

    const nome = document.createElement('strong');

    nome.textContent = usuarioAutenticado.nome;

    const perfil = document.createElement('span');

    perfil.textContent = usuarioAutenticado.perfil;

    const botao = document.createElement('button');

    botao.type = 'button';

    botao.className = 'btn-logout';

    botao.textContent = 'Sair do sistema';

    botao.addEventListener('click', encerrarSessao);

    container.append(
        avatar,
        nome,
        perfil,
        botao
    );

    sidebar.appendChild(container);

}

// Encerrar sessão

async function encerrarSessao() {

    if (!confirm('Deseja sair do sistema?')) {

        return;

    }

    try {

        const resposta = await fetch(
            '/api/auth/logout',
            {
                method: 'POST',
                credentials: 'same-origin'
            }
        );

        if (!resposta.ok) {

            throw new Error(
                'Erro ao encerrar sessão'
            );

        }

        window.location.replace('/login.html');

    } catch (erro) {

        alert(erro.message);

    }

}

// Verificar sessão ao abrir a página

verificarAutenticacao();

// Verificar sessão periodicamente

setInterval(verificarAutenticacao, 60000);

// Verificar ao retornar para uma página aberta

window.addEventListener('pageshow', evento => {

    if (evento.persisted) {

        verificarAutenticacao();

    }

});
// Aplicar permissões conforme o perfil

function aplicarPermissoes() {

    const administrador =
        usuarioAutenticado?.perfil === 'Administrador';

    document.querySelectorAll('[data-admin]')
        .forEach(elemento => {

            elemento.hidden = !administrador;

        });

}