# Resenha Royale: o site

Tudo que o jogo precisa está nesta pasta: o jogo (`public/`), o servidor de contas, amigos, Top, ranqueada e partidas online (`servidor/`) e a configuração (`wrangler.jsonc`). Roda no plano grátis da Cloudflare.

## Colocar no ar pelo celular

1. Crie uma conta grátis em **github.com** e outra em **cloudflare.com**.
2. No GitHub, crie um repositório **público** chamado `resenha-royale` e envie esta pasta para ele. (Se você ligar o GitHub ao Claude, ele envia para você.)
3. Abra este link, trocando `SEU_USUARIO`:
   `https://deploy.workers.cloudflare.com/?url=https://github.com/SEU_USUARIO/resenha-royale`
4. Confirme. Em uns 2 minutos o jogo fica em `https://resenha-royale.SUA-CONTA.workers.dev`.

Toda mudança enviada ao GitHub atualiza o site sozinha.

## Colocar no ar pelo computador

Com o Node instalado, dentro desta pasta:

```
npm install
npx wrangler login
npx wrangler deploy
```

## Ligar os botões Google, Epic Games e Discord

Conta com nick e senha já funciona sem fazer nada. Os botões acendem sozinhos quando você colocar as chaves, que só o dono do site pode criar. Em todos, o endereço de volta é o do seu site mais o caminho da tabela.

| Botão | Onde criar | Endereço de volta | Nomes das chaves |
| --- | --- | --- | --- |
| Google | console.cloud.google.com → Credenciais → ID do cliente OAuth (Aplicativo da Web) | `/api/volta/google` | `GOOGLE_ID`, `GOOGLE_CHAVE` |
| Epic Games | dev.epicgames.com → seu produto → Epic Account Services | `/api/volta/epic` | `EPIC_ID`, `EPIC_CHAVE` |
| Discord | discord.com/developers → New Application → OAuth2 | `/api/volta/discord` | `DISCORD_ID`, `DISCORD_CHAVE` |

Na Cloudflare: Workers → `resenha-royale` → Settings → Variables and Secrets → adicione as duas chaves como *Secret*. A Epic revisa o aplicativo antes de liberar para outras pessoas; até lá, só você consegue entrar por ela.

O Google pede um link de privacidade: use `https://SEU-SITE/privacidade.html`.

## Virar o ADM do jogo

1. Crie sua conta com nick e senha dentro do jogo.
2. Na Cloudflare: Workers → `resenha-royale` → Settings → Variables and Secrets → Add. Tipo **Secret**, nome `ADM_CHAVE`, e no valor uma senha inventada por você, com 10 ou mais letras e números. Salve com **Deploy**.
3. No jogo: Conta → **Sou o dono do jogo** → digite essa mesma senha.

Só uma conta é ADM por vez. Não conte a chave para ninguém. Se ela vazar, troque o valor na Cloudflare: o ADM antigo perde o acesso na hora e você entra com a nova.

## Quanto aguenta de graça

O plano grátis da Cloudflare dá perto de 150 partidas online de 10 minutos por dia, somando os jogadores (uma partida com 5 pessoas gasta como 5). Treino e partida sem internet não gastam nada. Se o limite do dia acabar, o online volta às 21h de Brasília e, até lá, o jogo segue contra bots. No plano pago, a partir de US$ 5 por mês, não há essa parada: o que passar do incluído é cobrado à parte.

## Ajustes fáceis

- Preços, prêmios e pontos de ranque: `public/src/regras.js` (vale para o jogo e para o servidor).
- Tempo de espera da fila: variável `ESPERA`, em segundos (padrão 11).
