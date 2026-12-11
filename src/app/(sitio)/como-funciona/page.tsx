import type { Metadata } from 'next';
import {
  AudioLines,
  BookOpenCheck,
  Camera,
  CircleCheck,
  Lock,
  MailX,
  PenLine,
  ReceiptText,
  Search,
  Send,
  ShieldCheck,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';

export const metadata: Metadata = { title: 'Cómo funciona · Reclamo Listo' };

const PASOS: readonly { Icono: LucideIcon; titulo: string; texto: string }[] = [
  {
    Icono: Camera,
    titulo: 'Subes una foto',
    texto: 'Tu ticket, la captura de un correo o lo que tengas. Nos cuentas qué pasó con tu voz o por escrito.',
  },
  {
    Icono: Users,
    titulo: 'El equipo prepara todo',
    texto: 'Leen tu foto, buscan la ley que te respalda y a dónde enviar, y escriben la carta. Lo ves paso a paso.',
  },
  {
    Icono: CircleCheck,
    titulo: 'Tú apruebas',
    texto: 'Revisas la carta y la apruebas con un botón. Sin tu aprobación no se envía nada.',
  },
];

const EQUIPO: readonly { Icono: LucideIcon; nombre: string; oficio: string }[] = [
  { Icono: AudioLines, nombre: 'Escucha', oficio: 'Entiende lo que contaste' },
  { Icono: ReceiptText, nombre: 'Lector', oficio: 'Lee tu foto' },
  { Icono: Workflow, nombre: 'Coordinador', oficio: 'Reparte el trabajo' },
  { Icono: BookOpenCheck, nombre: 'Derechos', oficio: 'Busca qué ley te respalda' },
  { Icono: Search, nombre: 'Detective', oficio: 'Encuentra dónde reclamar' },
  { Icono: PenLine, nombre: 'Redactor', oficio: 'Escribe tu carta' },
  { Icono: ShieldCheck, nombre: 'Revisor', oficio: 'Cuida el tono y los datos' },
  { Icono: Send, nombre: 'Mensajero', oficio: 'Envía la carta a la empresa' },
];

const HACEMOS = [
  'Escribimos tu reclamo con la ley que te respalda, y cada artículo lleva su fuente.',
  'Lo enviamos a la empresa cuando tú lo apruebas.',
  'Te recordamos revisar si te respondieron.',
  'Si no te responden, te dejamos listos el texto y los pasos para acudir a la autoridad.',
] as const;

const NO_HACEMOS: readonly { Icono: LucideIcon; texto: string }[] = [
  { Icono: MailX, texto: 'No leemos tu correo.' },
  { Icono: Lock, texto: 'No entramos a tus cuentas.' },
  { Icono: X, texto: 'No presentamos nada ante la autoridad: te dejamos el texto y los pasos.' },
];

export default function ComoFunciona() {
  return (
    <main className="mx-auto grid w-full max-w-[1120px] gap-8 px-4 pt-6 pb-10 md:px-6 lg:gap-10 lg:px-8 lg:pt-8">
      <header className="grid max-w-[68ch] gap-3">
        <h1 className="text-3xl font-bold text-balance lg:text-4xl">Cómo funciona</h1>
        <p className="text-lg text-muted">
          Tú traes una foto y nos cuentas qué pasó. El equipo prepara el trámite y tú decides si se envía.
        </p>
      </header>

      <section aria-labelledby="pasos" className="grid gap-4">
        <h2 id="pasos" className="text-2xl font-bold">
          Tres pasos
        </h2>
        <ol className="grid gap-3 lg:grid-cols-3 lg:gap-5">
          {PASOS.map(({ Icono, titulo, texto }, i) => (
            <Tarjeta como="li" key={titulo} className="grid content-start gap-3">
              <span className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icono aria-hidden className="size-[22px]" />
                </span>
                <span className="text-[14px] font-bold text-muted">Paso {i + 1}</span>
              </span>
              <h3 className="text-xl font-bold">{titulo}</h3>
              <p className="max-w-[68ch]">{texto}</p>
            </Tarjeta>
          ))}
        </ol>
      </section>

      <div className="grid gap-8 lg:grid-cols-[7fr_5fr] lg:gap-8">
        <section aria-labelledby="equipo" className="grid content-start gap-4">
          <h2 id="equipo" className="text-2xl font-bold">
            El equipo
          </h2>
          <ul className="grid gap-2.5 md:grid-cols-2">
            {EQUIPO.map(({ Icono, nombre, oficio }) => (
              <li key={nombre} className="flex items-center gap-3 rounded-md border border-line bg-surface px-3 py-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-primary">
                  <Icono aria-hidden className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{nombre}</span>
                  <span className="block text-[15px] text-muted">{oficio}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid content-start gap-5">
          <Tarjeta como="section" aria-labelledby="hacemos" className="grid gap-3">
            <h2 id="hacemos" className="text-xl font-bold">
              Lo que hacemos
            </h2>
            <ul className="grid gap-2">
              {HACEMOS.map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-done-fg" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </Tarjeta>
          <Tarjeta como="section" aria-labelledby="no-hacemos" className="grid gap-3">
            <h2 id="no-hacemos" className="text-xl font-bold">
              Lo que no hacemos
            </h2>
            <ul className="grid gap-2">
              {NO_HACEMOS.map(({ Icono, texto }) => (
                <li key={texto} className="flex items-start gap-2.5">
                  <Icono aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
                  <span>{texto}</span>
                </li>
              ))}
            </ul>
          </Tarjeta>
          <EnlaceBoton href="/" bloque>
            <Camera aria-hidden />
            Empezar con una foto
          </EnlaceBoton>
        </div>
      </div>
    </main>
  );
}
