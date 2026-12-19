import { FormEvent, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import {
  deleteCategory,
  saveCategory,
  seedDefaultCategoriesToFirestore,
} from '../../services/catalogService';
import { CategoryItem } from '../../types';

export function AdminCategoriesTab() {
  const { categories, isUsingDefaultCategories, refreshCatalog } = useCatalog();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState(categories.length + 1);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const hasRecommendationsCat = categories.some(
    (c) => c.slug === 'recomendacoes' || c.id === 'recomendacoes'
  );

  const handleEdit = (cat: CategoryItem) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setOrder(cat.order);
    setFeedback(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (isUsingDefaultCategories) {
        await seedDefaultCategoriesToFirestore();
      }
      await saveCategory({ id: editingId || undefined, name, description, order });
      setEditingId(null);
      setName('');
      setDescription('');
      setOrder(categories.length + 2);
      setFeedback({ type: 'success', text: 'Categoria salva com sucesso.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Não foi possível salvar esta categoria.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await seedDefaultCategoriesToFirestore();
      setFeedback({ type: 'success', text: 'As categorias padrão foram salvas no banco.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Erro ao importar categorias padrão.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRecommendationsCategory = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      if (isUsingDefaultCategories) {
        await seedDefaultCategoriesToFirestore();
      } else {
        await saveCategory({
          name: 'Recomendações',
          description: 'Escolhas especiais da curadoria para assistir do início ao fim.',
          order: 1,
        });
      }
      setFeedback({ type: 'success', text: 'Categoria "Recomendações" adicionada.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Erro ao criar categoria Recomendações.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCategory(id);
      setFeedback({ type: 'success', text: 'Categoria removida.' });
      await refreshCatalog();
    } catch {
      setFeedback({ type: 'error', text: 'Erro ao remover categoria.' });
    }
  };

  return (
    <div className="space-y-10">
      {(isUsingDefaultCategories || !hasRecommendationsCat) && (
        <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#cbd9ec]">
            {!hasRecommendationsCat
              ? 'A categoria Recomendações ainda não está na sua lista. Adicione em um clique para criar a linha dela na página inicial.'
              : 'As categorias iniciais (incluindo Recomendações) já estão ativas. Salve-as no banco quando quiser editar ou excluir qualquer uma.'}
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!hasRecommendationsCat && (
              <button
                type="button"
                onClick={handleCreateRecommendationsCategory}
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white whitespace-nowrap shrink-0"
              >
                Criar Recomendações
              </button>
            )}
            {isUsingDefaultCategories && (
              <button
                type="button"
                onClick={handleSeedDefaults}
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl hover:bg-white whitespace-nowrap shrink-0"
              >
                Gravar categorias padrão
              </button>
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-3xl p-6 sm:p-8 space-y-4"
      >
        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#f0f5fc]">
          {editingId ? 'Editar categoria' : 'Nova categoria'}
        </h2>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                : 'border-[#e879a9]/40 bg-[#1e1218] text-[#f5d0de]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-3">
            <label htmlFor="cat-name" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Nome da categoria *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Cinema brasileiro"
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
            />
          </div>
          <div>
            <label htmlFor="cat-order" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
              Ordem na inicial
            </label>
            <input
              id="cat-order"
              type="number"
              min={0}
              max={1000}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cat-desc" className="block text-xs font-medium text-[#c5d4e8] mb-1.5">
            Descrição breve
          </label>
          <input
            id="cat-desc"
            type="text"
            maxLength={280}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f0f5fc]"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060d1c] bg-[#f0f5fc] rounded-xl shadow-[0_10px_24px_-10px_rgba(56,189,248,0.45)] hover:bg-white disabled:opacity-50 transition-all"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Salvando...' : editingId ? 'Salvar categoria' : 'Adicionar categoria'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setName('');
                setDescription('');
              }}
              className="text-xs text-[#8fa4c2] hover:text-white"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="glass-panel rounded-3xl p-6 sm:p-8 divide-y divide-white/10">
        {categories.map((cat) => (
          <div key={cat.id} className="py-4 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-serif text-xl text-[#f4f7fb] break-words">
                <span className="font-mono text-xs text-[#7e92b0] mr-3 tabular-nums">
                  {String(cat.order).padStart(2, '0')}
                </span>
                {cat.name}
              </p>
              {cat.description && (
                <p className="text-xs text-[#9db0cb] mt-0.5 break-words sm:truncate">{cat.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleEdit(cat)}
                aria-label={`Editar ${cat.name}`}
                className="p-2 rounded-xl border border-white/15 text-[#cbd9ec] hover:text-white hover:bg-white/10"
              >
                <Pencil className="w-4 h-4" />
              </button>
              {!isUsingDefaultCategories && (
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id)}
                  aria-label={`Excluir ${cat.name}`}
                  className="p-2 rounded-xl border border-white/15 text-[#e879a9] hover:bg-[#db2777]/20"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
