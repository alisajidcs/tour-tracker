import { onRequestPost as generateGuide } from './functions/api/admin/generate-guide.js'
import { onRequest as addCityMetadata } from './functions/cities/[[path]].js'

const GENERATE_GUIDE_PATH = '/api/admin/generate-guide'

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    const next = () => env.ASSETS.fetch(request)

    if (pathname === GENERATE_GUIDE_PATH) {
      if (request.method !== 'POST') {
        return Response.json(
          { error: 'Method not allowed.' },
          { status: 405, headers: { Allow: 'POST' } },
        )
      }
      return generateGuide({ request, env })
    }
    if (pathname.startsWith('/api/')) {
      return Response.json({ error: 'Not found.' }, { status: 404 })
    }
    if (pathname.startsWith('/cities/')) {
      return addCityMetadata({ request, env, next })
    }
    return next()
  },
}
