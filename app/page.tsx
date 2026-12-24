import { Suspense } from "react";
import Header from "@/components/Header";
import Reservar from "./Reservar";
import { CentroInfo, Indicaciones, MapaCentro } from "@/components/Centro";
import { ComoFunciona, Pie, Portada, Ventajas } from "@/components/Portada";

export default function Home() {
  return (
    <>
      <Header actual="reservar" />
      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-6 pb-16 md:max-w-5xl md:px-8 md:pt-10 lg:max-w-6xl">
        <Portada titulo="Reserva tu drenaje"
          texto="Elige el día y la hora. Al confirmar te damos el QR para subir en el ascensor." />

        <section aria-label="Reservar cita">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface-high" />}>
            <Reservar />
          </Suspense>
        </section>

        <Ventajas />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-4">
            <CentroInfo />
            <MapaCentro />
          </div>
          <ComoFunciona />
          <Indicaciones />
        </div>
      </main>
      <Pie />
    </>
  );
}
