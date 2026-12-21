import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { PersonalizedRecommendationsSection } from '../components/PersonalizedRecommendationsSection';
import { RecommendationCard } from '../components/RecommendationCard';
import { useCatalog } from '../context/CatalogContext';
import { ProductionType } from '../types';

export function RecommendationsPage() {
  const { recommendations } = useCatalog();
  const [typeFilter, setTypeFilter] = useState<'all' | ProductionType>('all');

  const filtered = recommendations.filter((rec) =>
    typeFilter === 'all' ? true : rec.productionType === typeFilter
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14">
      <PersonalizedRecommendationsSection />

      <div className="pt-14 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs tracking-[0.14em] text-[#38bdf8] mb-2">Curadoria autoral</p>
          <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#f4f7fb] leading-tight">
            Indicações editoriais
          </h2>
          <p className="mt-2 text-sm text-[#9db0cb] max-w-2xl leading-relaxed">
            Obras escolhidas a dedo pela sensibilidade, construção de personagens e impacto cultural na representatividade LGBTQIAPN+.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 glass-panel rounded-xl w-fit" role="group" aria-label="Filtrar recomendações">
          {(
            [
              { value: 'all', label: 'Todas' },
              { value: 'filme', label: 'Filmes' },
              { value: 'serie', label: 'Séries' },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTypeFilter(item.value)}
              className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                typeFilter === item.value
                  ? 'bg-[#f4f7fb] text-[#050811] shadow-sm'
                  : 'text-[#9db0cb] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-3xl py-16 px-6 text-center max-w-2xl mx-auto">
          <Sparkles className="w-10 h-10 text-[#60a5fa]/80 mx-auto mb-4" aria-hidden="true" />
          <h2 className="font-serif text-3xl text-[#f4f7fb]">
            Nenhuma recomendação cadastrada ainda
          </h2>
          <p className="mt-2.5 text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
            Adicione suas indicações reais de filmes e séries pelo painel administrativo.
          </p>
          <Link
            to="/admin"
            className="mt-6 inline-flex items-center px-5 py-2.5 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-lg hover:bg-white transition-all"
          >
            Adicionar recomendação
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((rec) => (
            <RecommendationCard key={rec.id} recommendation={rec} />
          ))}
        </div>
      )}
    </div>
  );
}
