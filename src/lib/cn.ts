import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Os dois estilos de letra do projeto definem as mesmas propriedades: vale o último.
const merge = extendTailwindMerge<'letra'>({
  extend: { classGroups: { letra: ['type-display', 'type-label'] } },
})

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs))
}
