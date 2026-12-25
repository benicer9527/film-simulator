import { useState } from 'react';
import {
  estimateExportSize,
  type ExportFormat,
  type ExportOptions,
} from '../features/export/exportImage';
import type { Size } from '../features/image/geometry';

interface ExportDialogProps {
  originalSize: Size;
  exporting: boolean;
  error?: string;
  onClose: () => void;
  onExport: (options: ExportOptions) => void;
}

export function ExportDialog({
  originalSize,
  exporting,
  error,
  onClose,
  onExport,
}: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('jpeg');
  const [quality, setQuality] = useState(92);
  const [maxEdge, setMaxEdge] = useState<string>('original');

  const maxEdgeNumber = maxEdge === 'original' ? null : Number(maxEdge);
  const out = estimateExportSize(originalSize, maxEdgeNumber);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id="export-title">导出图片</h2>
        <div className="field">
          <label htmlFor="export-format">格式</label>
          <select
            id="export-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as ExportFormat)}
          >
            <option value="jpeg">JPEG（体积小）</option>
            <option value="png">PNG（无损，支持透明）</option>
          </select>
        </div>

        {format === 'jpeg' && (
          <div className="field">
            <label htmlFor="export-quality">JPEG 质量 {quality}%</label>
            <input
              id="export-quality"
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
            />
          </div>
        )}

        <div className="field">
          <label htmlFor="export-size">最长边尺寸</label>
          <select id="export-size" value={maxEdge} onChange={(e) => setMaxEdge(e.target.value)}>
            <option value="original">
              原始尺寸（{originalSize.width}×{originalSize.height}）
            </option>
            <option value="3000">3000 px</option>
            <option value="2000">2000 px</option>
            <option value="1200">1200 px</option>
          </select>
          <div className="field-note">
            导出尺寸：{out.width} × {out.height} px
          </div>
        </div>

        <div className="field-note">
          导出按原图渲染，与预览使用完全相同的渲染链路。导出文件不包含原始元数据（EXIF / ICC）。
        </div>
        {error && (
          <div className="error-banner" style={{ marginTop: 12 }} role="alert">
            {error}
          </div>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose} disabled={exporting}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exporting}
            onClick={() => onExport({ format, quality: quality / 100, maxEdge: maxEdgeNumber })}
          >
            {exporting ? '导出中…' : '导出'}
          </button>
        </div>
      </div>
    </div>
  );
}
