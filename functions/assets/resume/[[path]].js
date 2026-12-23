// Retire all preview URLs, including links with an old cache-busting query.
export function onRequest() {
  return new Response(null, {
    status: 410,
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
