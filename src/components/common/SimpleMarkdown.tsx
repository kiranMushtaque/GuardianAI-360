import React from "react";

interface SimpleMarkdownProps {
  content?: string;
  children?: string;
  className?: string;
}

export const SimpleMarkdown: React.FC<SimpleMarkdownProps> = ({ content, children, className = "" }) => {
  const text = content ?? children ?? "";

  const renderInline = (str: string, keyPrefix: string) => {
    const parts = str.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={`${keyPrefix}-strong-${index}`}>{part}</strong>;
      }
      const cleaned = part.replace(/(^|\s)\*(?!\s|$)/g, "$1").replace(/\*/g, "");
      return <React.Fragment key={`${keyPrefix}-text-${index}`}>{cleaned}</React.Fragment>;
    });
  };

  const rawLines = text.split(/\r?\n/);
  const blocks: Array<{ type: "ul" | "p"; items?: string[]; text?: string }> = [];

  let currentUlItems: string[] = [];

  const flushUl = () => {
    if (currentUlItems.length > 0) {
      blocks.push({ type: "ul", items: [...currentUlItems] });
      currentUlItems = [];
    }
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim().replace(/^#{1,6}\s+/, "");
    if (!line) {
      flushUl();
      continue;
    }
    if (line === "---") {
      flushUl();
      continue;
    }

    if (line.startsWith("* ") || line.startsWith("- ")) {
      const subItems = line.split(/(?=\s+\*\s+\*\*)/);
      if (subItems.length > 1) {
        subItems.forEach(s => {
          const cleanedItem = s.replace(/^[\*\-]\s*/, "").trim();
          if (cleanedItem) currentUlItems.push(cleanedItem);
        });
      } else {
        currentUlItems.push(line.replace(/^[\*\-]\s*/, ""));
      }
    } else {
      const parts = line.split(/(?=\s+\*\s+\*\*)/);
      if (parts.length > 1) {
        flushUl();
        blocks.push({ type: "p", text: parts[0].trim() });
        parts.slice(1).forEach(p => {
          const itemText = p.replace(/^\s*\*\s*/, "").trim();
          if (itemText) currentUlItems.push(itemText);
        });
        flushUl();
      } else {
        flushUl();
        blocks.push({ type: "p", text: line });
      }
    }
  }
  flushUl();

  return (
    <div className={`break-words overflow-hidden max-w-full text-start [overflow-wrap:anywhere] ${className}`} dir="auto">
      {blocks.map((block, idx) => {
        if (block.type === "ul" && block.items) {
          return (
            <ul key={idx} className="list-disc ps-5 space-y-1 my-1.5 [overflow-wrap:anywhere]" dir="auto">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="break-words text-start [overflow-wrap:anywhere]" dir="auto">
                  {renderInline(item, `block-${idx}-item-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="my-1.5 break-words text-start [overflow-wrap:anywhere]" dir="auto">
            {renderInline(block.text || "", `block-${idx}`)}
          </p>
        );
      })}
    </div>
  );
};
