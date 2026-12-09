type PixelPose = 'runner' | 'dancer' | 'umbrella' | 'ascending'
type ShirtColor = 'cyan' | 'violet' | 'pink' | 'yellow'

const pixelPeople: Array<{
  pose: PixelPose
  color: ShirtColor
  left: number
  top: number
  delay: number
}> = [
  { pose: 'runner', color: 'cyan', left: 5, top: 32, delay: -0.5 },
  { pose: 'runner', color: 'pink', left: 90, top: 32, delay: -1.2 },
  { pose: 'dancer', color: 'violet', left: 5, top: 74, delay: -0.8 },
  { pose: 'dancer', color: 'yellow', left: 90, top: 74, delay: -1.7 },
  { pose: 'umbrella', color: 'cyan', left: 0, top: 8, delay: -0.4 },
  { pose: 'umbrella', color: 'pink', left: 95, top: 8, delay: -1.1 },
  { pose: 'ascending', color: 'violet', left: 8, top: 60, delay: -2 },
  { pose: 'ascending', color: 'yellow', left: 90, top: 60, delay: -3 },
]

function PixelFigure({ pose }: { pose: PixelPose }) {
  const umbrella = pose === 'umbrella'
  const dancer = pose === 'dancer'
  const runner = pose === 'runner'

  return (
    <svg viewBox="0 0 24 36" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
      {umbrella && (
        <g>
          <rect x="8" y="1" width="8" height="2" className="pixel-arcade-umbrella" />
          <rect x="5" y="3" width="14" height="2" className="pixel-arcade-umbrella" />
          <rect x="3" y="5" width="18" height="2" className="pixel-arcade-umbrella" />
          <rect x="2" y="7" width="4" height="2" className="pixel-arcade-umbrella" />
          <rect x="8" y="7" width="4" height="2" className="pixel-arcade-umbrella" />
          <rect x="14" y="7" width="4" height="2" className="pixel-arcade-umbrella" />
          <rect x="20" y="7" width="2" height="2" className="pixel-arcade-umbrella" />
          <rect x="18" y="8" width="2" height="6" className="pixel-arcade-umbrella-handle" />
          <rect x="15" y="13" width="5" height="2" className="pixel-arcade-umbrella-handle" />
        </g>
      )}

      {pose === 'ascending' && (
        <g className="pixel-arcade-rise-trail">
          <rect x="5" y="30" width="2" height="2" />
          <rect x="17" y="32" width="2" height="2" />
          <rect x="9" y="34" width="2" height="2" />
        </g>
      )}

      <g transform={umbrella ? 'translate(0 5) scale(1 0.85)' : undefined}>
        <rect x="8" y="2" width="9" height="3" className="pixel-arcade-hair" />
        <rect x="7" y="4" width="2" height="4" className="pixel-arcade-hair" />
        <rect x="9" y="5" width="7" height="6" className="pixel-arcade-skin" />
        <rect x="10" y="7" width="1" height="1" className="pixel-arcade-face" />
        <rect x="14" y="7" width="1" height="1" className="pixel-arcade-face" />
        <rect x="11" y="11" width="3" height="2" className="pixel-arcade-skin" />

        {dancer ? (
          <g className="pixel-arcade-limbs">
            <rect x="3" y="12" width="3" height="4" className="pixel-arcade-skin" />
            <rect x="1" y="9" width="3" height="4" className="pixel-arcade-skin" />
            <rect x="18" y="12" width="3" height="4" className="pixel-arcade-skin" />
            <rect x="20" y="9" width="3" height="4" className="pixel-arcade-skin" />
          </g>
        ) : (
          <g className="pixel-arcade-limbs">
            <rect x="5" y="14" width="3" height="5" className="pixel-arcade-skin" />
            <rect x="3" y="17" width="4" height="3" className="pixel-arcade-skin" />
            <rect x="17" y="13" width="3" height="5" className="pixel-arcade-skin" />
            <rect x="18" y="11" width="4" height="3" className="pixel-arcade-skin" />
          </g>
        )}

        <rect x="8" y="13" width="9" height="8" className="pixel-arcade-shirt" />
        <rect x="10" y="14" width="2" height="5" className="pixel-arcade-shirt-highlight" />
        <rect x="8" y="21" width="4" height="7" className="pixel-arcade-trousers" />
        <rect x="14" y="21" width="4" height={runner ? 5 : 7} className="pixel-arcade-trousers" />

        {runner ? (
          <g>
            <rect x="5" y="27" width="6" height="2" className="pixel-arcade-shoes" />
            <rect x="15" y="25" width="6" height="2" className="pixel-arcade-shoes" />
          </g>
        ) : (
          <g>
            <rect x="6" y="28" width="6" height="2" className="pixel-arcade-shoes" />
            <rect x="14" y="28" width="6" height="2" className="pixel-arcade-shoes" />
          </g>
        )}
      </g>
    </svg>
  )
}

export default function PixelArcadePeople() {
  return (
    <div className="pixel-arcade-people" aria-hidden="true">
      {pixelPeople.map((person, index) => (
        <div
          key={`${person.pose}-${index}`}
          className={`pixel-arcade-person pixel-arcade-person--${person.pose}`}
          data-color={person.color}
          style={{
            left: `${person.left}%`,
            top: `${person.top}%`,
            animationDelay: `${person.delay}s`,
          }}
        >
          <PixelFigure pose={person.pose} />
        </div>
      ))}
    </div>
  )
}
