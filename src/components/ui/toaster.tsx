'use client'

import { Toaster as Sonner } from 'sonner'

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset={{ top: 'calc(env(safe-area-inset-top) + 14px)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 10px)', left: 12, right: 12 }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-[14px] bg-ivory px-4 py-3 text-ink shadow-[0_2px_0_#cfc2a5,0_18px_40px_-12px_rgb(0_0_0/.8)] sm:w-[22rem]',
          title: 'type-label text-[0.95rem] leading-snug',
          description: 'text-sm text-ink-soft leading-snug mt-0.5',
          content: 'min-w-0 flex-1',
          icon: 'shrink-0 [&_svg]:size-5',
          error: 'shadow-[inset_5px_0_0_#d23428,0_2px_0_#cfc2a5,0_18px_40px_-12px_rgb(0_0_0/.8)]',
          success: 'shadow-[inset_5px_0_0_#2a7359,0_2px_0_#cfc2a5,0_18px_40px_-12px_rgb(0_0_0/.8)]',
          actionButton: 'shrink-0 rounded-[10px] bg-ink px-3.5 h-9 type-label text-sm text-ivory',
          cancelButton: 'shrink-0 rounded-[10px] px-3 h-9 type-label text-sm text-ink-soft',
        },
      }}
    />
  )
}
