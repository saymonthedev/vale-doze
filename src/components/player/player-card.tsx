'use client'

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Button, ButtonLink } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { plural } from '@/lib/format'
import { TIERS, buildCard } from '@/lib/stats/card'
import { createClient } from '@/lib/supabase/client'
import type { Player, PlayerProfile } from '@/lib/types'
import { CardStage } from './card-stage'
import { Cartinha, CartinhaBack } from './cartinha'

type Open = (player: Player, groupId?: string) => void
const PlayerCardContext = createContext<Open | null>(null)

/** Abre a cartinha de qualquer jogador, de qualquer lugar do aplicativo. */
export function PlayerCardProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<{ player: Player; groupId?: string; key: number } | null>(null)
  const [visible, setVisible] = useState(false)
  const openings = useRef(0)

  const open = useCallback<Open>((player, groupId) => {
    setTarget({ player, groupId, key: ++openings.current })
    setVisible(true)
  }, [])

  return (
    <PlayerCardContext value={open}>
      {children}
      <Sheet open={visible} onOpenChange={setVisible} title={target?.player.display_name ?? 'Jogador'} description={target && `@${target.player.tag}`}>
        {target && <PlayerCardContent key={target.key} player={target.player} groupId={target.groupId} onLeave={() => setVisible(false)} />}
      </Sheet>
    </PlayerCardContext>
  )
}

export function usePlayerCard() {
  const open = use(PlayerCardContext)
  if (!open) throw new Error('usePlayerCard precisa do PlayerCardProvider.')
  return open
}

export function PlayerButton({ player, groupId, className, children, ...props }: Omit<ComponentProps<'button'>, 'onClick' | 'type'> & { player: Player; groupId?: string }) {
  const open = usePlayerCard()
  return (
    <button type="button" onClick={() => open(player, groupId)} className={cn('rounded-xl text-left', className)} {...props}>
      {/* Completa o que está escrito dentro: "Ver a carta de" Zé Bigode, @ze_bigode, online. */}
      <span className="sr-only">Ver a carta de </span>
      {children}
    </button>
  )
}

function PlayerCardContent({ player, groupId, onLeave }: { player: Player; groupId?: string; onLeave: () => void }) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [scope, setScope] = useState(groupId ?? 'geral')
  const [attempt, setAttempt] = useState(0)

  // A busca começa junto com a abertura e recomeça se a pessoa pedir de novo.
  useEffect(() => {
    let watching = true
    void createClient()
      .rpc('player_profile', { p_tag: player.tag })
      .then(({ data, error }) => {
        if (!watching) return
        if (error) setFailure(errorMessage(error, 'Não deu para abrir a carta. Tente de novo.'))
        else if (!data) setFailure('Essa pessoa não está mais em nenhum grupo seu.')
        else setProfile(data as unknown as PlayerProfile)
      })
    return () => {
      watching = false
    }
  }, [player.tag, attempt])

  const played = useMemo(() => profile?.groups.filter((entry) => entry.stats) ?? [], [profile])
  const current = scope === 'geral' ? null : played.find((entry) => entry.group.id === scope)
  const card = buildCard(current ? current.stats : (profile?.overall ?? null))

  if (failure) {
    return (
      <div className="grid gap-4 pb-2">
        <Notice>{failure}</Notice>
        <Button
          look="pano"
          onClick={() => {
            setFailure(null)
            setAttempt((value) => value + 1)
          }}
        >
          Tentar de novo
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-5 pb-1">
      {played.length > 1 && (
        <Segmented
          label="De onde vêm os números"
          scroll
          value={current ? scope : 'geral'}
          onChange={setScope}
          options={[{ value: 'geral', label: 'Geral' }, ...played.map(({ group }) => ({ value: group.id, label: group.name }))]}
        />
      )}
      {profile ? (
        <CardStage key={current?.group.id ?? 'geral'} className="w-[min(72vw,17rem)]">
          <Cartinha player={profile.player} card={card} group={current?.group} />
        </CardStage>
      ) : (
        <div className="w-[min(72vw,17rem)]" role="status">
          <CartinhaBack />
          <span className="sr-only">Abrindo a carta</span>
        </div>
      )}

      <div className="min-h-12 text-center text-[0.95rem] text-fog">
        {profile && (
          <>
            <p>
              {card
                ? card.matchesToRank > 0
                  ? `Café com leite: faltam ${plural(card.matchesToRank, 'partida', 'partidas')} para a carta ganhar naipe.`
                  : `Carta ${TIERS[card.tier].label}, com ${plural((current?.stats ?? profile.overall)!.matches, 'partida', 'partidas')}.`
                : 'Ainda não terminou nenhuma partida.'}
            </p>
            <Versus profile={profile} />
          </>
        )}
      </div>
      <ButtonLink href={`/perfil/${player.tag}`} look="pano" className="w-full" onClick={onLeave}>
        Ver perfil completo
      </ButtonLink>
    </div>
  )
}

function rivalry(mine: number, theirs: number, name: string) {
  if (mine === theirs) return `${mine} a ${theirs}, tudo igual`
  return mine > theirs ? `${mine} a ${theirs} para você` : `${theirs} a ${mine} para ${name}`
}

export function Versus({ profile }: { profile: PlayerProfile }) {
  if (!profile.versus) return null
  const { against, together } = profile.versus
  const lines = [
    against.matches > 0 && `Contra você: ${rivalry(against.wins, against.matches - against.wins, profile.player.display_name)}.`,
    together.matches > 0 && `Como dupla: ${plural(together.wins, 'vitória', 'vitórias')} em ${plural(together.matches, 'partida', 'partidas')}.`,
  ].filter(Boolean)
  if (lines.length === 0) return null
  return <p className="mt-1">{lines.join(' ')}</p>
}
