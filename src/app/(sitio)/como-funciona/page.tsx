import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import type { AgenteId } from '@/contracts';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { colorPersonaje, Personaje } from '@/components/marca/Personaje';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';

export const metadata: Metadata = { title: 'Cómo funciona · Reclamo Listo' };

const PASOS: readonly { titulo: string; texto: string }[] = [
  {
    titulo: 'Subes una foto',
    texto: 'Tu ticket, la captura de un correo o lo que tengas. Nos cuentas qué pasó con tu voz o por escrito.',
  },
  {
    titulo: 'El equipo prepara todo',
    texto: 'Leen tu foto, buscan la ley que te respalda y a dónde enviar, y escriben la carta. Lo ves paso a paso.',
  },
  {
    titulo: 'Tú apruebas',
    texto: 'Revisas la carta y la apruebas con un botón. Sin tu aprobación no se envía nada.',
  },
];

// Los siete del equipo, en el orden en que trabajan, cada uno con su oficio real.
const EQUIPO: readonly { agente: AgenteId; nombre: string; oficio: string }[] = [
  { agente: 'escucha', nombre: 'Escucha', oficio: 'Entiende lo que contaste.' },
  { agente: 'lector', nombre: 'Lector', oficio: 'Lee tu foto.' },
  { agente: 'coordinador', nombre: 'Coordinador', oficio: 'Reparte el trabajo.' },
  { agente: 'derechos', nombre: 'Derechos', oficio: 'Busca qué ley te respalda y cuenta tus plazos.' },
  { agente: 'detective', nombre: 'Detective', oficio: 'Encuentra dónde reclamar.' },
  { agente: 'redactor', nombre: 'Redactor', oficio: 'Escribe tu carta.' },
  { agente: 'revisor', nombre: 'Revisor', oficio: 'Cuida el tono y los datos.' },
];

const HACEMOS = [
  'Escribimos tu reclamo con la ley que te respalda, y cada artículo lleva su fuente.',
  'Lo enviamos a la empresa cuando tú lo apruebas.',
  'Te recordamos revisar si te respondieron.',
  'Si no te responden, te dejamos listos el texto y los pasos para acudir a la autoridad.',
] as const;

const NO_HACEMOS = [
  'No leemos tu correo.',
  'No entramos a tus cuentas.',
  'No presentamos nada ante la autoridad: te dejamos el texto y los pasos.',
] as const;

const tinte = (agente: AgenteId): CSSProperties => ({ background: colorPersonaje(agente).tinte });

function Lista({ items }: { items: readonly string[] }) {
  return (
    <ul className="grid list-disc gap-2 pl-5 marker:text-muted">
      {items.map(t => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export default function ComoFunciona() {
  return (
    <main className="mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-10 px-4 pt-6 pb-10 md:px-6 lg:gap-12 lg:px-8 lg:pt-8">
      <TituloPantalla
        destacada="funciona"
        bajada="Tú traes una foto y nos cuentas qué pasó. El equipo prepara el trámite y tú decides si se envía."
      >
        Cómo funciona
      </TituloPantalla>

      <section aria-labelledby="pasos" className="grid gap-4">
        <h2 id="pasos" className="text-3xl">
          Tres pasos
        </h2>
        <ol className="grid gap-x-8 md:grid-cols-3">
          {PASOS.map(({ titulo, texto }, i) => (
            <li key={titulo} className="grid content-start gap-1.5 border-t border-line py-4">
              <p className="font-bold text-muted">Paso {i + 1}</p>
              <h3 className="text-2xl">{titulo}</h3>
              <p className="max-w-[68ch]">{texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="equipo" className="grid grid-cols-1 gap-4">
        <h2 id="equipo" className="text-3xl">
          El equipo
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {EQUIPO.map(({ agente, nombre, oficio }) => (
            <li key={agente} className="rl-card flex items-center gap-4 p-3 lg:p-4">
              <span className="grid size-[72px] shrink-0 place-items-center rounded-lg" style={tinte(agente)}>
                <Personaje agente={agente} tam={56} />
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-extrabold wrap-anywhere">{nombre}</span>
                <span className="block text-muted">{oficio}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="max-w-[68ch]">
          <strong className="font-extrabold">Mensajero.</strong> Envía la carta a la empresa, y solo cuando tú la apruebas.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        <Tarjeta como="section" aria-labelledby="hacemos" className="grid content-start gap-3">
          <h2 id="hacemos" className="text-2xl">
            Lo que hacemos
          </h2>
          <Lista items={HACEMOS} />
        </Tarjeta>
        <Tarjeta como="section" aria-labelledby="no-hacemos" className="grid content-start gap-3">
          <h2 id="no-hacemos" className="text-2xl">
            Lo que no hacemos
          </h2>
          <Lista items={NO_HACEMOS} />
        </Tarjeta>
      </div>

      <div className="flex flex-wrap gap-3">
        <EnlaceBoton href="/" className="max-sm:w-full">
          Empezar con una foto
        </EnlaceBoton>
        <EnlaceBoton href="/guia" variante="secundario" className="max-sm:w-full">
          Ver la guía completa
        </EnlaceBoton>
      </div>
    </main>
  );
}
