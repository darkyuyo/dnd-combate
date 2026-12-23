/**
 * Lo llama a diario el cron de vercel.json. Supabase pausa los proyectos gratuitos tras 7 días
 * sin actividad; una llamada a public.keepalive() (no toca datos) cuenta como actividad.
 * Vercel manda `Authorization: Bearer <CRON_SECRET>` cuando esa variable existe.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'No autorizado' }, { status: 401 });
  }
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json({ error: 'Supabase no configurado' }, { status: 503 });
  }

  const res = await fetch(`${url}/rest/v1/rpc/keepalive`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) {
    console.error('keepalive failed', res.status, await res.text());
    return Response.json({ ok: false }, { status: 502 });
  }
  return Response.json({ ok: true });
}
