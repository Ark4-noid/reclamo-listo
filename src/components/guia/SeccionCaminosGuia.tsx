import { EjemploGuia } from './EjemploGuia';
import { ListaGuia } from './ListaGuia';
import { SeccionGuia } from './SeccionGuia';
import type { ConfigGuia } from './secciones';

type Camino = {
  id: string;
  activo: boolean;
  titulo: string;
  cuando: string;
  foto: string;
  pasos: readonly string[];
  recibes: string;
  ejemplo: string;
};

function caminos(config: ConfigGuia): readonly Camino[] {
  return [
    {
      id: 'camino-ticket',
      activo: true,
      titulo: 'Ticket o compra con problema',
      cuando: 'Compraste algo y falló, llegó mal o no es lo que te ofrecieron. Es el camino que muestra el video.',
      foto: 'El ticket o comprobante de la compra, donde se lean la tienda, la fecha, el producto y el monto.',
      pasos: [
        'Subes la foto del ticket y cuentas qué pasó, por escrito o con tu voz.',
        'El equipo lee el ticket, lo cruza con tu relato, revisa si sigues en plazo y busca el canal oficial de la tienda.',
        'Ves el veredicto («Sí, tienes derecho a reclamar» y cuántos días te quedan) y la carta completa. Puedes editarla.',
        'Escribes tu nombre y tu correo y tocas «Aprobar y enviar». En esta demostración el correo llega a un buzón de prueba.',
        'Cuando toca el seguimiento, la app te pregunta si te respondieron. Si no, te deja lista tu queja ante Profeco.',
      ],
      recibes:
        'Una carta de reclamo por garantía, en pantalla y en PDF, con los artículos de la Ley Federal de Protección al Consumidor que aplican; un recordatorio de seguimiento y, si hace falta, el texto y los pasos de tu queja.',
      ejemplo:
        'Mariana compró una pantalla de 55" en «Tienda Centro» por $8,999.00. Se la entregaron el 23 de noviembre y el 7 de diciembre dejó de encender. Su carta pide el cambio por una nueva.',
    },
    {
      id: 'camino-suscripcion',
      activo: config.suscripciones,
      titulo: 'Suscripción o prueba gratis',
      cuando: 'Activaste una prueba gratis o una suscripción y no quieres que el cobro te tome por sorpresa. Se llama «Cancela a tiempo».',
      foto: 'La captura del correo de bienvenida o de confirmación, donde aparezcan el servicio, el monto y la fecha del cobro.',
      pasos: [
        'Subes la captura. Aquí no hace falta que cuentes nada: el caso arranca solo.',
        'Leemos el servicio, el monto y la fecha del cobro, y te los mostramos para que los confirmes.',
        'Dejas un correo para el aviso y tocas «Avísame aquí».',
        'Un día antes del cobro te avisamos, con dos opciones: «Cancelar» o «Mantener».',
        'Si eliges cancelar, queda enviada la solicitud (en esta demostración, al buzón de prueba) y te damos el enlace para terminar la cancelación en tu cuenta. Nosotros no entramos a ella.',
      ],
      recibes: 'Un aviso antes de que te cobren y la cancelación preparada, para que decidas con un toque.',
      ejemplo:
        'Mariana activó una prueba gratis de «Cine Demo». El 19 de diciembre le cobrarían $149.00; el aviso le llega el 18 y ella elige «Cancelar». En esta demostración solo reconocemos ese servicio de prueba.',
    },
    {
      id: 'camino-vuelo',
      activo: config.vuelos,
      titulo: 'Vuelo retrasado o cancelado',
      cuando: 'Tu vuelo salió tarde o se canceló y quieres pedirle a la aerolínea lo que te corresponde.',
      foto: 'Tu pase de abordar, donde se lean la aerolínea, el número de vuelo, la ruta y la fecha.',
      pasos: [
        'Subes el pase de abordar y cuentas qué pasó.',
        'Contestas cuatro preguntas: cuánto pagaste, cuánto se retrasó, cuál fue la causa y qué prefieres.',
        'El equipo calcula lo que puedes pedir según la Ley de Aviación Civil y escribe la carta.',
        'Revisas la carta, con el monto que pides, y tocas «Aprobar y enviar». En esta demostración el correo llega a un buzón de prueba.',
        'Cuando toca el seguimiento, respondes si te contestaron. Si no, te queda lista tu queja ante Profeco.',
      ],
      recibes: 'Un reclamo a la aerolínea, en pantalla y en PDF, con el artículo de la ley y el monto que pides; un recordatorio y, si hace falta, tu queja preparada.',
      ejemplo:
        'El vuelo AD 214 de «Aero Demo», de Ciudad de México a Guadalajara, se canceló. El boleto de Mariana costó $1,749.00 y ella prefiere el reembolso. En esta demostración solo reconocemos esa aerolínea de prueba.',
    },
    {
      id: 'camino-cobro',
      activo: config.cobros,
      titulo: 'Cobro repetido o que no reconoces',
      cuando: 'En tu estado de cuenta aparece un cargo dos veces, o uno que no reconoces.',
      foto: 'El estado de cuenta, o la parte donde se ven los movimientos con comercio, fecha y monto.',
      pasos: [
        'Subes el estado de cuenta y cuentas qué pasó.',
        'El equipo lee los movimientos y marca con «Posible repetido» los que se parecen entre sí.',
        'Tú eliges cuál cobro reclamar. Nunca lo elegimos por ti, aunque tu relato lo mencione.',
        'Según el caso, el equipo prepara el reclamo al comercio o la solicitud de aclaración al banco, y te dice hasta cuándo puedes pedirla.',
        'Firmas con tu nombre y tu correo y apruebas. En esta demostración el correo llega a un buzón de prueba.',
        'Si no te responden, te queda lista tu queja: ante Profeco si es un comercio, o ante la Condusef si es un banco.',
      ],
      recibes: 'Un reclamo al comercio o una solicitud de aclaración al banco, en pantalla y en PDF, con el cobro exacto y el monto que pides que te devuelvan.',
      ejemplo:
        'En el estado de cuenta de Mariana, de «Banco Demo», aparecen dos cargos de $1,299.00 de «Tienda Centro» el mismo día. Ella marca el segundo y pide que se lo devuelvan.',
    },
    {
      id: 'camino-plazos',
      activo: config.plazos,
      titulo: 'Plazos: guardar tus fechas límite',
      cuando: 'Compraste algo y todavía no hay un problema, pero quieres saber hasta cuándo puedes arrepentirte o usar la garantía.',
      foto: 'El ticket de la compra. No guardamos la foto, ni relato ni carta: solo la tienda, el producto y las fechas.',
      pasos: [
        'Subes el ticket.',
        'En lugar de hacer un reclamo, tocas «Solo guardar mis plazos».',
        'Ves cada plazo con su fecha límite: para arrepentirte de la compra, cuando aplica, y para usar la garantía.',
        'Si quieres, dejas un correo para que te avisemos antes de que venza cada uno.',
        'Tus plazos quedan en una página propia, con su enlace y en «Mis casos».',
      ],
      recibes:
        'Tus fechas límite en una página que puedes volver a abrir, y avisos antes de que venzan. Los avisos salen en una revisión diaria, no al instante, y en esta demostración solo llegan a las direcciones del buzón de prueba.',
      ejemplo:
        'Mariana compró una licuadora en línea en «Tienda Centro» y guarda sus plazos. La app le muestra hasta qué día puede arrepentirse de la compra y hasta cuándo le sirve la garantía.',
    },
  ];
}

