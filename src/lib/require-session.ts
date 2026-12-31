import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";

// Primera línea de toda Server Action del panel. Una acción es un pedido HTTP
// que cualquiera puede enviar, esté o no la pantalla protegida: tiene que
// comprobar la sesión por su cuenta y no confiar solo en proxy.ts.
//
// redirect() corta la ejecución lanzando un error: llamarla fuera de try/catch.
export async function requireSession() {
  const session = await getSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}
