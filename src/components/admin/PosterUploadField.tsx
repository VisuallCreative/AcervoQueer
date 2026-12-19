import { ChangeEvent, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { compressGalleryImageToDataUrl } from '../../utils/imageUpload';

interface PosterUploadFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function PosterUploadField({
  id,
  label,
  value,
  onChange,
  placeholder = 'https://... ou escolha da galeria',
}: PosterUploadFieldProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setProcessing(true);
    try {
      const dataUrl = await compressGalleryImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Não foi possível carregar esta imagem.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const isDataUrl = value.startsWith('data:image/');

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-medium text-[#c5d4e8]">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#38bdf8]/40 bg-[#3b82f6]/15 text-[#cbd9ec] hover:text-white hover:bg-[#3b82f6]/25 transition-colors disabled:opacity-50"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            {processing ? 'Otimizando...' : 'Upload da galeria'}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Remover imagem"
              className="p-1.5 rounded-lg border border-white/15 text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {value && (
          <div className="w-11 h-14 rounded-lg overflow-hidden border border-sky-200/20 bg-[#071022] shrink-0">
            <img
              src={value}
              alt="Prévia da capa"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <input
          id={id}
          type="text"
          maxLength={isDataUrl ? 420000 : 600}
          value={isDataUrl ? 'Imagem enviada da galeria (otimizada)' : value}
          readOnly={isDataUrl}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full h-11 px-3.5 glass-input rounded-xl text-sm ${
            isDataUrl ? 'text-[#7dd3fc] cursor-default' : 'text-[#f0f5fc]'
          }`}
        />
      </div>

      {uploadError && (
        <p role="alert" className="text-xs text-[#e879a9]">
          {uploadError}
        </p>
      )}
    </div>
  );
}
