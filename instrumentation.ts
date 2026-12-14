import type { Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = (_error, _request, context) => {
  console.error('[studio] Request failed', { routeType: context.routeType })
}
