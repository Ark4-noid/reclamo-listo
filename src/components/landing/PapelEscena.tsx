import css from './landing.module.css';

export type Papel = 'ticket' | 'pase' | 'sobre' | 'estado';

/** Dibujos propios de los cuatro papeles que la app recibe. Toman sus colores de los tokens: sirven en claro y en oscuro. */
const TRAZOS: Readonly<Record<Papel, string>> = {
  // ticket con el borde de abajo dentado
  ticket:
    '<path class="hoja" d="M14 6h72v118l-9-8-9 8-9-8-9 8-9-8-9 8-9-8-9 8z"/><path class="linea" d="M26 26h48M26 40h30M26 54h40M26 68h24"/><path class="tinta" d="M26 90h18M62 90h12"/><circle class="sello" cx="72" cy="26" r="0"/>',
  // pase de abordar con su talón
  pase:
    '<path class="hoja" d="M8 30a8 8 0 0 1 8-8h108a8 8 0 0 1 8 8v14a8 8 0 0 0 0 16v14a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8V60a8 8 0 0 0 0-16z"/><path class="corte" d="M98 26v52"/><path class="linea" d="M22 40h34M22 68h22M108 40h14M108 68h14"/><path class="tinta" d="M22 54h14M66 54h14"/><path class="acento" d="M45 54h12m-4-4 4 4-4 4" fill="none"/>',
  // sobre cerrado con sello
  sobre:
    '<rect class="hoja" x="8" y="20" width="124" height="84" rx="8"/><path class="linea" d="M10 26l60 44 60-44"/><circle class="sello" cx="70" cy="70" r="11"/>',
  // estado de cuenta con dos cargos iguales marcados
  estado:
    '<path class="hoja" d="M14 8h56l20 20v96H14z"/><path class="linea" d="M70 8v20h20M26 44h22M26 100h30"/><rect class="marca" x="22" y="56" width="60" height="12" rx="3"/><rect class="marca" x="22" y="74" width="60" height="12" rx="3"/><path class="tinta" d="M28 62h20M64 62h12M28 80h20M64 80h12"/>',
};

const CAJA: Readonly<Record<Papel, string>> = { ticket: '0 0 100 132', pase: '0 0 140 100', sobre: '0 0 140 124', estado: '0 0 104 132' };

/** Un papel de la escena. Decorativo: lo que representa ya está escrito en la página. */
export function PapelEscena({ papel }: { papel: Papel }) {
  return (
    <svg
      viewBox={CAJA[papel]}
      aria-hidden
      focusable="false"
      className={css.papel}
      data-papel={papel}
      dangerouslySetInnerHTML={{ __html: TRAZOS[papel] }}
    />
  );
}
