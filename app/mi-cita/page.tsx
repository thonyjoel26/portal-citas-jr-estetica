import { Suspense } from "react";
import Header from "@/components/Header";
import MiCita from "./MiCita";
import { CentroInfo, MapaCentro } from "@/components/Centro";
import { ComoFunciona, Pie, Portada } from "@/components/Portada";

export const metadata = { title: "Mi cita" };

export default function Page() {
  return (
    <>
      <Header actual="mi-cita" />
      <main className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)] gap-6 px-4 pt-6 pb-16 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-10 lg:px-8 lg:pt-10">
        <div className="flex flex-col gap-4">
          <Portada titulo="Consulta tu cita"
            texto="Con tu cédula o documento y tu celular ves tu QR del ascensor, cambias la hora o cancelas." />
          <div className="hidden flex-col gap-4 lg:flex">
            <ComoFunciona de="mi-cita" />
            <CentroInfo />
            <MapaCentro />
          </div>
        </div>

        <section aria-label="Buscar mi cita" className="lg:rounded-3xl lg:border lg:border-line lg:bg-surface lg:p-6">
          <div className="hidden lg:block">
            <h2 className="font-display text-2xl font-bold">Busca tu cita</h2>
            <p className="mt-1 text-sm text-muted">No necesitas usuario ni contraseña.</p>
          </div>
          <Suspense fallback={null}>
            <MiCita />
          </Suspense>
        </section>

        <div className="flex flex-col gap-4 lg:hidden">
          <ComoFunciona de="mi-cita" />
          <CentroInfo />
            <MapaCentro />
        </div>
      </main>
      <Pie />
    </>
  );
}
