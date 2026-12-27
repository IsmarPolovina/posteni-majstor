const MAX_SIZE = 1200

/** Shrinks a photo in the browser, so uploads are fast and small. */
export async function resizePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a photo we can read')
  })
  const scale = Math.min(1, MAX_SIZE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)

  // Drawing on a canvas also removes hidden data such as the GPS location.
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the photo'))), 'image/jpeg', 0.8),
  )
}
