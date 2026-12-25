import { useRef, useState, type DragEvent } from 'react';

interface UploadZoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
  imageInfo?: string;
}

export function UploadZone({ onFile, disabled, imageInfo }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragover, setDragover] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragover(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <div
      className={`upload-zone${dragover ? ' dragover' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragover(true);
      }}
      onDragLeave={() => setDragover(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label="上传照片，支持点击或拖拽 JPEG / PNG"
    >
      <strong>{imageInfo ?? '点击或拖拽上传照片'}</strong>
      <span>JPEG / PNG · 全程留在本机，不会上传</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        hidden
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
