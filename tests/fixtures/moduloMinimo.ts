// Una función nueva entrega este archivo y una línea registrarModuloTipo(modulo).
import type { ModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { resultadoEjemplo } from '@/fakes/casoEjemplo';

export function moduloMinimo(tipo: 'retracto' | 'plazos', llamado: (gancho: string) => void): ModuloTipo {
  return {
    ...moduloDefecto, tipo,
    datosFaltantes: c => c.respuestas.fechaEntrega ? [] : [{ campo: 'fechaEntrega', pregunta: '¿Cuándo lo recibiste?' }],
    async procesar(caso, c) {
      llamado('procesar');
      const imagen = c.insumos.imagen;
      c.seguir();
      if (!imagen) throw new Error('Falta imagen');
      const boleta = await c.llamar('lector', { tope: 1000, reserva: 0 }, a => a.lector({ imagen, pais: 'MX' }));
      c.guardarParcial({ boleta });
      if (tipo === 'plazos' && caso.respuestas.intencion !== 'arrepentirse') {
        return { estado: 'plazos_guardados', cambios: { boleta } };
      }
      const datos = { ...resultadoEjemplo(caso.persona?.nombre, c.hoy), boleta };
      const carta = c.modulo.cartaDePlantilla({ ...caso, ...datos }, { hoy: c.hoy, version: 1, nombre: caso.persona?.nombre ?? '[Tu nombre]' });
      return { estado: 'listo_para_aprobar', cambios: { ...datos, ...(tipo === 'plazos' ? { tipo: 'retracto' as const } : {}), carta,
        escalamiento: c.modulo.escalamiento({ ...caso, ...datos }, c.hoy) } };
    },
    validarCarta(caso, hoy) { llamado('validarCarta'); return moduloDefecto.validarCarta(caso, hoy); },
    cartaDePlantilla(caso, entrada) { llamado('cartaDePlantilla'); return moduloDefecto.cartaDePlantilla(caso, entrada); },
    documento(caso, carta) {
      llamado('documento');
      return { ...moduloDefecto.documento(caso, carta), titulo: 'Función de prueba', parrafos: ['Contenido del módulo mínimo.'] };
    },
    avisos(_caso, entrada) {
      llamado('avisos');
      return { programadoPara: new Date(entrada.ahora.getTime() + 2 * 86400_000), correo: { asunto: 'Aviso del módulo mínimo', texto: 'Revisa tu caso.' } };
    },
    resumen(caso, urlBase) { llamado('resumen'); return { ...moduloDefecto.resumen(caso, urlBase), producto: 'Resumen del módulo mínimo' }; },
    escalamiento(caso, hoy) { llamado('escalamiento'); return moduloDefecto.escalamiento(caso, hoy); },
  };
}
