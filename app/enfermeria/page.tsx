import { Suspense } from "react";
import { isEnfermeria } from "@/lib/auth";
import { redirect } from "next/navigation";
import PanelEnfermeria from "./PanelEnfermeria";

export const metadata = { title: "Enfermería · Panel" };

async function Contenido() {
  if (!(await isEnfermeria())) redirect("/admin");
  return <PanelEnfermeria />;
}

export default function EnfermeriaPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-muted">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}
