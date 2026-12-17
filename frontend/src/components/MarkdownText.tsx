import React from 'react';

interface Props {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`\[[^\]]+\]`|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} style={{ color: '#0f172a', fontWeight: 600 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`[') && part.endsWith(']`')) {
      return (
        <span key={idx} className="citation-chip">
          {part.slice(2, -2)}
        </span>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          style={{
            background: '#f1f5f9',
            padding: '1px 5px',
            borderRadius: 4,
            fontSize: '0.9em',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownText: React.FC<Props> = ({ content }) => {
  const lines = (content || '').split(/\r?\n/);

  return (
    <div style={{ fontSize: 14, lineHeight: 1.72, color: '#1e293b' }}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} style={{ height: 6 }} />;
        }
        if (line.startsWith('### ')) {
          return (
            <div
              key={index}
              style={{
                fontWeight: 700,
                fontSize: 14.5,
                color: '#0f766e',
                marginTop: 10,
                marginBottom: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  width: 4,
                  height: 14,
                  borderRadius: 2,
                  background: '#0f766e',
                }}
              />
              {line.slice(4)}
            </div>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <div
              key={index}
              style={{ fontWeight: 700, fontSize: 15, color: '#0f172a', marginTop: 10, marginBottom: 4 }}
            >
              {line.slice(3)}
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div
              key={index}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                paddingLeft: 4,
                marginBottom: 4,
              }}
            >
              <span style={{ color: '#0f766e', fontWeight: 700, lineHeight: 1.6 }}>•</span>
              <div style={{ flex: 1 }}>{renderInline(line.slice(2))}</div>
            </div>
          );
        }
        return (
          <div key={index} style={{ marginBottom: 4 }}>
            {renderInline(line)}
          </div>
        );
      })}
    </div>
  );
};
