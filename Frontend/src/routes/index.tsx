import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "@/routes/AppLayout";
import { RoleGuard } from "@/routes/RoleGuard";
import { AccesoPage } from "@/modules/auth";
import { ClientesPorHorasPage } from "@/modules/operaciones";
import { MensualidadesPage } from "@/modules/mensualidades";
import { CajaPage } from "@/modules/caja";
import { RecibosPage } from "@/modules/recibos";
import { HorariosJornadaPage, TarifasPage } from "@/modules/tarifas";
import { ConfiguracionPage } from "@/modules/configuracion";
import { DashboardPage } from "@/modules/dashboard";
import { ResumenDiaPage } from "@/modules/resumen";
import { UsuariosPage } from "@/modules/usuarios";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <AccesoPage />,
  },
  {
    path: "/",
    element: <AppLayout />,
    children: [
      // Pantallas de todos los usuarios; lo que es solo de administrador lo decide cada una.
      { index: true, element: <ResumenDiaPage /> },
      { path: "horas", element: <ClientesPorHorasPage /> },
      { path: "mensualidades", element: <MensualidadesPage /> },
      { path: "horarios", element: <HorariosJornadaPage /> },
      { path: "tarifas", element: <TarifasPage /> },
      { path: "caja", element: <CajaPage /> },
      { path: "recibos", element: <RecibosPage /> },
      {
        path: "configuracion",
        element: (
          <RoleGuard roles={["admin"]}>
            <ConfiguracionPage />
          </RoleGuard>
        ),
      },
      {
        path: "usuarios",
        element: (
          <RoleGuard roles={["admin"]}>
            <UsuariosPage />
          </RoleGuard>
        ),
      },
      {
        path: "dashboard",
        element: (
          <RoleGuard roles={["admin"]}>
            <DashboardPage />
          </RoleGuard>
        ),
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/login" replace />,
  },
]);
