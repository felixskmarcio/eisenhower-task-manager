import { Link } from "react-router-dom";

const NotFound = () => (
  <main className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-6">
    <div className="text-center max-w-sm">
      <h1 className="text-2xl font-semibold text-[#0f172a] mb-2">Página não encontrada</h1>
      <p className="text-[#556478] mb-6">O endereço que você abriu não existe ou foi movido.</p>
      <Link
        to="/"
        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-[#4f46e5] text-white font-medium hover:bg-[#4338ca]"
      >
        Voltar ao início
      </Link>
    </div>
  </main>
);

export default NotFound;
