(() => {

    let ocupado = false;

    function campo(id) {

        return document.getElementById(id);

    }

    // Comunicação com a API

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

        if (resposta.status === 403) {

            window.location.replace('/');

            throw new Error('Acesso não autorizado.');

        }

        const dados = await resposta.json()
            .catch(() => ({}));

        if (!resposta.ok) {

            throw new Error(
                dados.erro || 'Erro na comunicação com o servidor.'
            );

        }

        return dados;

    }

    // Exibir mensagens

    function mensagem(texto, erro = false) {

        const elemento = campo('mensagemConfig');

        elemento.textContent = texto;

        elemento.style.color = erro
            ? '#b91c1c'
            : '#166534';

    }

    // Carregar informações administrativas

    async function carregarConfiguracoes() {

        const dados = await requisicao(
            '/api/configuracoes'
        );

        const registros = dados.registros;

        const producao =
            dados.modo_sistema === 'producao';

        campo('modoSistema').textContent =
            producao ? 'Produção' :
            dados.modo_sistema === 'teste'
                ? 'Teste'
                : 'Desconhecido';

        campo('statusBanco').textContent =
            dados.banco_de_dados;

        campo('totalFuncionarios').textContent =
            registros.funcionarios;

        campo('totalClientes').textContent =
            registros.clientes;

        campo('totalProdutos').textContent =
            registros.produtos;

        campo('totalEncomendas').textContent =
            registros.encomendas;

        campo('totalPagamentos').textContent =
            registros.pagamentos;

        campo('totalHistorico').textContent =
            registros.historico;

        campo('btnLimpar').disabled = true;

        campo('btnProducao').disabled = true;

        campo('avisoLimpeza').textContent =
            producao
                ? 'Limpeza bloqueada em modo de produção.'
                : 'Função aguardando validação de segurança.';

        campo('btnBackup').disabled = ocupado;

    }

    // Realizar backup

    async function realizarBackup() {

        if (ocupado) return;

        const confirmar = window.confirm(
            'Deseja realizar um backup do sistema?'
        );

        if (!confirmar) return;

        ocupado = true;

        const botao = campo('btnBackup');

        botao.disabled = true;

        botao.textContent = 'Realizando backup...';

        mensagem('Aguarde a conclusão do backup.');

        try {

            const dados = await requisicao(
                '/api/configuracoes/backup',
                {
                    method: 'POST'
                }
            );

            mensagem(dados.mensagem);

            try {

                await carregarConfiguracoes();

            } catch (erro) {

                mensagem(
                    'Backup informado como concluído. ' +
                    'Não foi possível atualizar os indicadores.',
                    true
                );

            }

        } catch (erro) {

            mensagem(erro.message, true);

        } finally {

            ocupado = false;

            botao.disabled = false;

            botao.textContent = 'Realizar backup';

        }

    }

    // Verificar acesso administrativo

    async function inicializar() {

        try {

            const sessao = await requisicao(
                '/api/auth/sessao'
            );

            if (
                sessao.usuario?.perfil !== 'Administrador'
            ) {

                window.location.replace('/');

                return;

            }

            await carregarConfiguracoes();

            campo('painelAdmin').hidden = false;

        } catch (erro) {

            console.error(erro);

            alert(
                'Não foi possível carregar as configurações: ' +
                erro.message
            );

            window.location.replace('/');

        }

    }

    campo('btnBackup').addEventListener(
        'click',
        realizarBackup
    );

    inicializar();

})();