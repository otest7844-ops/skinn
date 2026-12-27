import { useEffect, useRef, useState } from 'react'
import './SimpleIntro.css'

const NOIR = 300
const APPARITION = 1100
const CHARGE = 4400
const FINAL = 800
const SORTIE = 700

const borne = (value: number) => Math.min(1, Math.max(0, value))
const doux = (value: number) => value * value * value * (value * (value * 6 - 15) + 10)
const passe = (start: number, end: number, value: number) => doux(borne((value - start) / (end - start)))

const gouttelettes = Array.from({ length: 45 }, (_, index) => {
  const radius = 0.8 + ((index * 0.371) % 1) * 2.2
  return {
    cx: 62 + ((index * 0.618) % 1) * 344,
    cy: 68 + ((index * 0.453) % 1) * 140,
    rx: radius,
    ry: radius * 1.2,
  }
})

export default function SimpleIntro({ onFinish }: { onFinish: () => void }) {
  const [animationCycle, setAnimationCycle] = useState(0)
  const onFinishRef = useRef(onFinish)

  const sceneRef = useRef<SVGSVGElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<SVGPathElement>(null)
  const fillRef = useRef<SVGPathElement>(null)
  const edgeRef = useRef<SVGPathElement>(null)
  const formRef = useRef<SVGPathElement>(null)
  const lightRef = useRef<SVGRectElement>(null)
  const flotRef = useRef<SVGPathElement>(null)
  const bubblesRef = useRef<SVGGElement>(null)
  const sweepRef = useRef<SVGRectElement>(null)

  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onFinishRef.current()
      return
    }

    let startedAt: number | null = null
    let frameId = 0

    const image = (timestamp: number) => {
      startedAt ??= timestamp
      const elapsed = timestamp - startedAt - NOIR
      const apparition = doux(borne(elapsed / APPARITION))
      const chargeProgress = borne((elapsed - APPARITION * 0.7) / CHARGE)
      const progress = 0.5 - Math.cos(Math.PI * chargeProgress) / 2
      const finalLight = borne((elapsed - APPARITION * 0.7 - CHARGE) / FINAL)
      const sortie = doux(borne((elapsed - APPARITION * 0.7 - CHARGE - FINAL) / SORTIE))

      const waterX = progress ? 48 + 372 * progress + 26 * passe(0.9, 1, progress) : 22
      const time = timestamp / 1800
      const force = 9 - 5 * passe(0.85, 1, progress)
      const front = (offset: number, phase: number) => {
        let path = 'M48 44'
        for (let y = 44; y <= 226; y += 7) {
          path += `L${waterX + offset + force * Math.sin(y / 34 + time * 3.4 + phase) + force * 0.45 * Math.sin(y / 15 - time * 5 + phase)} ${y}`
        }
        return `${path}L48 226Z`
      }

      backRef.current?.setAttribute('d', progress ? front(13, 2) : '')
      fillRef.current?.setAttribute('d', progress ? front(0, 0) : '')
      edgeRef.current?.setAttribute(
        'd',
        progress ? front(0, 0).replace('M48 44L', 'M').replace('L48 226Z', '') : '',
      )
      formRef.current?.setAttribute('d', progress ? front(0, 0) : '')
      lightRef.current?.setAttribute(
        'transform',
        `translate(${28 * Math.sin(time * 1.3)} ${10 * Math.sin(time * 1.9)})`,
      )
      edgeRef.current?.setAttribute('opacity', String(0.55 * (1 - passe(0.9, 1, progress))))

      let surface = `M48 ${92 + 8 * Math.sin(time * 2)}`
      for (let x = 48; x <= waterX - 12; x += 12) {
        surface += `L${x} ${92 + 8 * Math.sin(x / 42 + time * 2)}`
      }
      for (let x = waterX - 12; x >= 48; x -= 12) {
        surface += `L${x} ${120 + 10 * Math.sin(x / 55 - time * 1.6)}`
      }
      flotRef.current?.setAttribute('d', progress > 0.1 ? `${surface}Z` : '')

      Array.from(bubblesRef.current?.children ?? []).forEach((bubble, index) => {
        const life = (time * (0.25 + (index % 4) * 0.07) + index * 0.137) % 1
        bubble.setAttribute(
          'cx',
          String(48 + ((index * 0.618) % 1) * Math.max(0, waterX - 60) + 5 * Math.sin(time * 3 + index)),
        )
        bubble.setAttribute('cy', String(222 - 170 * life))
        bubble.setAttribute('opacity', String(progress > 0.08 ? Math.sin(Math.PI * life) : 0))
      })

      sweepRef.current?.setAttribute('x', String(-160 + 720 * doux(finalLight)))

      const glint = Math.sin(Math.PI * finalLight)
      const zoom =
        0.86 +
        0.1 * apparition +
        0.06 * borne(elapsed / (APPARITION + CHARGE + FINAL)) +
        0.025 * glint +
        0.12 * sortie
      if (sceneRef.current) {
        sceneRef.current.style.transform =
          `perspective(900px) translateY(${18 * (1 - apparition)}px) ` +
          `rotateY(${-24 + 30 * doux(borne(elapsed / 5600))}deg) ` +
          `rotateX(${7 * (1 - apparition) + 2}deg) scale(${zoom})`
        sceneRef.current.style.opacity = String(apparition * (1 - sortie))
        sceneRef.current.style.filter =
          `blur(${8 * (1 - apparition) + 6 * sortie}px) brightness(${1 + 0.25 * glint}) ` +
          `drop-shadow(0 0 ${26 * progress + 18 * glint}px hsl(196 100% 45% / 0.5))`
      }

      if (haloRef.current) {
        haloRef.current.style.opacity = String(apparition * (0.25 + 0.75 * progress + 0.4 * glint) * (1 - sortie))
      }

      if (sortie < 1) {
        frameId = window.requestAnimationFrame(image)
      } else {
        onFinishRef.current()
      }
    }

    frameId = window.requestAnimationFrame(image)
    return () => window.cancelAnimationFrame(frameId)
  }, [animationCycle])

  return (
    <button
      className="battery-intro"
      type="button"
      aria-label="Batterie en charge. Toucher pour revoir l’introduction."
      onClick={() => setAnimationCycle((cycle) => cycle + 1)}
    >
      <span className="battery-intro__halo" ref={haloRef} aria-hidden="true" />
      <svg
        className="battery-intro__scene"
        ref={sceneRef}
        viewBox="0 0 480 340"
        role="img"
        aria-label="Batterie en charge"
      >
        <defs>
          <linearGradient id="battery-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#555d63" />
            <stop offset=".12" stopColor="#fff" />
            <stop offset=".3" stopColor="#7d868d" />
            <stop offset=".45" stopColor="#111417" />
            <stop offset=".8" stopColor="#242a2f" />
            <stop offset=".92" stopColor="#aab3ba" />
            <stop offset="1" stopColor="#30363b" />
          </linearGradient>
          <linearGradient id="battery-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".12" />
            <stop offset=".12" stopColor="#fff" stopOpacity=".3" />
            <stop offset=".44" stopColor="#fff" stopOpacity=".12" />
            <stop offset=".45" stopColor="#000" stopOpacity=".2" />
            <stop offset=".75" stopColor="#000" stopOpacity=".05" />
            <stop offset=".93" stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopColor="#fff" stopOpacity=".03" />
          </linearGradient>
          <linearGradient id="battery-liquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d8f6ff" />
            <stop offset=".18" stopColor="#8fdcf2" />
            <stop offset=".55" stopColor="#35b4de" />
            <stop offset=".9" stopColor="#4cc6e8" />
            <stop offset="1" stopColor="#1679a8" />
          </linearGradient>
          <linearGradient id="battery-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".3" />
            <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="battery-reflection-mask" maskUnits="userSpaceOnUse" x="0" y="232" width="480" height="108">
            <rect y="232" width="480" height="190" fill="url(#battery-fade)" />
          </mask>
          <filter id="battery-caustics" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="turbulence" baseFrequency=".018 .035" numOctaves={2} seed={7} />
            <feColorMatrix values="0 0 0 0 .85  0 0 0 0 1  0 0 0 0 1  -3 0 0 0 .75" />
          </filter>
          <clipPath id="battery-water">
            <path ref={formRef} />
          </clipPath>
          <linearGradient id="battery-shine">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".45" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="battery-inside">
            <rect x="48" y="44" width="372" height="182" rx="16" />
          </clipPath>
        </defs>

        <g id="battery-unit">
          <rect x="40" y="40" width="390" height="190" rx="22" fill="#08090a" />
          <g clipPath="url(#battery-inside)">
            <path ref={backRef} fill="#9fe3f5" opacity=".35" />
            <path ref={fillRef} fill="url(#battery-liquid)" opacity=".92" />
            <g clipPath="url(#battery-water)" opacity=".45">
              <rect
                ref={lightRef}
                x="-60"
                y="20"
                width="540"
                height="240"
                filter="url(#battery-caustics)"
              />
            </g>
            <path ref={flotRef} fill="#fff" opacity=".14" />
            <g ref={bubblesRef} fill="#fff" fillOpacity=".18" stroke="#fff" strokeOpacity=".6">
              {Array.from({ length: 30 }, (_, index) => (
                <circle key={index} r={1.5 + (index % 3) * 1.2} />
              ))}
            </g>
            <path ref={edgeRef} fill="none" stroke="#fff" strokeWidth="3" />
          </g>
          <text
            x="235"
            y="135"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="104"
            fontWeight="200"
            fill="#fff"
            opacity=".85"
          >
            7
          </text>
          <rect
            x="40"
            y="40"
            width="390"
            height="190"
            rx="22"
            fill="url(#battery-glass)"
            stroke="#fff"
            strokeOpacity=".22"
            strokeWidth="1.5"
          />
          <g clipPath="url(#battery-inside)">
            <rect
              ref={sweepRef}
              x="-160"
              y="20"
              width="110"
              height="230"
              fill="url(#battery-shine)"
              transform="skewX(-18)"
            />
          </g>
          <path d="M62 56H408" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".35" />
          <path d="M70 214H400" stroke="#bfefff" strokeWidth="2" strokeLinecap="round" opacity=".3" />
          <g fill="#fff" fillOpacity=".12" stroke="#fff" strokeOpacity=".35" strokeWidth=".7">
            {gouttelettes.map((drop, index) => (
              <ellipse key={index} cx={drop.cx} cy={drop.cy} rx={drop.rx} ry={drop.ry} />
            ))}
          </g>
          <rect x="34" y="38" width="22" height="194" rx="11" fill="url(#battery-metal)" />
          <rect x="414" y="38" width="22" height="194" rx="11" fill="url(#battery-metal)" />
          <path d="M436 100h10q10 0 10 10v50q0 10-10 10h-10z" fill="url(#battery-metal)" />
        </g>
        <g mask="url(#battery-reflection-mask)">
          <use href="#battery-unit" transform="translate(0 466) scale(1 -1)" />
        </g>
      </svg>
    </button>
  )
}
