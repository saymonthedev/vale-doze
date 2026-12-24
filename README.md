# Vale Doze

Marcador de Truco Paulista para jogar com a turma: grupos, placar ao vivo no celular, histórico e
ranking calculado das partidas de verdade. No ar em **https://vale-doze.vercel.app**.

- **Um marca, todo mundo assiste.** Qualquer pessoa do grupo começa uma partida e cuida do placar dela;
  o resto acompanha cada ponto em tempo real, sem poder mexer. Ninguém precisa estar online para jogar.
- **Duplas no sorteio.** Escolhidos os quatro, o baralho decide quem joga com quem.
- **Feito para o dedo.** Um toque no placar dá a mão para a dupla e a próxima já começa. Seis toques
  seguidos são uma mão de seis; dois toques são duas mãos. Errou a dupla? Um toque conserta.
- **O mão e o pé não se perdem.** A vez de dar as cartas gira a cada mão, inclusive nas correções.
- **Grupos separados.** Convite por link, código ou QR code. Só quem lidera edita o grupo, apaga
  partidas ou o histórico inteiro e, para sair, passa a liderança.
- **Ranking, cartinha e o Mais Pitoco.** Filtros, gráficos, sequências, duplas, a carta de cada jogador
  com as estatísticas dele e a brincadeira com os três últimos.

## Tecnologias

| Camada | O que usa |
| --- | --- |
| Interface | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Base UI |
| Dados | Supabase: PostgreSQL 17, Auth, Realtime, Storage e uma Edge Function |
| Testes | Vitest (regras e banco) e Playwright (vários celulares ao mesmo tempo) |
| Hospedagem | Vercel, em São Paulo, perto do banco |

## Rodar na sua máquina

Precisa do Node 22, 24 ou 26 e do Docker ligado.

```bash
npm install
```

```bash
npm run db:start
```

O comando sobe o Supabase local, aplica as migrações e mostra a URL e a chave *publishable*. Copie
`.env.example` para `.env.local`, preencha com esses dois valores e abra o aplicativo:

```bash
npm run dev
```

## Testes

```bash
npm test
```

Roda as regras do jogo e o banco (permissões, concorrência, estatísticas e tempo real). Precisa do
Supabase local no ar.

```bash
npm run test:e2e
```

Compila o aplicativo e abre vários celulares: cadastro, convite, presença, sorteio, partidas
simultâneas, truco até os doze, queda de internet, encerramento, ranking, partidas apagadas e
permissões. Na primeira vez, instale o navegador com `npx playwright install chromium`.

`npm run lint` e `npm run typecheck` conferem o código.

## Como está organizado

```
src/app            rotas: (entrada) login e cadastro, (app) o que precisa de conta, api o que a Vercel chama
src/components     telas e peças: match, group, stats, charts, profile, avatar, ui
src/lib/match      regras no navegador, linha do tempo e a fila de jogadas da sala
src/lib/live       canais em tempo real: placares e presença
src/lib/stats      ranking, séries dos gráficos, números da carta
src/lib/data       leituras feitas no servidor
supabase           migrações, configuração local e a função de cadastro
tests              unit, backend e e2e
```

## Decisões que vale conhecer

**O placar é a lista de mãos.** Cada partida guarda as mãos em ordem (`A3`, `B1`, `E`...), e placar,
mão, pé e valor da mão em jogo saem dela. Por isso dá para corrigir qualquer mão, a qualquer hora, e
tudo se refaz. A regra mora no PostgreSQL (`supabase/migrations/*_match_engine.sql`); o navegador
repete a mesma conta só para a tela responder na hora, e um teste compara as duas em centenas de
jogadas sorteadas.

**O navegador não manda em nada.** As tabelas só permitem leitura, filtrada por RLS. Toda escrita passa
por funções transacionais que conferem quem é a pessoa, o papel dela no grupo e a versão da partida, o
que impede ponto duplicado e disputa entre aparelhos. Cada lance vira um registro. Depois dos doze, só
quem lidera ou um admin corrige, com motivo, e a correção fica no histórico.

**O ranking não é guardado.** Vitórias, sequências, gráficos e cartas saem na hora das partidas que
existem. Quem lidera pode apagar partidas, e tudo se refaz como se elas nunca tivessem acontecido. Fica
só uma anotação no banco (`private.erased_matches`) de quem apagou e qual era o resultado.

**Login sem e-mail.** A pessoa entra com login e senha, e a turma vê só o apelido e a @tag. O Supabase
Auth guarda apenas o hash da senha. Como não há e-mail, não existe recuperação de senha automática.

**O banco gratuito não dorme.** No plano gratuito, o Supabase pausa o projeto que passa uma semana quase
sem uso, e o aplicativo para junto. O `vercel.json` agenda um pedido a cada três horas para
`/api/banco-ativo`, que faz uma consulta de verdade no banco. Cada chamada aparece no painel da Vercel, em
Observability, Schedules.

**Truco Paulista.** Mão de 1, truco 3, seis, nove e doze; mão de onze com a decisão de jogar ou correr;
mão de ferro no onze a onze; empates de rodada resolvidos pela regra (quem fez a primeira leva).

## Publicar

1. No Supabase, aplique as migrações (`supabase db push`) e publique a função
   (`supabase functions deploy cadastro`).
2. Na Vercel, importe o repositório e defina `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SITE_URL`.
3. Cada envio para a `main` publica uma versão nova.
