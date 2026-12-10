'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { RELATO_MAX, RELATO_MIN, type Pais } from '@/contracts';
import { GrabadorVoz } from './GrabadorVoz';
import { SelectorFoto } from './SelectorFoto';
import { guardarPersona, guardarRelato, leerPersona, leerRelato } from './borrador';
import { ErrorApi, crearCaso } from './clienteApi';
import type { NotaDeVoz } from './grabacion';
import { SIN_CONEXION, comprobante } from './textos';
import { enLista, loQueFalta } from './validarInicio';

const NOMBRE_PAIS: Readonly<Record<Pais, string>> = { MX: '🇲🇽 México', CL: '🇨🇱 Chile' };

type Props = {
  /** Países activos. Con uno solo no se pregunta. */
  paises: readonly Pais[];
};

export function FormularioRelato({ paises }: Props) {
  const router = useRouter();
  const [pais, setPais] = useState<Pais>(paises[0] ?? 'MX');
  const [relato, setRelato] = useState('');
  const [nota, setNota] = useState<NotaDeVoz | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Hasta restaurar lo guardado los campos no reciben texto: así nada de lo escrito se pisa.
  const [restaurado, setRestaurado] = useState(false);
  const doc = comprobante(pais);
  const bloqueado = enviando || !restaurado;

  // Lo que el navegador recuerda se lee después de montar: el servidor no lo conoce.
  useEffect(() => {
    const persona = leerPersona();
    setNombre(persona.nombre);
    setCorreo(persona.correo);
    setRelato(leerRelato());
    setRestaurado(true);
  }, []);

  const falta = loQueFalta({ relato, tieneNotaDeVoz: nota !== null, tieneFoto: foto !== null, nombre, correo }, pais);
  const listo = falta.length === 0;

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!listo || !foto || enviando) return;
    setEnviando(true);
    setError(null);
    guardarPersona({ nombre: nombre.trim(), correo: correo.trim() });
    guardarRelato(relato);

    const datos = new FormData();
    datos.set('nombre', nombre.trim());
    datos.set('correo', correo.trim());
    datos.set('pais', pais);
    // Con nota de voz, el texto solo acompaña si alcanza a ser un relato.
    if (!nota || relato.trim().length >= RELATO_MIN) datos.set('relato', relato.trim());
    if (nota) datos.set('audio', nota.archivo, nota.archivo.name);
    datos.set('boleta', foto, foto.name);
    try {
      const { id } = await crearCaso(datos);
      router.push(`/caso/${encodeURIComponent(id)}`);
      // El botón sigue apagado mientras se abre la página del caso.
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : SIN_CONEXION);
      setEnviando(false);
    }
  };

  const campo = 'min-h-12 w-full rounded-xl border border-borde bg-papel px-3 py-2.5 placeholder:text-tinta-suave/80';

  return (
    <form onSubmit={e => void enviar(e)} noValidate className="flex flex-col gap-7">
      <section className="flex flex-col gap-2.5" aria-labelledby="paso-relato">
        <h2 id="paso-relato" className="text-xl font-bold">1. Cuéntanos qué pasó</h2>
        <textarea
          value={relato}
          onChange={e => setRelato(e.target.value)}
          onBlur={() => guardarRelato(relato)}
          rows={6}
          maxLength={RELATO_MAX}
          disabled={bloqueado}
          aria-labelledby="paso-relato"
          aria-describedby="ayuda-relato"
          placeholder="Ejemplo: El 21 de noviembre compré una pantalla en Coppel. A las dos semanas dejó de encender. Quiero que me la cambien."
          className={`${campo} resize-y leading-relaxed`}
        />
        <p id="ayuda-relato" className="text-tinta-suave">
          Di qué compraste, cuándo, qué falló y qué quieres: cambio, reparación o tu dinero.
        </p>
        <GrabadorVoz nota={nota} onCambio={setNota} deshabilitado={enviando} />
      </section>

      <section className="flex flex-col gap-2.5" aria-labelledby="paso-foto">
        <h2 id="paso-foto" className="text-xl font-bold">2. Sube la foto de tu {doc}</h2>
        <SelectorFoto pais={pais} onCambio={setFoto} deshabilitado={enviando} />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="paso-persona">
        <h2 id="paso-persona" className="text-xl font-bold">3. ¿A nombre de quién va el reclamo?</h2>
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
        <p className="text-tinta-suave">
          La tienda te responderá a este correo. No pedimos {pais === 'CL' ? 'RUT' : 'CURP'} ni otros datos.
        </p>

        {paises.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">¿Dónde compraste?</legend>
            <div className="grid grid-cols-2 gap-2">
              {paises.map(p => (
                <label
                  key={p}
                  className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-3 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-acento ${p === pais ? 'border-acento bg-acento-suave text-acento-fuerte' : 'border-borde bg-papel'}`}
                >
                  <input type="radio" name="pais" value={p} checked={p === pais} onChange={() => setPais(p)} disabled={bloqueado} className="sr-only" />
                  {NOMBRE_PAIS[p]}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <div className="flex flex-col gap-2.5">
        {error && <p role="alert" className="aviso-rojo">{error}</p>}
        <button type="submit" className="boton" disabled={!listo || enviando}>
          {enviando ? 'Enviando…' : 'Hacer mi reclamo'}
        </button>
        {!listo && !enviando && <p className="text-center text-tinta-suave">Te falta: {enLista(falta)}.</p>}
        <p className="text-center text-tinta-suave">No se envía nada sin que tú lo apruebes.</p>
      </div>
    </form>
  );
}
