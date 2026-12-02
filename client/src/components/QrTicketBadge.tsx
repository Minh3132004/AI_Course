import { useMemo, useState } from "react";

interface QrTicketBadgeProps {
  ticketCode: string;
  eventTitle?: string;
  compact?: boolean;
}

const MATRIX_SIZE = 21;

function isFinderModule(row: number, col: number): boolean | null {
  const origins: Array<[number, number]> = [
    [0, 0],
    [0, MATRIX_SIZE - 7],
    [MATRIX_SIZE - 7, 0],
  ];

  for (const [r0, c0] of origins) {
    const dr = row - r0;
    const dc = col - c0;
    if (dr >= -1 && dr <= 7 && dc >= -1 && dc <= 7) {
      // Quiet separator around 7x7 finder
      if (dr < 0 || dr > 6 || dc < 0 || dc > 6) {
        return false;
      }
      const onOuterBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inInnerSquare = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      return onOuterBorder || inInnerSquare;
    }
  }
  return null;
}

function buildDeterministicMatrix(seedText: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0 || 0x9e3779b9;

  const nextBit = (): boolean => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state & 1) === 1;
  };

  const matrix: boolean[][] = [];
  for (let row = 0; row < MATRIX_SIZE; row += 1) {
    const line: boolean[] = [];
    for (let col = 0; col < MATRIX_SIZE; col += 1) {
      const finder = isFinderModule(row, col);
      if (finder !== null) {
        line.push(finder);
      } else if (row === 6 || col === 6) {
        line.push((row + col) % 2 === 0);
      } else {
        line.push(nextBit());
      }
    }
    matrix.push(line);
  }
  return matrix;
}

export function QrTicketBadge({
  ticketCode,
  eventTitle,
  compact = false,
}: QrTicketBadgeProps) {
  const [copied, setCopied] = useState(false);

  const cells = useMemo(() => {
    const matrix = buildDeterministicMatrix(ticketCode);
    const filled: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < MATRIX_SIZE; y += 1) {
      for (let x = 0; x < MATRIX_SIZE; x += 1) {
        if (matrix[y][x]) {
          filled.push({ x, y });
        }
      }
    }
    return filled;
  }, [ticketCode]);

  async function handleCopyCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(ticketCode);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const label = eventTitle
    ? `QR ticket code ${ticketCode} for ${eventTitle}`
    : `QR ticket code ${ticketCode}`;

  return (
    <div className={`qr-ticket-badge${compact ? " is-compact" : ""}`}>
      <div className="qr-svg-frame">
        <svg
          className="qr-svg"
          viewBox={`-1 -1 ${MATRIX_SIZE + 2} ${MATRIX_SIZE + 2}`}
          role="img"
          aria-label={label}
          shapeRendering="crispEdges"
        >
          <rect
            x={-1}
            y={-1}
            width={MATRIX_SIZE + 2}
            height={MATRIX_SIZE + 2}
            className="qr-svg-bg"
          />
          {cells.map(({ x, y }) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              className="qr-svg-cell"
            />
          ))}
        </svg>
      </div>

      <div className="qr-ticket-meta">
        <span className="qr-ticket-label">Check-in Ticket Code</span>
        <code className="qr-ticket-code" data-testid="qr-ticket-code">
          {ticketCode}
        </code>
        <button
          type="button"
          className="btn secondary btn-sm qr-copy-btn"
          onClick={() => void handleCopyCode()}
          aria-label={`Copy ticket code ${ticketCode}`}
        >
          {copied ? "Copied!" : "Copy Code"}
        </button>
      </div>
    </div>
  );
}
