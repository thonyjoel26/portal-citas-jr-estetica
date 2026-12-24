export interface Compra { numero: number; paquete: number | null }

export default function EsperaAprobacion({ varias = false, compra = null }: { varias?: boolean; compra?: Compra | null }) {
  return (
    <div className="rounded-xl bg-accent-soft p-4 text-sm">
      <p className="font-semibold">{compra ? "Tu paquete ya está completo" : varias ? "Tus citas esperan la aprobación del centro" : "Tu cita espera la aprobación del centro"}</p>
      <p className="mt-1">
        {compra
          ? `Tu paquete${compra.paquete ? ` de ${compra.paquete} drenajes` : ""} ya está completo. Desde el drenaje ${compra.numero} tienes que comprar otro paquete. El centro confirmará tu compra y aprobará la cita.`
          : "Registras varias citas a las que no asististe, por eso el centro debe aprobar esta reserva."}{" "}
        {varias ? "Tus horas quedan apartadas" : "Tu hora queda apartada"} mientras tanto: nadie más puede tomarla{varias ? "s" : ""}.
      </p>
      <p className="mt-1">Cuando la aprueben, tu código QR aparecerá en Mi cita.</p>
    </div>
  );
}
