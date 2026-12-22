"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findExecutable = findExecutable;
exports.gitBashEnvironment = gitBashEnvironment;
const fs = require("fs");
const path = require("path");
/**
 * Localiza um executável pelas entradas absolutas do PATH.
 *
 * O caminho devolvido é absoluto, para que um `git.exe` ou `php.exe` deixado na
 * pasta de trabalho nunca seja usado. No Windows só `.exe` e `.com` servem:
 * `.cmd` e `.bat` passam pelo cmd.exe, que reinterpreta os argumentos.
 */
function findExecutable(name, env = process.env) {
    const windows = process.platform === 'win32';
    const key = windows ? Object.keys(env).find(item => item.toUpperCase() === 'PATH') : 'PATH';
    const entries = (key ? env[key] || '' : '').split(path.delimiter);
    for (const entry of entries) {
        const directory = windows ? entry.trim().replace(/^"(.*)"$/, '$1') : entry;
        if (!path.isAbsolute(directory))
            continue;
        for (const extension of windows ? ['.exe', '.com'] : ['']) {
            const candidate = path.join(directory, name + extension);
            try {
                if (!fs.statSync(candidate).isFile())
                    continue;
                if (!windows)
                    fs.accessSync(candidate, fs.constants.X_OK);
                return candidate;
            }
            catch {
                // Entrada ausente ou sem permissão: segue para a próxima.
            }
        }
    }
    return undefined;
}
/**
 * PATH com as pastas do Git Bash na frente, na ordem que o próprio Git Bash usa.
 *
 * O CLI do Core chama `bash`, `ssh` e `rsync` pelo nome. Fora do Git Bash, o
 * `bash` do Windows costuma ser o do WSL, que não abre caminhos como `C:/...`.
 * Devolve `undefined` fora do Windows ou quando o Git for Windows não é achado.
 */
function gitBashEnvironment(env = process.env) {
    if (process.platform !== 'win32')
        return undefined;
    const git = findExecutable('git', env);
    if (!git)
        return undefined;
    const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true;
    for (let root = path.dirname(path.dirname(git)); root !== path.dirname(root); root = path.dirname(root)) {
        if (!isFile(path.join(root, 'bin', 'bash.exe')) || !isFile(path.join(root, 'usr', 'bin', 'bash.exe')))
            continue;
        const key = Object.keys(env).find(item => item.toUpperCase() === 'PATH');
        const folders = ['bin', 'mingw64\\bin', 'usr\\bin'].map(folder => path.join(root, folder));
        return { [key]: [...folders, env[key]].join(path.delimiter) };
    }
    return undefined;
}
//# sourceMappingURL=executableLocator.js.map