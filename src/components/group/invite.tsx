'use client'

import { ArrowsClockwiseIcon, CopyIcon, LinkSimpleIcon, QrCodeIcon, ShareNetworkIcon, WhatsappLogoIcon } from '@phosphor-icons/react/dist/ssr'
import { useSyncExternalStore, useState } from 'react'
import { toast } from 'sonner'
import { encode } from 'uqr'
import { Button, buttonClass } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { errorMessage } from '@/lib/errors'
import { siteUrl } from '@/lib/site'
import { createClient } from '@/lib/supabase/client'
import { formatInviteCode } from './join-form'

const noop = () => () => {}

export async function copyText(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(message)
  } catch {
    toast.error('O navegador não deixou copiar. Selecione e copie na mão.')
  }
}

/** O convite do grupo, aberto a todos. Trocar um código que ainda vale é só com o líder. */
export function InviteCard({ groupId, groupName, code: initial, canRenew }: { groupId: string; groupName: string; code: string | null; canRenew: boolean }) {
  const [renewed, setRenewed] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const code = renewed ?? initial
  const link = `${siteUrl}/convite/${code}`
  const message = `Entra no nosso grupo de truco, "${groupName}", no Vale Doze: ${link}`
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === 'function', () => false)

  async function renew() {
    setRenewing(true)
    const { data, error } = await createClient().rpc('renew_invite', { p_group_id: groupId })
    setRenewing(false)
    if (error) {
      toast.error(errorMessage(error))
      return
    }
    setRenewed((data as { code: string }).code)
    setConfirming(false)
    toast.success(code ? 'Código novo pronto. O antigo não funciona mais.' : 'Código novo pronto.')
  }

  if (!code) {
    return (
      <div className="rounded-[20px] bg-ivory p-5 text-ink shadow-card">
        <p className="type-label text-[1.05rem]">O convite deste grupo venceu.</p>
        <Button look="tinta" className="mt-4 w-full" loading={renewing} onClick={renew}>
          Criar código novo
        </Button>
      </div>
    )
  }

  return (
    <div className="rounded-[20px] bg-ivory p-5 text-ink shadow-card">
      <p className="text-[0.95rem] text-ink-soft">Qualquer pessoa do grupo pode convidar. Mande o link ou passe o código:</p>
      <button
        type="button"
        onClick={() => void copyText(formatInviteCode(code), 'Código copiado.')}
        className="mt-1 flex w-full items-center justify-between gap-3 rounded-xl py-1 text-left focus-visible:outline-felt-500"
        aria-label={`Copiar o código ${formatInviteCode(code)}`}
      >
        <span className="type-display text-[2.7rem] tracking-[0.04em]">{formatInviteCode(code)}</span>
        <CopyIcon weight="bold" className="mr-1 shrink-0 text-2xl text-ink-soft" aria-hidden="true" />
      </button>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={buttonClass({ look: 'tinta', className: 'bg-felt-600 shadow-[0_3px_0_var(--color-felt-800)] hover:bg-felt-500' })}>
          <WhatsappLogoIcon weight="fill" className="text-xl" aria-hidden="true" />
          WhatsApp
        </a>
        {canShare ? (
          <Button look="tinta" icon={<ShareNetworkIcon weight="bold" className="text-lg" />} onClick={() => void navigator.share({ title: groupName, text: message }).catch(() => {})}>
            Compartilhar
          </Button>
        ) : (
          <Button look="tinta" icon={<LinkSimpleIcon weight="bold" className="text-lg" />} onClick={() => void copyText(link, 'Link copiado.')}>
            Copiar link
          </Button>
        )}
      </div>
      <div className="mt-3 -mb-1.5 flex flex-wrap items-center justify-between">
        <button type="button" onClick={() => setShowQr(true)} className="flex h-11 items-center gap-2 rounded-lg type-label text-[0.95rem] text-ink-soft hover:text-ink">
          <QrCodeIcon weight="bold" className="text-xl" aria-hidden="true" />
          Mostrar QR code
        </button>
        {canRenew && (
          <button type="button" onClick={() => setConfirming(true)} className="flex h-11 items-center gap-2 rounded-lg type-label text-[0.95rem] text-ink-soft hover:text-ink">
            <ArrowsClockwiseIcon weight="bold" className="text-lg" aria-hidden="true" />
            Trocar código
          </button>
        )}
      </div>

      <Sheet open={showQr} onOpenChange={setShowQr} title="Aponte a câmera" description={`Quem ler este código cai direto no convite de ${groupName}.`}>
        <QrCode text={link} />
        <p className="mt-4 text-center type-display text-[2rem] tracking-[0.04em]">{formatInviteCode(code)}</p>
      </Sheet>
      <Sheet
        open={confirming}
        onOpenChange={setConfirming}
        title="Trocar o código?"
        description="O link e o código atuais param de funcionar. Quem já está no grupo continua."
        footer={
          <>
            <Button look="pano" onClick={() => setConfirming(false)}>
              Deixar como está
            </Button>
            <Button onClick={renew} loading={renewing}>
              Trocar código
            </Button>
          </>
        }
      />
    </div>
  )
}

function QrCode({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: 'M', border: 2 })
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-64 rounded-2xl bg-ivory" shapeRendering="crispEdges" role="img" aria-label="QR code do convite">
      <path d={path} fill="#16201b" />
    </svg>
  )
}
