import { scaleLinear } from 'd3-scale'

/** Marcas inteiras e redondas para o eixo, do zero até cobrir o maior valor. */
export function countTicks(max: number, wanted = 4) {
  const top = Math.max(1, max)
  const ticks = scaleLinear().domain([0, top]).nice(wanted).ticks(wanted).filter(Number.isInteger)
  return ticks.at(-1)! >= top ? ticks : [...ticks, ticks.at(-1)! + (ticks[1] ?? 1)]
}

/** O mesmo, para valores que passam dos dois lados do zero. */
export function balanceTicks(min: number, max: number, wanted = 4) {
  const low = Math.min(0, min)
  const high = Math.max(0, max)
  const ticks = scaleLinear().domain(low === high ? [-1, 1] : [low, high]).nice(wanted).ticks(wanted).filter(Number.isInteger)
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1
  while (ticks[0] > low) ticks.unshift(ticks[0] - step)
  while (ticks.at(-1)! < high) ticks.push(ticks.at(-1)! + step)
  return ticks
}

/**
 * Afasta rótulos que cairiam um em cima do outro, sem mudar a ordem e sem sair da área. Os
 * que se encostam formam um bloco, centrado na média de onde cada um queria ficar.
 */
export function spread(targets: number[], gap: number, low: number, high: number) {
  const order = targets.map((target, index) => ({ target, index })).sort((a, b) => a.target - b.target)
  const blocks: { start: number; size: number }[] = []
  order.forEach(({ target }, rank) => {
    let block = { start: target - rank * gap, size: 1 }
    while (blocks.length > 0 && blocks.at(-1)!.start > block.start) {
      const last = blocks.pop()!
      const size = last.size + block.size
      block = { start: (last.start * last.size + block.start * block.size) / size, size }
    }
    blocks.push(block)
  })
  const starts = blocks.flatMap(({ start, size }) => Array<number>(size).fill(start))
  const limit = high - (targets.length - 1) * gap
  const result: number[] = []
  order.forEach(({ index }, rank) => (result[index] = Math.max(low, Math.min(limit, starts[rank])) + rank * gap))
  return result
}

/** Coluna com o topo arredondado e a base reta, presa na linha de base. */
export function columnPath(x: number, y: number, width: number, height: number, radius = 4) {
  if (height <= 0) return ''
  const r = Math.min(radius, width / 2, height)
  return `M${x} ${y + height}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${y + height}Z`
}
