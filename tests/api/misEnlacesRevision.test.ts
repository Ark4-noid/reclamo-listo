// Pruebas de reproducción de la revisión cruzada del PR #64 (hallazgos 1 y 2), incorporadas tal cual.
import { expect, it, vi } from 'vitest';

vi.mock('next/server', () => ({ after: () => undefined }));
vi.mock('@/services/misEnlaces/servicio', () => ({ dependenciasMisEnlaces: () => ({}) }));

import { POST } from '@/app/api/mis-enlaces/route';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioIndiceCorreo } from '@/services/indiceCorreo';
import { crearIndiceSobreMemoria } from '@/services/misEnlaces/indice';
import { procesarSolicitudEnlaces, type RegistroIndexado } from '@/services/misEnlaces/solicitar';

it('review: rejects a streamed oversized body before consuming the whole stream', async () => {
  let chunksRead = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      chunksRead++;
      controller.enqueue(new Uint8Array(512).fill(120));
      if (chunksRead === 100) controller.close();
    },
  });
  const init: RequestInit & { duplex: string } = { method: 'POST', body, duplex: 'half' };
  const response = await POST(new Request('http://localhost/api/mis-enlaces', init));
  expect(response.status).toBe(202);
  expect(await response.text()).toBe('{"ok":true}');
  expect(chunksRead).toBeLessThanOrEqual(3);
});

it('review: includes the newest case even if 50 older subscriptions expire later', async () => {
  const now = new Date('2026-12-12T15:00:00Z');
  const pepper = 'review-pepper-with-at-least-32-characters';
  const recipient = 'review@example.com';
  const store = crearAlmacenMemoria(() => now);
  const writer = crearRepositorioIndiceCorreo(store, { pepper, ahora: () => now });
  const records = new Map<string, RegistroIndexado>();
  for (let i = 0; i < 51; i++) {
    const id = `review_case_${String(i).padStart(21, '0')}`;
    const newest = i === 50;
    records.set(id, {
      correo: recipient, titulo: newest ? 'Newest purchase' : 'Old subscription',
      tipoTexto: newest ? 'Reclamo' : 'Suscripción', estadoTexto: 'Enviado',
      url: `http://localhost/caso/${id}`,
      creadoEn: newest ? now.toISOString() : '2026-01-01T00:00:00Z',
    });
    await writer.registrar({
      tipo: newest ? 'caso' : 'suscripcion', id, correo: recipient,
      venceEn: newest ? '2026-12-13T15:00:00Z' : '2027-12-12T15:00:00Z',
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- la firma tipa mock.calls
  const send = vi.fn(async (_message: unknown) => ({ id: 'review-message' }));
  await procesarSolicitudEnlaces({
    pepper, almacen: store, indice: crearIndiceSobreMemoria(store),
    lectores: { caso: async id => records.get(id) ?? null, suscripcion: async id => records.get(id) ?? null },
    correo: { enviar: send, cancelar: async () => undefined },
    permitido: () => true, demostracion: true, ahora: () => now,
  }, { correo: recipient, ip: '127.0.0.1' });
  expect(send).toHaveBeenCalledOnce();
  expect(send.mock.calls[0]?.[0]).toBeDefined();
  expect(JSON.stringify(send.mock.calls)).toContain('Newest purchase');
});
