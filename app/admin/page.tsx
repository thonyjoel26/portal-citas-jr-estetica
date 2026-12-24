import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin, isEnfermeria } from "@/lib/auth";
import { usandoBaseReal } from "@/lib/backend";
import Login from "./Login";
import Panel from "./Panel";

export const metadata = { title: "Panel de administración" };

async function Contenido() {
  if (!(await isAdmin())) {
    if (await isEnfermeria()) redirect("/enfermeria");
    return <Login />;
  }
  return <Panel modoPrueba={!usandoBaseReal()} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-muted">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}
