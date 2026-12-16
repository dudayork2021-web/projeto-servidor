const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    try {
        const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
        resposta.writeHead(status, { "Content-Type": tipo });
        resposta.end(conteudo);
    } catch (erro) {
        console.error(erro.message);
        resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        resposta.end("Erro interno do servidor");
    }
}


function carregarAlunos() {
    const texto = fs.readFileSync(path.join(
        __dirname, "dados", "alunos.json"
    ), "utf-8");
    return JSON.parse(texto);
}

function autenticar(matricula, senha) {
    const alunos = carregarAlunos();
    for (let i = 0; i < alunos.length; i++) {
        const aluno = alunos[i];
        if (aluno.matricula === matricula &&
            aluno.senha === senha) {
            return aluno;
        }
    }
    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(aluno) {
    let linhas = "";
    let totalSeries = 0;
    let totalFaltas = 0;
    const treinos = aluno.treinos;

    for (let i = 0; i < treinos.length; i++) {
        const treino = treinos[i];
        totalSeries += parseInt(treino.series);
        totalFaltas += parseInt(treino.faltas);
        let classe = "ok";
        if (totalFaltas > 0) {
            classe = "alerta";
        }
        linhas += `
            <tr>
                <td>${escaparHTML(treino.treino)}</td>
                <td>${escaparHTML(treino.exercicio)}</td>
                <td>${escaparHTML(treino.series)}</td>
                <td>${escaparHTML(treino.peso)}</td>
                <td>${escaparHTML(treino.faltas)}</td>
            </tr>`;
    }

    let html = fs.readFileSync(
        path.join(__dirname, "paginas", "portal.html"), "utf-8"
    );
    html = html.replace("{{NOME}}", () => escaparHTML(aluno.nome));
    html = html.replace("{{MATRICULA}}", () => escaparHTML(aluno.matricula));
    html = html.replace("{{PLANO}}", () => escaparHTML(aluno.plano));
    html = html.replace("{{OBJETIVO}}", () => escaparHTML(aluno.objetivo));
    html = html.replace("{{TOTAL_TREINOS}}", treinos.length);
    html = html.replace("{{TOTAL_SERIES}}", totalSeries);
    html = html.replace("{{TOTAL_FALTAS}}", totalFaltas);
    html = html.replace("{{TABELA}}", () => linhas);
    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", function (parte) {
        dados += parte;
    });
    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");
            const aluno = autenticar(matricula, senha);
            resposta.setHeader("Cache-Control", "no-store");
            if (aluno === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "paginas/erro.html",
                    "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + aluno.matricula);
                const html = gerarPortal(aluno);
                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });
                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor" + erro.message);
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if(requisicao.url.includes("alunos.json")) {
        resposta.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        resposta.end("Acesso negado");
        return;
    }
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    } else if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");
