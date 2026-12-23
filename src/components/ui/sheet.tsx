'use client'

import { Drawer } from '@base-ui/react/drawer'
import { XIcon } from '@phosphor-icons/react/dist/ssr'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** A folha continua montada depois de fechar: a cada abertura, o que ela guarda recomeça. */
export function useFreshStart(open: boolean, reset: () => void) {
  const [seen, setSeen] = useState(open)
  if (open === seen) return
  setSeen(open)
  if (open) reset()
}

/** Folha que sobe de baixo no celular (dá para arrastar e fechar) e abre ao centro no computador. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide = false,
  dismissible = true,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  wide?: boolean
  dismissible?: boolean
}) {
  // As telas visitadas continuam montadas, escondidas: sem isto, voltar a elas reabriria a
  // folha. A âncora separa os dois casos: se saiu do documento, a tela foi embora de vez.
  const anchor = useRef<HTMLSpanElement>(null)
  const change = useRef(onOpenChange)
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined)
  useLayoutEffect(() => {
    change.current = onOpenChange
  })
  useLayoutEffect(() => {
    clearTimeout(leaving.current)
    const node = anchor.current
    return () => {
      leaving.current = setTimeout(() => node?.isConnected && change.current(false))
    }
  }, [])

  return (
    <>
      <span ref={anchor} hidden />
      <Drawer.Root open={open} onOpenChange={(next) => (dismissible || next) && onOpenChange(next)}>
        <Drawer.VirtualKeyboardProvider>
          <Drawer.Portal>
            <Drawer.Backdrop className="folheto-fundo" />
            <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
              <Drawer.Popup
                className={cn(
                  'folheto relative flex max-h-[min(92dvh,56rem)] w-full flex-col overflow-hidden rounded-t-[22px] bg-felt-800 text-ivory shadow-[0_-20px_60px_-20px_rgb(0_0_0/.8),inset_0_1px_0_rgb(251_247_236/.16)] outline-none sm:rounded-[22px]',
                  wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
                )}
              >
                <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ivory/25 sm:hidden" aria-hidden="true" />
                <header className="flex shrink-0 items-start gap-3 px-5 pt-3 pb-1 sm:pt-5">
                  <div className="min-w-0 flex-1 pt-1.5">
                    <Drawer.Title className="type-display text-[1.75rem]">{title}</Drawer.Title>
                    {description && <Drawer.Description className="mt-2 text-[0.95rem] text-fog">{description}</Drawer.Description>}
                  </div>
                  {dismissible && (
                    <Drawer.Close aria-label="Fechar" className="-mr-2 inline-grid size-11 shrink-0 place-items-center rounded-full text-xl text-fog transition-colors hover:bg-ivory/8 hover:text-ivory">
                      <XIcon weight="bold" />
                    </Drawer.Close>
                  )}
                </header>
                <Drawer.Content className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3', footer ? 'pb-4' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]')}>
                  {children}
                </Drawer.Content>
                {footer && (
                  <footer className="flex shrink-0 flex-wrap gap-2.5 px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom)+var(--drawer-keyboard-inset,0px))] *:flex-1">{footer}</footer>
                )}
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.VirtualKeyboardProvider>
      </Drawer.Root>
    </>
  )
}
