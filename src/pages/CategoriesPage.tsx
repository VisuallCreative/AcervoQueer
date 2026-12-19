import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';

export function CategoriesPage() {
  const { categories, clips } = useCatalog();

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14">
      <div className="pb-8">
        <p className="text-xs tracking-[0.14em] text-[#38bdf8] mb-2">Organização temática</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
          Categorias do Acervo Queer
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
          Navegue pelas coleções organizadas por formato, identidade, afeto e impacto emocional.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const count = clips.filter((c) => c.categoryIds.includes(cat.slug)).length;
          return (
            <Link
              key={cat.id}
              to={`/catalogo?categoria=${encodeURIComponent(cat.slug)}`}
              className="group glass-card rounded-2xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-serif text-2xl font-medium text-[#f4f7fb] group-hover:text-white transition-colors leading-snug">
                  {cat.name}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#7dd3fc] bg-[#3b82f6]/15 border border-[#38bdf8]/25 px-2.5 py-0.5 rounded-lg shrink-0">
                  {count}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#9db0cb] leading-relaxed line-clamp-2">
                  {cat.description || 'Explore os filmes e séries reunidos nesta categoria.'}
                </p>
                <ArrowRight className="w-4 h-4 text-[#9db0cb] group-hover:text-[#38bdf8] group-hover:translate-x-1 transition-all shrink-0 mb-0.5" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
