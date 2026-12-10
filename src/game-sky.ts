let skyImage: HTMLImageElement | undefined

export function drawMemoSky(ctx: CanvasRenderingContext2D, width: number, height: number) {
  skyImage ??= new Image()
  if (!skyImage.src) skyImage.src = '/images/savanna-nimba-run.webp'

  if (skyImage.complete && skyImage.naturalWidth > 0) {
    const scale = Math.max(width / skyImage.naturalWidth, height / skyImage.naturalHeight)
    const sourceWidth = width / scale
    const sourceHeight = height / scale
    ctx.drawImage(
      skyImage,
      (skyImage.naturalWidth - sourceWidth) / 2,
      (skyImage.naturalHeight - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      0,
      0,
      width,
      height,
    )
    return
  }

  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#ffe4a8')
  sky.addColorStop(1, '#e99a3c')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)
}
