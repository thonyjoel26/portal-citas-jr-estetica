import Header from "@/components/Header";

export const metadata = { title: "Política de privacidad" };

export default function Privacidad() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-md px-4 pb-16 text-[15px] leading-relaxed">
        <h1 className="mt-4 font-display text-[26px] font-semibold leading-tight">Política de privacidad</h1>
        <div className="mt-4 space-y-4">
          <p>Al reservar una cita, el centro recibe tu <b>nombre, número de cédula o documento, número de celular</b> y, si la indicas, la <b>cirugía</b> por la que te atiendes.</p>
          <p><b>Para qué los usamos:</b> solo para agendar y administrar tus citas, enviarte recordatorios por WhatsApp, darte el código de acceso del edificio y llevar el registro de tus sesiones.</p>
          <p><b>Quién los ve:</b> únicamente el personal del centro. No los vendemos ni los compartimos con terceros, salvo obligación legal.</p>
          <p><b>Cómo los protegemos:</b> se guardan en una base de datos protegida. Para ver o cambiar tu cita se piden tu cédula o documento y los últimos 4 dígitos de tu celular.</p>
          <p><b>Tus derechos:</b> según la Ley Orgánica de Protección de Datos Personales del Ecuador, puedes pedir ver, corregir, actualizar o eliminar tus datos, u oponerte a su uso. Escríbenos por WhatsApp al centro.</p>
          <p className="text-sm text-muted">Guardamos la fecha y hora en que aceptaste esta política.</p>
        </div>
      </main>
    </>
  );
}
