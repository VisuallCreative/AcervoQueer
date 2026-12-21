import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, Film, Plus, RotateCcw, Search, Sparkles } from 'lucide-react';
import { ClipCard } from '../components/ClipCard';
import { SuggestTitleForm } from '../components/SuggestTitleForm';
import { useCatalog } from '../context/CatalogContext';
import { ProductionType, SortOrder } from '../types';
import { filterAndSortClips, getUniqueRepresentations } from '../utils/catalogFilters';
import { findSimilarClips } from '../utils/fuzzySearch';

export function CatalogPage() {
  const { clips, categories, loading } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [productionType, setProductionType] = useState<'all' | ProductionType>(
    searchParams.get('tipo') === 'filme' || searchParams.get('tipo') === 'serie'
      ? (searchParams.get('tipo') as ProductionType)
      : 'all'
  );
  const [categorySlug, setCategorySlug] = useState(searchParams.get('categoria') || '');
  const [representation, setRepresentation] = useState(searchParams.get('rep') || '');
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    searchParams.get('ordem') === 'oldest' || searchParams.get('ordem') === 'title_asc'
      ? (searchParams.get('ordem') as SortOrder)
      : 'newest'
  );

  const [showSuggestForm, setShowSuggestForm] = useState(false);

  useEffect(() => {
    const paramCat = searchParams.get('categoria') || '';
    const paramSort = searchParams.get('ordem');
    const paramQ = searchParams.get('q');
    if (paramCat !== categorySlug) {
      setCategorySlug(paramCat);
    }
    if (paramSort === 'oldest' || paramSort === 'title_asc' || paramSort === 'newest') {
      setSortOrder(paramSort);
    }
    if (paramQ !== null && paramQ !== search) {
      setSearch(paramQ);
    }
  }, [searchParams]);

  const representations = useMemo(() => getUniqueRepresentations(clips), [clips]);

  const baseFilteredClips = useMemo(
    () =>
      filterAndSortClips(clips, {
        search: '',
        productionType,
        categorySlug,
        representation,
        sortOrder,
      }),
    [clips, productionType, categorySlug, representation, sortOrder]
  );

  const filteredClips = useMemo(
    () =>
      filterAndSortClips(clips, {
        search,
        productionType,
        categorySlug,
        representation,
        sortOrder,
      }),
    [clips, search, productionType, categorySlug, representation, sortOrder]
  );

  const trimmedSearch = search.trim();

  const similarClips = useMemo(() => {
    if (!trimmedSearch || filteredClips.length > 0) return [];
    return findSimilarClips(baseFilteredClips, trimmedSearch, 8);
  }, [baseFilteredClips, trimmedSearch, filteredClips.length]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    productionType !== 'all' ||
    Boolean(categorySlug) ||
    Boolean(representation) ||
    sortOrder !== 'newest';

  const resetFilters = () => {
    setSearch('');
    setProductionType('all');
    setCategorySlug('');
    setRepresentation('');
    setSortOrder('newest');
    setSearchParams({});
  };

  const activeCategoryName = categorySlug
    ? categories.find((c) => c.slug === categorySlug)?.name || categorySlug
    : '';

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14">
      <div className="pb-7">
        <p className="text-xs tracking-[0.14em] text-[#38bdf8] mb-2">Catálogo</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
          {activeCategoryName || 'Filmes e séries completos'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
          Pesquise por título, personagem ou tema e filtre por tipo de produção, categoria e representatividade.
        </p>
      </div>

      {/* Barra de pesquisa e filtros com efeito glass */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <label htmlFor="catalog-search" className="sr-only">
              Pesquisar filmes, séries ou personagens
            </label>
            <Search
              className="w-4 h-4 text-[#9db0cb] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar filme, série ou personagem..."
              className="w-full h-11 pl-10 pr-4 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
            />
          </div>

          <div className="lg:col-span-3 relative">
            <label htmlFor="filter-category" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="filter-category"
              value={categorySlug}
              onChange={(e) => {
                const next = e.target.value;
                setCategorySlug(next);
                const params = new URLSearchParams(searchParams);
                if (next) params.set('categoria', next);
                else params.delete('categoria');
                setSearchParams(params);
              }}
              className="w-full h-11 pl-3.5 pr-9 appearance-none glass-input rounded-xl text-sm text-[#f4f7fb]"
            >
              <option value="">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#9db0cb] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>

          <div className="lg:col-span-2 relative">
            <label htmlFor="filter-rep" className="sr-only">
              Filtrar por representatividade
            </label>
            <select
              id="filter-rep"
              value={representation}
              onChange={(e) => setRepresentation(e.target.value)}
              className="w-full h-11 pl-3.5 pr-9 appearance-none glass-input rounded-xl text-sm text-[#f4f7fb]"
            >
              <option value="">Representatividade</option>
              {representations.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#9db0cb] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>

          <div className="lg:col-span-2 relative">
            <label htmlFor="filter-sort" className="sr-only">
              Ordenar por
            </label>
            <select
              id="filter-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="w-full h-11 pl-3.5 pr-9 appearance-none glass-input rounded-xl text-sm text-[#f4f7fb]"
            >
              <option value="newest">Mais recentes</option>
              <option value="oldest">Mais antigos</option>
              <option value="title_asc">Título (A–Z)</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#9db0cb] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-1 p-1 bg-black/35 border border-white/10 rounded-xl" role="group" aria-label="Tipo de produção">
            {(
              [
                { value: 'all', label: 'Todos' },
                { value: 'filme', label: 'Filmes' },
                { value: 'serie', label: 'Séries' },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setProductionType(item.value)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  productionType === item.value
                    ? 'bg-[#f4f7fb] text-[#050811] shadow-sm'
                    : 'text-[#9db0cb] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#9db0cb]">
            <span className="tabular-nums">
              {filteredClips.length} {filteredClips.length === 1 ? 'título encontrado' : 'títulos encontrados'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-[#38bdf8] hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-panel rounded-xl p-2 space-y-2.5 animate-pulse">
              <div className="aspect-[2/3] rounded-lg bg-white/5" />
              <div className="h-3.5 w-3/4 bg-white/5 rounded" />
            </div>
          ))}
        </div>
      ) : filteredClips.length === 0 ? (
        <div className="mt-10 space-y-8">
          {similarClips.length > 0 ? (
            <div className="space-y-4">
              <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-2.5 text-sm text-[#cbd9ec]">
                <Sparkles className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
                <span>
                  Não encontramos exatamente <strong className="text-white">“{trimmedSearch}”</strong>. Você quis dizer:
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
                {similarClips.map(({ item: clip }) => (
                  <ClipCard key={`similar-${clip.id}`} clip={clip} />
                ))}
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl py-12 px-6 text-center max-w-2xl mx-auto">
              <Film className="w-10 h-10 text-[#60a5fa]/80 mx-auto mb-4" aria-hidden="true" />
              <h2 className="font-serif text-3xl text-[#f4f7fb]">
                {clips.length === 0
                  ? 'Nenhum filme ou série publicado ainda'
                  : trimmedSearch
                  ? `Não encontramos “${trimmedSearch}”`
                  : 'Nenhum título encontrado aqui'}
              </h2>
              <p className="mt-2.5 text-sm text-[#9db0cb] max-w-md mx-auto leading-relaxed">
                {clips.length === 0
                  ? 'Este catálogo exibe apenas publicações reais. Acesse o painel administrativo para cadastrar o primeiro filme ou série.'
                  : activeCategoryName
                  ? `A categoria “${activeCategoryName}” ainda não possui títulos com os filtros atuais.`
                  : 'Confira se o nome está certo ou envie uma sugestão abaixo para a curadoria adicionar.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-5 py-2.5 text-sm font-medium bg-white/[0.08] border border-white/15 text-[#f4f7fb] rounded-xl hover:bg-white/[0.14] transition-colors"
                  >
                    Limpar filtros
                  </button>
                )}
                {clips.length === 0 && (
                  <Link
                    to="/admin"
                    className="px-5 py-2.5 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-lg hover:bg-white transition-all"
                  >
                    Ir para o Painel Admin
                  </Link>
                )}
              </div>
            </div>
          )}

          {clips.length > 0 && (
            <div className="max-w-2xl mx-auto">
              <SuggestTitleForm initialTitle={trimmedSearch} />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {filteredClips.map((clip) => (
              <ClipCard key={clip.id} clip={clip} />
            ))}
          </div>

          <div className="max-w-2xl mx-auto">
            {showSuggestForm ? (
              <SuggestTitleForm
                initialTitle={trimmedSearch}
                onCancel={() => setShowSuggestForm(false)}
              />
            ) : (
              <div className="glass-panel rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#9db0cb]">
                  Não encontrou o filme ou série que procura?
                </p>
                <button
                  type="button"
                  onClick={() => setShowSuggestForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 text-[#dbeafe] hover:text-white hover:bg-[#3b82f6]/28 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                  Sugerir um título
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