const ROTULO = 'pb-1 text-[0.8125rem] font-bold tracking-[0.08em] text-muted uppercase';

type Props = { config: ConfigGuia };

/**
 * Los caminos que la app atiende hoy, según las mismas banderas que la entrada. Todos con el mismo detalle:
 * cuándo usarlo, qué foto subir, qué pasa paso a paso, qué recibes y un ejemplo ficticio.
 */
export function SeccionCaminosGuia({ config }: Props) {
  const activos = caminos(config).filter(c => c.activo);
  return (
    <SeccionGuia id="caminos">
      <p>
        El video muestra un solo camino, el del ticket. La app atiende más, y no tienes que elegir: lo decide por la foto
        que subes. Las personas, las empresas y los montos de los ejemplos son inventados.
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {activos.map(({ id, titulo }) => (
          <li key={id}>
            <a href={`#${id}`} className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">
              {titulo}
            </a>
          </li>
        ))}
      </ul>
      <div className="grid gap-10">
        {activos.map(({ id, titulo, cuando, foto, pasos, recibes, ejemplo }) => (
          <article key={id} id={id} aria-labelledby={`titulo-${id}`} className="grid max-w-[68ch] scroll-mt-6 gap-4">
            <h3 id={`titulo-${id}`} className="text-2xl">
              {titulo}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className={ROTULO}>Cuándo usarlo</h4>
                <p>{cuando}</p>
              </div>
              <div>
                <h4 className={ROTULO}>Qué foto subir</h4>
                <p>{foto}</p>
              </div>
            </div>
            <div>
              <h4 className={ROTULO}>Qué pasa, paso a paso</h4>
              <ListaGuia ordenada items={pasos} />
            </div>
            <div>
              <h4 className={ROTULO}>Qué recibes</h4>
              <p>{recibes}</p>
            </div>
            <EjemploGuia>{ejemplo}</EjemploGuia>
          </article>
        ))}
      </div>
    </SeccionGuia>
  );
}
