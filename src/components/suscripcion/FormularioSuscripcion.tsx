'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BellRing } from 'lucide-react';
import { guardarPersona, leerPersona } from '../borrador';
import { ErrorApi } from '../clienteApi';
import { SIN_CONEXION } from '../textos';
import { enLista } from '../validarInicio';
import { SelectorCaptura } from './SelectorCaptura';
import { crearSuscripcion } from './clienteSuscripcion';
import { loQueFaltaParaRegistrar } from './textosSuscripcion';

/** `/suscripcion`: la captura del correo de bienvenida, el nombre y el correo. */
export function FormularioSuscripcion() {
  const router = useRouter();
  const [captura, setCaptura] = useState<File | null>(null);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Hasta restaurar lo guardado los campos no reciben texto: así nada de lo escrito se pisa.
  const [restaurado, setRestaurado] = useState(false);
  const bloqueado = enviando || !restaurado;

  // El nombre y el correo que el navegador recuerda del inicio de reclamos.
  useEffect(() => {
    const persona = leerPersona();
    setNombre(persona.nombre);
    setCorreo(persona.correo);
    setRestaurado(true);
  }, []);

  const falta = loQueFaltaParaRegistrar({ tieneCaptura: captura !== null, nombre, correo });
  const listo = falta.length === 0;

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!listo || !captura || enviando) return;
    setEnviando(true);
    setError(null);
    guardarPersona({ nombre: nombre.trim(), correo: correo.trim() });

    const datos = new FormData();
    datos.set('nombre', nombre.trim());
    datos.set('correo', correo.trim());
    datos.set('captura', captura, captura.name);
    try {
      const { id } = await crearSuscripcion(datos);
      router.push(`/suscripcion/${encodeURIComponent(id)}`);
      // El botón sigue apagado mientras se abre la página del registro.
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : SIN_CONEXION);
      setEnviando(false);
    }
  };

  const campo = 'min-h-12 w-full rounded-xl border border-borde bg-papel px-3 py-2.5 placeholder:text-tinta-suave/80';

  return (
    <form onSubmit={e => void enviar(e)} noValidate className="flex flex-col gap-7">
      <section className="flex flex-col gap-2.5" aria-labelledby="paso-captura">
        <h2 id="paso-captura" className="text-xl font-bold">1. Sube la captura del correo</h2>
        <SelectorCaptura onCambio={setCaptura} deshabilitado={enviando} />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="paso-aviso">
        <h2 id="paso-aviso" className="text-xl font-bold">2. ¿A quién le avisamos?</h2>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tu nombre</span>
          <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            autoComplete="name"
            maxLength={80}
            disabled={bloqueado}
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tu correo</span>
          <input
            type="email"
            inputMode="email"
            value={correo}
            onChange={e => setCorreo(e.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            disabled={bloqueado}
            className={campo}
          />
        </label>
      </section>

      <div className="flex flex-col gap-2.5">
        {error && <p role="alert" className="aviso-rojo">{error}</p>}
        <button type="submit" className="boton" disabled={!listo || enviando}>
          {enviando ? 'Enviando…' : <><BellRing aria-hidden className="size-5" /> Avísame a tiempo</>}
        </button>
        {!listo && !enviando && <p className="text-center text-tinta-suave">Te falta: {enLista(falta)}.</p>}
        <p className="text-center text-tinta-suave">No cancelamos nada sin que tú lo decidas. Por ahora, solo cobros de los próximos 30 días.</p>
      </div>
    </form>
  );
}
