import { CartinhaBack } from '@/components/player/cartinha'
import { LoadingNote, Skeleton } from '@/components/ui/feedback'

export function ProfileSkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-x-14">
      <LoadingNote>Abrindo a carta</LoadingNote>
      <CartinhaBack className="mx-auto w-[min(68vw,17rem)] lg:w-full" />
      <div className="mt-7 lg:mt-0">
        <Skeleton className="h-11 w-52 lg:h-14 lg:w-72" />
        <Skeleton className="mt-3 h-5 w-32" />
        <Skeleton className="mt-8 h-4" />
        <div className="mt-6 grid grid-cols-3 gap-4">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-18" />
          ))}
        </div>
        <Skeleton className="mt-9 h-64 rounded-[20px]" />
      </div>
    </div>
  )
}
