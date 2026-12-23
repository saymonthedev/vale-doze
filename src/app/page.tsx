import { SuitIcon } from '@/components/brand/suit'
import { Logo } from '@/components/brand/logo'
import { DemoBoard } from '@/components/match/demo-board'
import { ButtonLink } from '@/components/ui/button'

const HOUSE_RULES = [
  {
    suit: 'copas',
    title: 'Um marca, todo mundo assiste',
    text: 'Quem cria a partida cuida do placar. O grupo acompanha cada ponto na hora, do sofá ou da fila do churrasco.',
  },
  {
    suit: 'espadas',
    title: 'O mão e o pé não se perdem',
    text: 'Marque de um em um ou pelo truco: o aplicativo sabe de quem é a vez de dar as cartas. Errou a dupla? Um toque conserta.',
  },
  {
    suit: 'paus',
    title: 'O grupo inteiro no ranking',
    text: 'Melhor dupla, maior sequência, pior aproveitamento. E, para os três últimos, o Ranking do Mais Pitoco.',
  },
] as const

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
      <header className="flex items-center justify-between">
        <Logo />
        <ButtonLink href="/login" look="liso">
          Entrar
        </ButtonLink>
      </header>

      <main className="flex-1">
        <div className="grid items-center gap-10 pt-10 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20 lg:pb-24">
          <div>
            <h1 className="type-display text-[clamp(3.6rem,15vw,7.4rem)] leading-[0.84]">
              Marque o truco. Guarde a moral.
            </h1>
            <p className="mt-6 max-w-[44ch] text-lg text-fog">
              Placar de Truco Paulista ao vivo no celular, até doze. Terminou a partida, ela vira estatística do seu
              grupo, e ninguém mais discute quem ganha de quem.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/cadastro" size="lg">
                Criar conta grátis
              </ButtonLink>
              <ButtonLink href="/login" size="lg" look="pano">
                Já tenho conta
              </ButtonLink>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3 lg:items-end">
            <DemoBoard />
            <p className="w-full max-w-[29rem] text-center text-sm text-fog">Pode tocar: é o marcador de verdade.</p>
          </div>
        </div>

        <ul className="grid gap-x-10 gap-y-9 border-t border-ivory/12 pt-10 md:grid-cols-3">
          {HOUSE_RULES.map((rule) => (
            <li key={rule.title} className="flex gap-4 md:flex-col">
              <SuitIcon suit={rule.suit} className={rule.suit === 'copas' ? 'size-8 shrink-0 text-copas-light' : 'size-8 shrink-0 text-ivory'} />
              <div>
                <h2 className="type-display text-[1.65rem]">{rule.title}</h2>
                <p className="mt-2 text-fog">{rule.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
