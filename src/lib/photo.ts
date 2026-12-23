import type { Supabase } from '@/lib/supabase/client'

const SIDE = 384

/** Corta no quadrado, reduz e converte no aparelho, para subir poucos KB. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw new Error('Esse arquivo não parece ser uma foto.')
  const crop = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIDE
  canvas
    .getContext('2d')!
    .drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, 0, 0, SIDE, SIDE)
  image.close()
  // O Safari antigo não grava WebP e devolve PNG: nesse caso, JPEG fica menor.
  const webp = await toBlob(canvas, 'image/webp')
  const blob = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg')
  if (!blob) throw new Error('Não deu para preparar essa foto. Tente outra.')
  return blob
}

function toBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86))
}

/** Envia a foto do grupo e devolve o caminho para salvar em update_group. */
export async function uploadGroupPhoto(supabase: Supabase, groupId: string, photo: Blob) {
  const extension = photo.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `groups/${groupId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('avatars').upload(path, photo, { contentType: photo.type, cacheControl: '31536000' })
  if (error) throw new Error('A foto não subiu. Tente de novo.')
  return path
}

export async function removeGroupPhoto(supabase: Supabase, path: string | null) {
  if (path) await supabase.storage.from('avatars').remove([path])
}
