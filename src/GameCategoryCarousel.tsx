import { useEffect, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { hideBrokenImage } from './responsive-image'
import { useLocalization } from './useLocalization'
import './GameCategoryCarousel.css'

type CarouselGame = {
  id: string
  title: string
  image: string
}

type DragState = {
  pointerId: number
  startX: number
  startScrollLeft: number
  moved: boolean
}

type GameCategoryCarouselProps<Game extends CarouselGame> = {
  title: string
  games: Game[]
  onlineCounts: Record<string, number>
  onlineCountsStatus: 'loading' | 'ready' | 'unavailable'
  gameTitle: (id: string, fallback: string) => string
  onLaunch: (game: Game) => void
  onPrepareLaunch?: (game: Game) => void
  onShowAll: () => void
}

export default function GameCategoryCarousel<Game extends CarouselGame>({
  title,
  games,
  onlineCounts,
  onlineCountsStatus,
  gameTitle,
  onLaunch,
  onPrepareLaunch,
  onShowAll,
}: GameCategoryCarouselProps<Game>) {
  const { t } = useLocalization()
  const headingId = useId()
  const trackRef = useRef<HTMLUListElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const suppressClickRef = useRef(false)

  function handlePointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLUListElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const distance = event.clientX - drag.startX
    if (!drag.moved && Math.abs(distance) > 6) {
      drag.moved = true
      event.currentTarget.classList.add('is-dragging')
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (!drag.moved) return

    event.currentTarget.scrollLeft = drag.startScrollLeft - distance
    event.preventDefault()
  }

  function finishPointerDrag(event: PointerEvent<HTMLUListElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    event.currentTarget.classList.remove('is-dragging')
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (drag.moved) {
      suppressClickRef.current = true
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 0)
    }
    dragRef.current = null
  }

  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const track = trackRef.current
    if (!track) return
    track.scrollBy({
      left: event.key === 'ArrowRight' ? track.clientWidth * 0.75 : -track.clientWidth * 0.75,
      behavior: 'smooth',
    })
  }

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    function handleWheel(event: WheelEvent) {
      const currentTrack = trackRef.current
      if (!currentTrack || currentTrack.scrollWidth <= currentTrack.clientWidth) return
      const delta = event.deltaX !== 0
        ? event.deltaX
        : event.shiftKey ? event.deltaY : 0
      if (delta === 0) return
      const previousScrollLeft = currentTrack.scrollLeft
      currentTrack.scrollLeft += delta
      if (currentTrack.scrollLeft !== previousScrollLeft) event.preventDefault()
    }

    track.addEventListener('wheel', handleWheel, { passive: false })
    return () => track.removeEventListener('wheel', handleWheel)
  }, [])

  return (
    <section className="game-category-carousel" aria-labelledby={headingId}>
      <header className="game-category-carousel-heading">
        <h2 id={headingId}>{title}</h2>
        <button type="button" onClick={onShowAll} aria-label={`Tout voir dans ${title}`}>
          Tout
        </button>
      </header>
      <ul
        ref={trackRef}
        className="game-category-carousel-track"
        aria-label={`Jeux de la catégorie ${title}`}
        aria-roledescription="carrousel"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onPointerLeave={() => {
          if (dragRef.current && !dragRef.current.moved) dragRef.current = null
        }}
        onClickCapture={(event) => {
          if (!suppressClickRef.current) return
          event.preventDefault()
          event.stopPropagation()
          suppressClickRef.current = false
        }}
        onKeyDown={handleKeyDown}
      >
        {games.map((game, index) => {
          const titleText = gameTitle(game.id, game.title)
          const onlineCount = onlineCounts[game.id]
          const hasOnlineCount = onlineCountsStatus === 'ready'
            && typeof onlineCount === 'number' && Number.isSafeInteger(onlineCount)
          const onlineCountLabel = onlineCountsStatus === 'loading'
            ? t('game.onlineLoading')
            : hasOnlineCount
              ? `${onlineCount} ${t('game.online')}`
              : t('game.onlineUnavailable')
          const onlineCountDescription = onlineCountsStatus === 'loading'
            ? t('game.onlineLoading')
            : hasOnlineCount
              ? `${onlineCount} ${t('game.playersOnline')}`
              : t('game.onlineUnavailable')
          return (
            <li key={game.id}>
              <button
                type="button"
                className="game-category-carousel-card"
                onClick={() => onLaunch(game)}
                onPointerEnter={() => onPrepareLaunch?.(game)}
                onPointerDown={() => onPrepareLaunch?.(game)}
                onFocus={() => onPrepareLaunch?.(game)}
                aria-label={`${t('game.launch')} ${titleText}, ${onlineCountDescription}`}
              >
                <img
                  src={game.image}
                  alt=""
                  width={200}
                  height={200}
                  loading={index < 5 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : index < 5 ? 'auto' : 'low'}
                  decoding="async"
                  draggable={false}
                  onError={hideBrokenImage}
                />
                <span className="game-category-carousel-title">{titleText}</span>
                <span
                  className={`game-category-carousel-online${hasOnlineCount ? ' is-online' : onlineCountsStatus === 'unavailable' ? ' is-unavailable' : ' is-loading'}`}
                  aria-hidden="true"
                >
                  <span className="game-category-carousel-online-dot" />
                  <span>{onlineCountLabel}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
