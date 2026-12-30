import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Dernier filet de sécurité : une erreur d'affichage ne laisse pas un écran blanc. Les données ne sont pas touchées ; on propose de recharger ou d'exporter une sauvegarde. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Erreur d\'affichage', error, info.componentStack); }
  private exportNow = () => {
    try {
      const raw = localStorage.getItem('jardin3d:garden:v1'); if (!raw) return;
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'jardin-sauvegarde-secours.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch { /* rien de plus à tenter */ }
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#f4f1e6] p-6 text-center text-[#14301f]">
        <h1 className="text-xl font-extrabold">Oups, un affichage a planté</h1>
        <p className="max-w-sm text-sm">Vos données ne sont pas perdues : elles sont enregistrées sur cet appareil. Rechargez l'application ; si le problème revient, téléchargez d'abord une sauvegarde de secours.</p>
        <div className="flex flex-wrap justify-center gap-2 text-sm font-bold">
          <button onClick={() => location.reload()} className="rounded-full bg-[#2f6b3f] px-5 py-2.5 text-white">Recharger</button>
          <button onClick={this.exportNow} className="rounded-full bg-white px-5 py-2.5">Sauvegarde de secours (.json)</button>
        </div>
        <p className="max-w-sm break-words text-[11px] text-slate-500">{String(this.state.error.message).slice(0, 200)}</p>
      </div>);
  }
}
