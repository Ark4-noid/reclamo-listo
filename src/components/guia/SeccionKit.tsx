'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import casos from '../../../demo/kit/casos.json';
import { SeccionGuia } from './SeccionGuia';

/** Ejemplos descargables: el relato coincide con el archivo del repositorio. */
export function SeccionKit() {
  const [aviso, setAviso] = useState({ id: '', texto: '' });

  async function copiar(id: string, relato: string) {
    try {
      await navigator.clipboard.writeText(relato);
      setAviso({ id, texto: 'Relato copiado.' });
    } catch {
      setAviso({ id, texto: 'No pudimos copiarlo. Selecciona el relato y cópialo manualmente.' });
    }
  }

  return (
    <SeccionGuia id="kit-pruebas">
      <p>
        Toca «Probar este caso» y la app se abre con el documento y el relato ya cargados. También puedes descargar la imagen y subirla tú. Si te pide contar qué pasó,
        copia el relato en «Escribirlo» o dilo en «Hablarlo». Puedes recorrer los cuatro caminos y Plazos en unos cinco minutos.
      </p>
      <p className="text-muted">
        Los documentos y sus datos son ficticios. Si apruebas una carta, llega a un buzón de prueba, nunca a la empresa. La compra usa el nombre
        de Coppel para encontrar su canal; no es un comprobante real ni tiene relación con la tienda.
        Los caminos disponibles dependen de esta demostración.
      </p>
      <a href="/demo/kit/kit-reclamo-listo.zip" download className="rl-btn rl-btn--primary justify-self-start">
        Descargar todo el kit (.zip)
      </a>
      <p className="text-sm text-muted">Trae las imágenes, los relatos y un paso a paso para recorrer los cuatro caminos y Plazos.</p>
      <div className="divide-y divide-line">
        {casos.map(caso => (
          <article key={caso.id} aria-labelledby={`kit-${caso.id}`} className="grid min-w-0 gap-5 py-6 sm:grid-cols-[140px_minmax(0,1fr)]">
            <a href={`/demo/kit/${caso.archivo}`} download={caso.archivo} aria-label={`Descargar imagen: ${caso.titulo}`} className="flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface-2 p-3 focus-visible:outline-2 focus-visible:outline-offset-4">
              <Image src={`/demo/kit/${caso.archivo}`} alt={`Documento de prueba: ${caso.titulo}`} width={140} height={180} unoptimized className="h-40 w-auto max-w-full object-contain" />
            </a>
            <div className="grid min-w-0 gap-3">
              <h3 id={`kit-${caso.id}`} className="text-2xl">{caso.titulo}</h3>
              <p>{caso.relato}</p>
              <p className="text-sm text-muted">{caso.esperado} Tiempo orientativo: {caso.tiempo}.</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href={`/app?ejemplo=${caso.id}`} className="rl-btn rl-btn--primary min-h-11 px-4">Probar este caso</Link>
                <a href={`/demo/kit/${caso.archivo}`} download={caso.archivo} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Descargar PNG</a>
                <button type="button" onClick={() => void copiar(caso.id, caso.relato)} aria-label={`Copiar relato de ${caso.titulo}`} className="rl-btn rl-btn--secondary min-h-11 px-4">Copiar</button>
              </div>
              <p role="status" className="min-h-6 text-sm text-muted">{aviso.id === caso.id ? aviso.texto : ''}</p>
            </div>
          </article>
        ))}
      </div>
      <a href="/app" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Abrir la app para probar</a>
    </SeccionGuia>
  );
}
