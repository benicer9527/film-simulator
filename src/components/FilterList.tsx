import { useRef } from 'react';
import { BUILTIN_CUBE_ERRORS, BUILTIN_CUBE_SPECS } from '../engine/lut/builtinCubes';
import { BUILTIN_LUTS } from '../engine/lut/builtinLuts';
import type { LutEntry } from '../features/lut/cache';

interface FilterListProps {
  activeId: string;
  userLuts: LutEntry[];
  onSelect: (id: string) => void;
  onImportCube: (file: File) => void;
  disabled?: boolean;
}

export function FilterList({
  activeId,
  userLuts,
  onSelect,
  onImportCube,
  disabled,
}: FilterListProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <h3 className="panel-title">滤镜</h3>
      <div className="filter-list" role="radiogroup" aria-label="选择胶片 LUT 滤镜">
        {BUILTIN_LUTS.map((spec) => (
          <button
            key={spec.id}
            type="button"
            role="radio"
            aria-checked={activeId === spec.id}
            className={`filter-item${activeId === spec.id ? ' active' : ''}`}
            onClick={() => onSelect(spec.id)}
            title={spec.description}
          >
            <span>{spec.name}</span>
            <small>内置</small>
          </button>
        ))}
        {BUILTIN_CUBE_SPECS.map((spec) => (
          <button
            key={spec.id}
            type="button"
            role="radio"
            aria-checked={activeId === spec.id}
            className={`filter-item${activeId === spec.id ? ' active' : ''}`}
            onClick={() => onSelect(spec.id)}
            title={spec.description}
          >
            <span>{spec.name}</span>
            <small>内置</small>
          </button>
        ))}
        {userLuts.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="radio"
            aria-checked={activeId === entry.id}
            className={`filter-item${activeId === entry.id ? ' active' : ''}`}
            onClick={() => onSelect(entry.id)}
            title={entry.description ?? '用户导入的 3D .cube LUT'}
          >
            <span>{entry.name}</span>
            <small>导入</small>
          </button>
        ))}
      </div>
      {BUILTIN_CUBE_ERRORS.length > 0 && (
        <div className="error-banner" role="alert" style={{ marginTop: 10 }}>
          内置目录中有 {BUILTIN_CUBE_ERRORS.length} 个 .cube 无法解析：
          {BUILTIN_CUBE_ERRORS.map((e) => `${e.fileName}（${e.message}）`).join('；')}
        </div>
      )}
      <button
        type="button"
        className="btn btn-block"
        style={{ marginTop: 10 }}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        导入 .cube LUT
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".cube"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportCube(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
