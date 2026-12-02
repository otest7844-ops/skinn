import type { SyntheticEvent } from 'react'

const imageWidths: Record<string, number> = {
  '/images/memo-5x5.jpg': 736,
  '/images/football-19.jpg': 507,
  '/images/tape-tape-arena.jpg': 450,
  '/images/basketball-stars.jpg': 736,
  '/images/game-tic-tac-toe.jpg': 512,
  '/images/game-ping-pong.jpg': 736,
  '/images/game-ball-rush.jpg': 512,
  '/images/forest-bridge.jpg': 736,
  '/images/princess-race.jpg': 736,
  '/images/damned-maze.jpg': 736,
  '/images/duel-de-troncs.jpg': 736,
  '/images/game-word-search.jpg': 320,
  '/images/dictee-eclair.jpg': 640,
  '/images/quiz-arena.jpg': 687,
  '/images/ghasaq.jpg': 1280,
  '/images/moto-taxi-afrique.jpg': 450,
  '/images/chemin-de-couleurs.jpg': 736,
  '/images/duel-de-cartes.jpg': 736,
  '/images/game-stone.jpg': 736,
  '/images/casino-slots.jpg': 735,
  '/images/roulette.jpg': 720,
  '/images/jackpot-arcade.jpg': 400,
  '/images/royal-slots.jpg': 640,
  '/images/top-performer-01.jpg': 736,
  '/images/top-performer-02.jpg': 720,
  '/images/top-performer-03.jpg': 736,
  '/images/top-performer-04.jpg': 736,
  '/images/top-performer-05.jpg': 735,
  '/images/top-performer-06.jpg': 736,
  '/images/top-performer-07.jpg': 736,
  '/images/top-performer-08.jpg': 736,
  '/images/top-performer-09.jpg': 736,
  '/images/top-performer-10.jpg': 736,
}

const responsiveImageWidths: Record<string, readonly number[]> = {
  '/images/memo-5x5.jpg': [64, 128, 192, 320, 400, 640],
  '/images/football-19.jpg': [64, 128, 192, 320, 400],
  '/images/tape-tape-arena.jpg': [64, 128, 192, 320, 400],
  '/images/basketball-stars.jpg': [64, 128, 192, 320, 400, 640],
  '/images/game-tic-tac-toe.jpg': [64, 96, 128, 192, 240, 320, 400],
  '/images/game-ping-pong.jpg': [64, 96, 128, 192, 240, 320, 400, 640],
  '/images/game-ball-rush.jpg': [64, 96, 128, 192, 240, 320, 400],
  '/images/forest-bridge.jpg': [64, 128, 192, 320, 400, 640],
  '/images/princess-race.jpg': [64, 128, 192, 320, 400, 640],
  '/images/damned-maze.jpg': [64, 128, 192, 320, 400, 640],
  '/images/duel-de-troncs.jpg': [64, 96, 128, 240],
  '/images/game-word-search.jpg': [64, 96, 128, 240],
  '/images/dictee-eclair.jpg': [64, 96, 128, 240],
  '/images/quiz-arena.jpg': [64, 96, 128, 240],
  '/images/ghasaq.jpg': [64, 96, 128, 240],
  '/images/moto-taxi-afrique.jpg': [64, 96, 128, 240],
  '/images/chemin-de-couleurs.jpg': [64, 96, 128, 240],
  '/images/duel-de-cartes.jpg': [64, 96, 128, 240],
  '/images/game-stone.jpg': [64, 96, 128, 240],
  '/images/casino-slots.jpg': [320, 400, 640],
  '/images/roulette.jpg': [320, 400, 640],
  '/images/jackpot-arcade.jpg': [320, 400],
  '/images/royal-slots.jpg': [320, 400, 640],
  '/images/top-performer-01.jpg': [128, 256, 384, 576],
  '/images/top-performer-02.jpg': [128, 256, 384, 576],
  '/images/top-performer-03.jpg': [128, 256, 384, 576],
  '/images/top-performer-04.jpg': [128, 256, 384, 576],
  '/images/top-performer-05.jpg': [128, 256, 384, 576],
  '/images/top-performer-06.jpg': [128, 256, 384, 576],
  '/images/top-performer-07.jpg': [128, 256, 384, 576],
  '/images/top-performer-08.jpg': [128, 256, 384, 576],
  '/images/top-performer-09.jpg': [128, 256, 384, 576],
  '/images/top-performer-10.jpg': [128, 256, 384, 576],
}

export function getResponsiveImageProps(
  src: string,
  sizes: string,
  candidateWidths: readonly number[] = [320, 400, 640],
) {
  const originalWidth = imageWidths[src]
  const availableWidths = responsiveImageWidths[src]
  if (!originalWidth || !availableWidths) return { src, sizes }

  const variants = candidateWidths.filter(
    (width) => width <= originalWidth && availableWidths.includes(width),
  )
  const sources = variants.map((width) => {
    const variantSrc = src
      .replace('/images/', '/images/responsive/')
      .replace(/\.jpg$/, `-${width}.jpg`)
    return `${variantSrc} ${width}w`
  })

  if (!variants.includes(originalWidth)) sources.push(`${src} ${originalWidth}w`)

  return {
    src: variants.length
      ? src.replace('/images/', '/images/responsive/').replace(/\.jpg$/, `-${variants[0]}.jpg`)
      : src,
    srcSet: sources.length ? sources.join(', ') : undefined,
    sizes,
  }
}

export function hideBrokenImage(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true
}
