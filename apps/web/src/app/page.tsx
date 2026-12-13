import Link from "next/link";

const vistas = [
  { href: "/servidor/diagnostico", titulo: "Diagnóstico", desc: "10 minutos para armar tu ruta" },
  { href: "/servidor/practica", titulo: "Liga Confía", desc: "Casos reales para practicar hoy" },
  { href: "/servidor/lucero", titulo: "Cuéntale a Lucero", desc: "Convierte tu caso en una lección" },
  { href: "/servidor/perfil", titulo: "Mi perfil", desc: "Trayectoria, Luces y calificaciones" },
  { href: "/c/demo", titulo: "QR ciudadano", desc: "Califica la atención que recibiste" },
  { href: "/entidad/1", titulo: "Vista entidad", desc: "Avance y comparación con otras entidades" },
  { href: "/secretaria", titulo: "Secretaría General", desc: "Los 4 indicadores y la línea base real" },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <p className="text-4xl">⭐</p>
      <h1 className="mt-2 text-3xl font-semibold">Confía</h1>
      <p className="mt-1 text-zinc-600">Cuidadores de la Confianza, todos los días.</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {vistas.map((v) => (
          <Link key={v.href} href={v.href} className="rounded-xl border border-amber-200 bg-white p-4 hover:border-amber-400">
            <p className="font-medium">{v.titulo}</p>
            <p className="text-sm text-zinc-500">{v.desc}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
