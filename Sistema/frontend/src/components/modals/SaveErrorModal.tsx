import { ShieldAlert, AlertTriangle, X, ShieldX } from 'lucide-react';

interface SaveErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  errorMessage: string;
}

export default function SaveErrorModal({
  isOpen,
  onClose,
  title = 'No Se Pudo Guardar',
  errorMessage,
}: SaveErrorModalProps) {
  if (!isOpen) return null;

  const isPermissionDenied =
    errorMessage.toLowerCase().includes('acceso denegado') ||
    errorMessage.toLowerCase().includes('no tiene permiso') ||
    errorMessage.toLowerCase().includes('rol') ||
    errorMessage.toLowerCase().includes('403') ||
    errorMessage.toLowerCase().includes('401');

  return (
    <div className="fixed inset-0 view-modal z-[120] flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-md animate-fade-in text-left font-sans select-none">
      <div className="w-full max-w-md flex flex-col border border-rose-300 dark:border-rose-500/35 rounded-2xl shadow-2xl relative overflow-hidden bg-white dark:bg-[#0b1528] text-[#0f172a] dark:text-[#f1f5f9]">
        {/* Línea superior de acento */}
        <div className="h-1.5 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 w-full shrink-0" />

        {/* Cabecera */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-[#e2e8f0] dark:border-[#182947] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 text-rose-700 dark:text-rose-400 rounded-xl">
              {isPermissionDenied ? <ShieldX size={20} /> : <ShieldAlert size={20} />}
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0f172a] dark:text-[#f1f5f9] uppercase tracking-wider">
                {isPermissionDenied ? 'Acceso Denegado' : title}
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-400 font-semibold">
                {isPermissionDenied
                  ? 'Permisos insuficientes para modificar datos'
                  : 'No se pudo sincronizar con SQL Server'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#14233f] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white transition-colors"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6 space-y-4">
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 rounded-xl text-rose-900 dark:text-rose-200 text-xs font-semibold leading-relaxed flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="font-bold text-rose-800 dark:text-rose-300">Detalle del Error:</p>
              <p className="text-[#1e293b] dark:text-[#e2e8f0] font-medium break-words">
                {errorMessage}
              </p>
            </div>
          </div>

          <div className="p-3 bg-[#f8fafc] dark:bg-[#071022] border border-[#e2e8f0] dark:border-[#1e3354] rounded-xl text-[11px] text-[#475569] dark:text-[#94a3b8] text-center leading-normal">
            <span className="font-bold text-[#0f172a] dark:text-[#e2e8f0]">Nota:</span> Tus borradores locales se mantienen seguros en sesión y no se han perdido.
          </div>
        </div>

        {/* Pie */}
        <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#071022] flex justify-center shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black tracking-wide transition-all shadow-sm active:scale-95 flex items-center justify-center gap-2 uppercase border border-rose-700 dark:border-rose-400/30"
          >
            <span>Entendido, Regresar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
