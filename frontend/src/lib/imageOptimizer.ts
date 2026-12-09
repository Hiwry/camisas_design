/**
 * Otimiza imagens rasterizadas muito pesadas antes do upload preservando qualidade visual
 * e transparência (PNG/WebP).
 * Arquivos menores que 1.5 MB ou vetores (SVG, PDF, CDR, AI, PSD) são mantidos intactos.
 */
export async function otimizarImagemUpload(
  file: File,
  maxDim = 2400,
  quality = 0.92
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type.includes('svg') || file.type.includes('icon')) {
    return file
  }

  // Preserva integralmente arquivos até 1.5 MB sem recompressão
  if (file.size <= 1500 * 1024) {
    return file
  }

  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      const precisaRedimensionar = width > maxDim || height > maxDim

      if (precisaRedimensionar) {
        if (width > height) {
          height = Math.round((height * maxDim) / width)
          width = maxDim
        } else {
          width = Math.round((width * maxDim) / height)
          height = maxDim
        }
      } else if (file.size <= 3000 * 1024) {
        // Se já está dentro da resolução alvo e abaixo de 3MB, preserva original intacto
        resolve(file)
        return
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')

      if (!ctx) {
        resolve(file)
        return
      }

      const isPngOrWebp = file.type === 'image/png' || file.type === 'image/webp'
      if (!isPngOrWebp) {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
      }
      ctx.drawImage(img, 0, 0, width, height)

      const outputType = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file)
            return
          }
          const ext = outputType === 'image/png' ? 'png' : outputType === 'image/webp' ? 'webp' : 'jpg'
          const baseName = file.name.replace(/\.[^/.]+$/, '')
          const optimizedFile = new File([blob], `${baseName}.${ext}`, {
            type: outputType,
            lastModified: Date.now(),
          })
          resolve(optimizedFile)
        },
        outputType,
        quality
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }

    img.src = url
  })
}
