# FocoWave V1.5

Timer de foco no estilo Pomodoro, com sons de fundo, meta semanal e gráfico de constância. HTML, CSS e JavaScript puros, sem etapa de build.

[![Acesse o projeto online](https://img.shields.io/badge/Acesse_o_projeto_online-000?style=for-the-badge&logo=netlify&logoColor=white)](https://focowaves.netlify.app/)

![Timer do FocoWave com três sons ligados, meta semanal e gráfico de constância](docs/focowave.webp)

## Funcionalidades

- Foco, pausa curta, pausa longa e número de ciclos configuráveis, com início automático opcional.
- Oito sons de fundo, com favoritos. Dá para combinar até três, cada um com seu volume.
- Meta semanal em ciclos ou minutos, sequência de dias, recorde e gráfico das últimas 16 semanas, pela data local.
- Atalhos de teclado e avisos do navegador, só para quem aceitar.
- Interface em português, inglês e espanhol.
- Quatro temas; Floresta e Minimalista exigem login.
- Uso completo pelo teclado.

## Atalhos

| Tecla | Ação |
|---|---|
| Espaço | Iniciar ou pausar |
| R | Reiniciar |
| S | Pular etapa |
| ? | Abrir a ajuda dos atalhos |

Não funcionam durante a digitação e podem ser desligados na própria ajuda.

## Onde ficam os dados

Tudo fica só no navegador, inclusive com login. Nada é sincronizado entre aparelhos.

- **Separados por conta:** histórico, sequência, recorde, meta e favoritos. O visitante tem os próprios.
- **Compartilhados no navegador:** tempos, sons e volumes, tema, idioma, atalhos e o timer em andamento.

O login com Google serve para mostrar nome e foto e liberar os dois temas.

## Regras do progresso

- O ciclo completo conta no dia em que terminou, mesmo com a página fechada.
- Pular um foco registra o tempo já focado, mas não conta como ciclo nem para a sequência.
- Reiniciar descarta a etapa atual.
- A sequência volta a zero depois de um dia inteiro sem ciclo completo.
- A semana começa na segunda-feira.
- O histórico guarda até um ano; o recorde continua salvo depois disso.

## Avisos

A pergunta aparece uma vez, no fim do primeiro foco. Quem recusar pode ativar depois no menu do perfil.

No iPhone e no iPad, o volume é controlado só pelos botões do aparelho; os controles de cada som não têm efeito.

## Como executar

```bash
git clone https://github.com/PatrickCaramico/FocoWave.git
cd FocoWave
python -m http.server 5500
```

Abra `http://localhost:5500`. O login não funciona abrindo o arquivo direto (`file://`).

## Testes

Com Node 20 ou mais novo:

```bash
node --test
```

## Login com Google

A configuração do Firebase já está em `assets/js/script.js`. Ela é pública por natureza e não dá acesso administrativo. Para usar outro projeto, troque o `FIREBASE_CONFIG`, ative o Google em **Authentication** e autorize os domínios.

Se o login falhar, o código do erro aparece no Console do navegador (F12):

| Código | O que fazer no Firebase |
|---|---|
| `auth/unauthorized-domain` | Adicionar o endereço em **Authentication > Configurações > Domínios autorizados** |
| `auth/operation-not-allowed` | Ativar o provedor Google |
| `auth/configuration-not-found` | Concluir a ativação do Authentication e o e-mail de suporte |

Recomendado: restringir a chave de API por domínio no Google Cloud Console.

**Nunca** coloque na pasta do projeto uma chave de conta de serviço (`*-firebase-adminsdk-*.json`). Ela dá acesso administrativo, e a pasta inteira é publicada.

## Estrutura

```text
index.html
assets/
├── css/style.css
├── js/
│   ├── core.js       # tempo, datas, sequência, histórico, metas e sons
│   ├── i18n.js       # textos nos três idiomas
│   └── script.js     # interface, timer e login
├── images/
└── sound/
docs/                 # captura de tela
tests/core.test.js
```

Firebase e Chart.js são baixados só quando usados, em versão fixa e com verificação de integridade (SRI). Sem eles, o timer continua funcionando.

## Autor

**Patrick Souza**: [GitHub](https://github.com/PatrickCaramico) · [LinkedIn](https://www.linkedin.com/in/patrickcaramico/)

## Licença

[MIT](LICENSE)
