
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync, backup } = require('node:sqlite');
const cron = require('node-cron');

const db = require('../database/database');
const { validarBanco } = require('./integridade');

// ========================================
// CONFIGURAÇÕES
// ========================================

const PASTA_BACKUPS = path.join(
    __dirname,
    '..',
    'backups'
);

const FUSO_HORARIO = 'America/Belem';
const RETENCAO_DIAS = 30;

let backupEmAndamento = false;
let agendamento = null;

// ========================================
// DATA LOCAL
// ========================================

function obterDataLocal() {

    const partes = new Intl.DateTimeFormat(
        'pt-BR',
        {
            timeZone: FUSO_HORARIO,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }
    ).formatToParts(new Date());

    const obter = tipo =>
        partes.find(p => p.type === tipo)?.value;

    return `${obter('year')}-${obter('month')}-${obter('day')}`;

}

// ========================================
// HORÁRIO LOCAL
// ========================================

function obterHorarioLocal() {

    return new Intl.DateTimeFormat(
        'pt-BR',
        {
            timeZone: FUSO_HORARIO,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        }
    ).format(new Date()).replace(/:/g, '-');

}

// ========================================
// PASTA DE BACKUPS
// ========================================

function criarPastaBackups() {

    fs.mkdirSync(PASTA_BACKUPS, {
        recursive: true
    });

}

// ========================================
// VERIFICAR BACKUP
// ========================================

function verificarIntegridade(caminhoArquivo) {

    let copia;

    try {

        copia = new DatabaseSync(
            caminhoArquivo,
            {
                readOnly: true
            }
        );

        validarBanco(copia);

        return true;

    } catch (erro) {

        console.error(
            '[BACKUP] Validação:',
            erro.message
        );

        return false;

    } finally {

        if (copia) {
            copia.close();
        }

    }

}

// ========================================
// REMOVER BACKUPS ANTIGOS
// ========================================

function removerBackupsAntigos() {

    const limite = Date.now() -
        RETENCAO_DIAS * 24 * 60 * 60 * 1000;

    const arquivos = fs.readdirSync(PASTA_BACKUPS);

    for (const arquivo of arquivos) {

        const padrao =
            /^eldorado-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}(?:-[a-f0-9]{12})?\.db$/;

        if (!padrao.test(arquivo)) continue;

        const caminho = path.join(
            PASTA_BACKUPS,
            arquivo
        );

        const informacoes = fs.lstatSync(caminho);

        if (
            informacoes.isFile() &&
            informacoes.mtimeMs < limite
        ) {

            fs.unlinkSync(caminho);

            console.log(
                `[BACKUP] Backup antigo removido: ${arquivo}`
            );

        }

    }

}

// ========================================
// VERIFICAR BACKUP DO DIA
// ========================================

function existeBackupHoje() {

    criarPastaBackups();

    const prefixo =
        `eldorado-${obterDataLocal()}-`;

    return fs.readdirSync(PASTA_BACKUPS)
        .some(arquivo => {

            if (
                !arquivo.startsWith(prefixo) ||
                !arquivo.endsWith('.db')
            ) {

                return false;

            }

            return verificarIntegridade(
                path.join(PASTA_BACKUPS, arquivo)
            );

        });

}

// ========================================
// REALIZAR BACKUP
// ========================================

async function realizarBackup() {

    if (backupEmAndamento) {

        throw new Error(
            'Já existe um backup em andamento.'
        );

    }

    backupEmAndamento = true;

    let caminhoTemporario;

    try {

        criarPastaBackups();

        const data = obterDataLocal();
        const horario = obterHorarioLocal();

        const identificador = randomUUID()
            .replace(/-/g, '')
            .slice(0, 12);

        const nomeArquivo =
            `eldorado-${data}-${horario}-${identificador}.db`;

        const caminhoFinal = path.join(
            PASTA_BACKUPS,
            nomeArquivo
        );

        caminhoTemporario = path.join(
            PASTA_BACKUPS,
            `${nomeArquivo}.tmp`
        );

        console.log(
            '[BACKUP] Iniciando backup...'
        );

        await backup(db, caminhoTemporario);

        if (!verificarIntegridade(caminhoTemporario)) {

            throw new Error(
                'O backup não passou na validação.'
            );

        }

        fs.renameSync(
            caminhoTemporario,
            caminhoFinal
        );

        const tamanho = fs.statSync(
            caminhoFinal
        ).size;

        console.log(
            '[BACKUP] Backup realizado com sucesso!'
        );

        console.log(
            `[BACKUP] Arquivo: ${nomeArquivo}`
        );

        console.log(
            `[BACKUP] Tamanho: ${(tamanho / 1024).toFixed(2)} KB`
        );

        console.log('[BACKUP] Integridade: OK');
        console.log('[BACKUP] Relacionamentos: OK');
        console.log('[BACKUP] Valores financeiros: OK');
        console.log('[BACKUP] Estrutura de múltiplos itens: OK');

        try {

            removerBackupsAntigos();

        } catch (erro) {

            console.error(
                '[BACKUP] Erro na retenção:',
                erro.message
            );

        }

        return caminhoFinal;

    } catch (erro) {

        if (
            caminhoTemporario &&
            fs.existsSync(caminhoTemporario)
        ) {

            try {

                fs.unlinkSync(caminhoTemporario);

            } catch (erroLimpeza) {

                console.error(
                    '[BACKUP] Erro ao remover arquivo temporário:',
                    erroLimpeza.message
                );

            }

        }

        console.error(
            '[BACKUP] Erro:',
            erro.message
        );

        throw erro;

    } finally {

        backupEmAndamento = false;

    }

}

// ========================================
// BACKUP AUTOMÁTICO
// ========================================

function iniciarBackupAutomatico() {

    if (agendamento) return;

    criarPastaBackups();

    agendamento = cron.schedule(

        '0 12 * * *',

        async () => {

            try {

                await realizarBackup();

            } catch (erro) {

                console.error(
                    '[BACKUP] Falha no backup agendado:',
                    erro.message
                );

            }

        },

        {
            timezone: FUSO_HORARIO
        }

    );

    console.log(
        '[BACKUP] Backup automático configurado.'
    );

    console.log(
        '[BACKUP] Horário: diariamente às 12h.'
    );

    console.log(
        `[BACKUP] Retenção: ${RETENCAO_DIAS} dias.`
    );

    if (!existeBackupHoje()) {

        realizarBackup().catch(erro => {

            console.error(
                '[BACKUP] Falha no backup inicial:',
                erro.message
            );

        });

    } else {

        console.log(
            '[BACKUP] Já existe um backup válido de hoje.'
        );

    }

}

// ========================================
// EXPORTAR
// ========================================

module.exports = {
    realizarBackup,
    iniciarBackupAutomatico,
    verificarIntegridade
};
