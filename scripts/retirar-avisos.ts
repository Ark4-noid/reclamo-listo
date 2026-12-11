// Retroceso del módulo «Cancela a tiempo» (docs/spec/suscripciones/03-plan-construccion.md, sección 8):
// cancela en el proveedor de correo todo aviso programado que todavía no salió y lo marca `cancelado`.
//
// Uso:  npm run retirar-avisos
//
// Se ejecuta ANTES de apagar SUSCRIPCIONES: con las rutas en 404, un aviso que llegara después llevaría
// a una página que no existe. Toma las claves de .env.local (o del entorno) y trabaja contra ese entorno.
// No imprime direcciones ni contenido: solo cuántos avisos retiró y los ids que fallaron.
// Termina con código distinto de cero si la bandera está apagada o si algún aviso no se pudo retirar.
import { existsSync } from 'node:fs';
import { obtenerContenedor } from '@/lib/container';

for (const archivo of ['.env.local', '.env']) {
  if (existsSync(archivo)) process.loadEnvFile(archivo);
}

async function main(): Promise<number> {
  const modulo = obtenerContenedor().suscripciones;
  if (!modulo) {
    console.error('SUSCRIPCIONES está apagada: no hay nada que retirar desde aquí. Enciéndela (SUSCRIPCIONES=1) y repite.');
    return 2;
  }
  const { cancelados, fallidos } = await modulo.retirarAvisos(modulo.servicios);
  console.log(`Avisos retirados: ${cancelados}`);
  if (fallidos.length > 0) {
    console.error(`No se pudieron retirar ${fallidos.length}: ${fallidos.join(', ')}`);
    console.error('Repite el comando. Si siguen fallando, cancélalos a mano en el panel del proveedor de correo.');
    return 1;
  }
  console.log('Comprueba en el panel del proveedor de correo que no quedan correos programados con asunto «… te cobra …».');
  return 0;
}

main().then(
  codigo => process.exit(codigo),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
