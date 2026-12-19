export interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string
  reset(widgetId?: string): void
  remove(widgetId?: string): void
}

let scriptPromise: Promise<TurnstileApi> | null = null

function existingApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile
}

export function loadTurnstile(): Promise<TurnstileApi> {
  const api = existingApi()
  if (api) return Promise.resolve(api)
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.onload = () => {
      const loaded = existingApi()
      if (loaded) resolve(loaded)
      else reject(new Error('Turnstile did not initialize'))
    }
    script.onerror = () => {
      script.remove()
      scriptPromise = null
      reject(new Error('Turnstile script failed to load'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}
