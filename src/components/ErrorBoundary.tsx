import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Acervo Queer ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060d1c] text-[#f0f5fc] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-white/10 bg-[#0a1224] p-8 rounded-lg">
            <p className="text-xs tracking-widest text-[#38bdf8] mb-3">𖤐 Acervo Queer</p>
            <h1 className="font-serif text-3xl font-medium mb-3">
              Não foi possível exibir esta página
            </h1>
            <p className="text-sm text-[#8fa4c2] leading-relaxed mb-6">
              Algo interrompeu a renderização. Você pode recarregar a página ou voltar ao início do acervo.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-5 py-2.5 text-sm font-medium bg-[#f0f5fc] text-[#060d1c] rounded-md hover:bg-white transition-colors"
              >
                Voltar ao início
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 text-sm font-medium border border-white/15 text-[#f0f5fc] rounded-md hover:bg-white/5 transition-colors"
              >
                Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
