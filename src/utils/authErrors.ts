export function extractAuthErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && code.trim() ? code.trim() : null;
}

export function shouldFallbackToRedirect(error: unknown, isInIframe: boolean): boolean {
  if (isInIframe) return false;
  const code = extractAuthErrorCode(error);
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/internal-error'
  );
}

export function formatAuthErrorMessage(error: unknown, hostname?: string): string {
  const code = extractAuthErrorCode(error);
  const host = (hostname || '').trim();

  switch (code) {
    case 'auth/unauthorized-domain':
      return host
        ? `O domínio ${host} ainda não está autorizado no Firebase Authentication. Adicione-o em Authentication → Settings → Authorized domains.`
        : 'Este domínio ainda não está autorizado no Firebase Authentication. Adicione-o em Authentication → Settings → Authorized domains.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login do Google. Permita pop-ups para este site ou tente abrir no Chrome/Safari.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'O login foi cancelado antes de concluir. Tente novamente.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Este navegador ou aplicativo não permite login com Google aqui. Abra o site no Chrome ou Safari.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com o Google. Verifique sua internet e tente novamente.';
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta cadastrada com este e-mail por outro método de entrada.';
    case 'auth/user-disabled':
      return 'Esta conta Google foi desativada para acesso.';
    case 'auth/internal-error':
      return 'Não foi possível concluir o login com o Google (auth/internal-error). Se estiver usando bloqueador de anúncios, Brave ou navegador interno de aplicativo, desative o bloqueio ou abra no Chrome/Safari e tente novamente.';
    default:
      return code
        ? `Não foi possível entrar com o Google (${code}). Tente novamente.`
        : 'Não foi possível entrar agora. Tente novamente.';
  }
}
