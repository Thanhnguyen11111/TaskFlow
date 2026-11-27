import React from 'react';
import { X } from 'lucide-react';
import { Tag } from '../../types';

export function TagBadge({
  tag,
  onRemove,
}: {
  tag: Tag;
  onRemove?: (tagId: string) => void;
}) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border"
      style={{
        backgroundColor: `${tag.color}18`,
        borderColor: `${tag.color}50`,
        color: tag.color,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: tag.color }}
      />
      {tag.name}
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(tag.id)}
          className="ml-0.5 hover:opacity-70 transition-opacity"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
}
