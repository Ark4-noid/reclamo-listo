/** «Trabajan a la vez»: la pareja de la etapa está trabajando al mismo tiempo. */
export function ALaVez() {
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-prep-bg px-3 py-1 text-[14px] font-bold text-prep-fg">
      <span aria-hidden className="flex gap-0.5">
        <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
        <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:300ms] motion-reduce:animate-none" />
      </span>
      Trabajan a la vez
    </p>
  );
}
