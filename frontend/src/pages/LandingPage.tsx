import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { landingPageService } from '@/services/api'
import { DEFAULT_LANDING_CONFIG } from '@/lib/landingDefaults'
import { resolveMediaUrl } from '@/lib/url'
import LandingPageView from '@/components/landing/LandingPageView'

export default function LandingPage() {
  const { data } = useQuery({
    queryKey: ['publico-landing-page'],
    queryFn: landingPageService.publico,
    staleTime: 1000 * 60,
    retry: 1,
  })

  const config = useMemo(
    () => data?.config ?? DEFAULT_LANDING_CONFIG,
    [data?.config]
  )

  // Atualiza dinamicamente título SEO, meta description, Open Graph e favicon
  useEffect(() => {
    const { geral } = config
    if (geral.seo_titulo) {
      document.title = geral.seo_titulo
    }

    const setMeta = (selector: string, attrName: string, attrValue: string, content: string) => {
      if (!content) return
      let el = document.querySelector(selector) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attrName, attrValue)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }

    setMeta('meta[name="description"]', 'name', 'description', geral.seo_descricao)
    setMeta('meta[property="og:title"]', 'property', 'og:title', geral.seo_titulo)
    setMeta('meta[property="og:description"]', 'property', 'og:description', geral.seo_descricao)
    if (geral.seo_imagem) {
      setMeta('meta[property="og:image"]', 'property', 'og:image', resolveMediaUrl(geral.seo_imagem))
    }

    if (geral.favicon_url) {
      const iconHref = resolveMediaUrl(geral.favicon_url)
      let link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null
      if (!link) {
        link = document.createElement('link')
        link.rel = 'icon'
        document.head.appendChild(link)
      }
      link.href = iconHref
    }
  }, [config])

  return <LandingPageView config={config} />
}
