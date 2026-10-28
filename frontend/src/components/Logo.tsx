// El logo es de un solo color (azul oscuro) y se perdería sobre un fondo oscuro. Por eso hay dos
// versiones del mismo archivo; el CSS muestra solo la que corresponde al tema activo.
export default function Logo({ className = '', alt }: { className?: string; alt: string }) {
  return (
    <>
      <img src="/logo-psi.png" alt={alt} className={`${className} logo--claro`} />
      <img src="/logo-psi-claro.png" alt={alt} className={`${className} logo--oscuro`} />
    </>
  );
}
