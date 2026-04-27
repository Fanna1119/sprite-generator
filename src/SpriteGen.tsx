import { useState, useRef, useEffect, useLayoutEffect } from "react";
import type { MouseEvent, ChangeEvent, DragEvent } from "react";

let _nextId = 0;
const uid = () => ++_nextId;

interface HDivider {
  id: number;
  y: number;
}
interface VDivider {
  id: number;
  x: number;
}
interface DragState {
  type: "h" | "v";
  id: number;
}
interface SpriteRect {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
}
interface DrawingState {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}
type Tool = "add-v" | "add-h" | "select" | "delete" | "draw-rect";

export default function SpriteGen() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [naturalW, setNaturalW] = useState(0);
  const [naturalH, setNaturalH] = useState(0);
  const [filename, setFilename] = useState("sprite.png");
  const [hDivs, setHDivs] = useState<HDivider[]>([]);
  const [vDivs, setVDivs] = useState<VDivider[]>([]);
  const [tool, setTool] = useState<Tool>("add-v");
  const [cellNames, setCellNames] = useState<Record<string, string>>({});
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [cssOutput, setCssOutput] = useState("");
  const [drag, setDrag] = useState<DragState | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [spriteRects, setSpriteRects] = useState<SpriteRect[]>([]);
  const [drawing, setDrawing] = useState<DrawingState | null>(null);
  const [editingRect, setEditingRect] = useState<number | null>(null);
  const [editRectValue, setEditRectValue] = useState("");
  const [renderedW, setRenderedW] = useState(0);
  const [renderedH, setRenderedH] = useState(0);

  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const syncSize = () => {
    if (imgRef.current) {
      setRenderedW(imgRef.current.offsetWidth);
      setRenderedH(imgRef.current.offsetHeight);
    }
  };

  useLayoutEffect(() => {
    syncSize();
  }, [naturalW, naturalH]);

  useEffect(() => {
    window.addEventListener("resize", syncSize);
    return () => window.removeEventListener("resize", syncSize);
  }, []);

  const sx = naturalW > 0 && renderedW > 0 ? renderedW / naturalW : 1;
  const sy = naturalH > 0 && renderedH > 0 ? renderedH / naturalH : 1;
  const tdX = (n: number) => n * sx;
  const tdY = (n: number) => n * sy;
  const tnX = (d: number) => d / sx;
  const tnY = (d: number) => d / sy;

  const loadFile = (file: File) => {
    setFilename(file.name);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setNaturalW(img.width);
      setNaturalH(img.height);
    };
    img.src = url;
    setImageSrc(url);
    setHDivs([]);
    setVDivs([]);
    setCellNames({});
    setEditingCell(null);
    setCssOutput("");
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith("image/")) loadFile(file);
  };

  const getPosInContainer = (clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { dx: clientX - rect.left, dy: clientY - rect.top };
  };

  const handleContainerMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (tool !== "draw-rect" || !imageSrc || e.button !== 0) return;
    const { dx, dy } = getPosInContainer(e.clientX, e.clientY);
    const nx = Math.max(0, Math.min(naturalW, tnX(dx)));
    const ny = Math.max(0, Math.min(naturalH, tnY(dy)));
    setDrawing({ startX: nx, startY: ny, curX: nx, curY: ny });
  };

  const handleContainerClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!imageSrc || e.defaultPrevented || drag || tool === "draw-rect") return;
    const { dx, dy } = getPosInContainer(e.clientX, e.clientY);
    const nx = Math.max(1, Math.min(naturalW - 1, tnX(dx)));
    const ny = Math.max(1, Math.min(naturalH - 1, tnY(dy)));
    if (tool === "add-h") setHDivs((prev) => [...prev, { id: uid(), y: ny }]);
    else if (tool === "add-v")
      setVDivs((prev) => [...prev, { id: uid(), x: nx }]);
  };

  // Drag dividers
  useEffect(() => {
    if (!drag) return;
    const onMove = (e: globalThis.MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (drag.type === "h") {
        const y = Math.max(
          1,
          Math.min(naturalH - 1, tnY(e.clientY - rect.top)),
        );
        setHDivs((prev) =>
          prev.map((d) => (d.id === drag.id ? { ...d, y } : d)),
        );
      } else {
        const x = Math.max(
          1,
          Math.min(naturalW - 1, tnX(e.clientX - rect.left)),
        );
        setVDivs((prev) =>
          prev.map((d) => (d.id === drag.id ? { ...d, x } : d)),
        );
      }
    };
    const onUp = () => setDrag(null);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [drag, naturalW, naturalH, sx, sy]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drawing free-rect
  useEffect(() => {
    if (!drawing) return;
    const getScales = () => {
      if (!containerRef.current || !naturalW || !naturalH)
        return { sx: 1, sy: 1 };
      const r = containerRef.current.getBoundingClientRect();
      return { sx: naturalW / r.width, sy: naturalH / r.height };
    };
    const onMove = (e: globalThis.MouseEvent) => {
      if (!containerRef.current) return;
      const r = containerRef.current.getBoundingClientRect();
      const { sx, sy } = getScales();
      const cx = Math.max(0, Math.min(naturalW, (e.clientX - r.left) * sx));
      const cy = Math.max(0, Math.min(naturalH, (e.clientY - r.top) * sy));
      setDrawing((prev) => (prev ? { ...prev, curX: cx, curY: cy } : null));
    };
    const onUp = (e: globalThis.MouseEvent) => {
      if (!containerRef.current) return;
      const r = containerRef.current.getBoundingClientRect();
      const { sx, sy } = getScales();
      const cx = Math.max(0, Math.min(naturalW, (e.clientX - r.left) * sx));
      const cy = Math.max(0, Math.min(naturalH, (e.clientY - r.top) * sy));
      const x = Math.min(drawing.startX, cx);
      const y = Math.min(drawing.startY, cy);
      const w = Math.abs(cx - drawing.startX);
      const h = Math.abs(cy - drawing.startY);
      setDrawing(null);
      if (w > 2 && h > 2) {
        const newId = uid();
        setSpriteRects((prev) => [
          ...prev,
          { id: newId, x, y, w, h, name: "" },
        ]);
        setEditingRect(newId);
        setEditRectValue("");
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [drawing, naturalW, naturalH]);

  const sortedH = [...hDivs].sort((a, b) => a.y - b.y);
  const sortedV = [...vDivs].sort((a, b) => a.x - b.x);

  const getGrid = () => {
    const ys = [0, ...sortedH.map((d) => d.y), naturalH];
    const xs = [0, ...sortedV.map((d) => d.x), naturalW];
    const rows = ys.slice(0, -1).map((y, i) => ({ y, h: ys[i + 1] - y }));
    const cols = xs.slice(0, -1).map((x, i) => ({ x, w: xs[i + 1] - x }));
    return { rows, cols };
  };

  const cellKey = (r: number, c: number) => `${r}:${c}`;

  const commitCellName = () => {
    if (editingCell !== null) {
      setCellNames((prev) => ({ ...prev, [editingCell]: editValue.trim() }));
      setEditingCell(null);
    }
  };

  const commitRectName = () => {
    if (editingRect !== null) {
      setSpriteRects((prev) =>
        prev.map((r) =>
          r.id === editingRect ? { ...r, name: editRectValue.trim() } : r,
        ),
      );
      setEditingRect(null);
    }
  };

  const generateCSS = () => {
    const { rows, cols } = getGrid();
    const lines: string[] = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < cols.length; c++) {
        const name = cellNames[cellKey(r, c)]?.trim();
        if (!name) continue;
        const { y, h } = rows[r];
        const { x, w } = cols[c];
        const pos = (v: number) => (v < 1 ? "0" : `-${Math.round(v)}px`);
        lines.push(
          `#${name} {\n` +
            `  width: ${Math.round(w)}px;\n` +
            `  height: ${Math.round(h)}px;\n` +
            `  background-image: url('${filename}');\n` +
            `  background-position: ${pos(x)} ${pos(y)};\n` +
            `}`,
        );
      }
    }
    for (const rect of spriteRects) {
      const name = rect.name.trim();
      if (!name) continue;
      const pos = (v: number) => (v < 1 ? "0" : `-${Math.round(v)}px`);
      lines.push(
        `#${name} {\n` +
          `  width: ${Math.round(rect.w)}px;\n` +
          `  height: ${Math.round(rect.h)}px;\n` +
          `  background-image: url('${filename}');\n` +
          `  background-position: ${pos(rect.x)} ${pos(rect.y)};\n` +
          `}`,
      );
    }
    setCssOutput(
      lines.join("\n\n") ||
        "/* No named sprites yet — name grid cells or draw free selections */",
    );
  };

  const { rows, cols } =
    imageSrc && naturalW > 0 ? getGrid() : { rows: [], cols: [] };
  const namedCount =
    Object.values(cellNames).filter(Boolean).length +
    spriteRects.filter((r) => r.name).length;

  const namedSprites = (() => {
    if (!imageSrc || !naturalW) return [];
    const out: Array<{
      id: string;
      name: string;
      x: number;
      y: number;
      w: number;
      h: number;
    }> = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < cols.length; c++) {
        const name = cellNames[cellKey(r, c)]?.trim();
        if (name)
          out.push({
            id: `cell-${r}-${c}`,
            name,
            x: cols[c].x,
            y: rows[r].y,
            w: cols[c].w,
            h: rows[r].h,
          });
      }
    }
    for (const rect of spriteRects) {
      if (rect.name.trim())
        out.push({
          id: `rect-${rect.id}`,
          name: rect.name,
          x: rect.x,
          y: rect.y,
          w: rect.w,
          h: rect.h,
        });
    }
    return out;
  })();

  const containerCursor = drawing
    ? "crosshair"
    : drag
      ? drag.type === "h"
        ? "ns-resize"
        : "ew-resize"
      : tool === "add-h" || tool === "add-v" || tool === "draw-rect"
        ? "crosshair"
        : "default";

  const toolBtn = (t: Tool, label: string, color: string) => (
    <button
      key={t}
      onClick={() => setTool(t)}
      title={label}
      className={`px-3 py-2 rounded text-sm text-left transition-colors ${
        tool === t
          ? `${color} text-white font-semibold`
          : "bg-gray-800 text-gray-300 hover:bg-gray-700"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      className="min-h-screen bg-gray-950 text-gray-100 flex flex-col"
      style={{ fontFamily: "ui-monospace, Consolas, monospace" }}
    >
      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-3 flex items-center gap-4">
        <h1 className="text-lg font-bold text-white">CSS Sprite Generator</h1>
        {imageSrc && naturalW > 0 && (
          <span className="text-gray-400 text-sm">
            {filename} &mdash; {naturalW}&times;{naturalH}px
          </span>
        )}
        {imageSrc && (
          <label className="ml-auto cursor-pointer px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-sm text-gray-300">
            Change image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileInput}
            />
          </label>
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <div className="w-52 border-r border-gray-800 p-4 flex flex-col gap-2 shrink-0 overflow-y-auto">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
            Tools
          </p>
          <p className="text-xs text-gray-600 -mb-1">Grid</p>
          {toolBtn("add-v", "⟵→  Add V Divider", "bg-blue-600")}
          {toolBtn("add-h", "↕  Add H Divider", "bg-blue-600")}
          {toolBtn("select", "✎  Name Cell", "bg-yellow-600")}
          {toolBtn("delete", "✕  Delete Divider", "bg-red-700")}
          <p className="text-xs text-gray-600 mt-1 -mb-1">Freehand</p>
          {toolBtn("draw-rect", "⬚  Free Selection", "bg-purple-600")}

          <div className="border-t border-gray-800 pt-3 mt-2 flex flex-col gap-2">
            <button
              onClick={generateCSS}
              disabled={!imageSrc}
              className="px-3 py-2 rounded text-sm bg-green-700 text-white hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed font-semibold"
            >
              Generate CSS
            </button>
            <button
              onClick={() => {
                setHDivs([]);
                setVDivs([]);
                setCellNames({});
                setSpriteRects([]);
                setCssOutput("");
              }}
              disabled={!imageSrc}
              className="px-3 py-2 rounded text-sm bg-gray-800 text-red-400 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Clear All
            </button>
          </div>

          {imageSrc && naturalW > 0 && (
            <div className="border-t border-gray-800 pt-3 mt-2 text-xs text-gray-400 space-y-1">
              <p>
                H dividers: <span className="text-white">{hDivs.length}</span>
              </p>
              <p>
                V dividers: <span className="text-white">{vDivs.length}</span>
              </p>
              <p>
                Total cells:{" "}
                <span className="text-white">{rows.length * cols.length}</span>
              </p>
              <p>
                Free rects:{" "}
                <span className="text-white">{spriteRects.length}</span>
              </p>
              <p>
                Named: <span className="text-green-400">{namedCount}</span>
              </p>
            </div>
          )}

          <div className="border-t border-gray-800 pt-3 mt-2 text-xs text-gray-500 space-y-1 leading-relaxed">
            <p>
              <span className="text-blue-400">Click</span> image to add divider
            </p>
            <p>
              <span className="text-blue-400">Drag</span> divider line to move
            </p>
            <p>
              <span className="text-yellow-400">Click cell/rect</span> in Name
              mode
            </p>
            <p>
              <span className="text-red-400">Click divider/rect</span> in Delete
            </p>
            <p>
              <span className="text-purple-400">Drag</span> in Free Selection
            </p>
          </div>
        </div>

        {/* Image area */}
        <div className="flex-1 overflow-auto p-6 min-w-0">
          {!imageSrc ? (
            <div
              className={`border-2 border-dashed rounded-xl flex flex-col items-center justify-center min-h-64 cursor-pointer transition-colors select-none ${
                isDragOver
                  ? "border-blue-400 bg-blue-950/40"
                  : "border-gray-700 hover:border-gray-600 bg-gray-900/40"
              }`}
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onClick={() =>
                document.getElementById("sprite-file-input")?.click()
              }
            >
              <svg
                className="w-14 h-14 text-gray-600 mb-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5M3.75 3.75h16.5A2.25 2.25 0 0122.5 6v12a2.25 2.25 0 01-2.25 2.25H3.75A2.25 2.25 0 011.5 18V6A2.25 2.25 0 013.75 3.75z"
                />
              </svg>
              <p className="text-gray-300 text-base font-medium mb-1">
                Drop your sprite sheet here
              </p>
              <p className="text-gray-500 text-sm">or click to browse</p>
              <input
                id="sprite-file-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileInput}
              />
            </div>
          ) : (
            <div
              ref={containerRef}
              className="relative inline-block select-none rounded-sm"
              style={{ cursor: containerCursor }}
              onClick={handleContainerClick}
              onMouseDown={handleContainerMouseDown}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
            >
              {/* The sprite sheet image */}
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Sprite sheet"
                draggable={false}
                style={{
                  display: "block",
                  maxWidth: "100%",
                  userSelect: "none",
                }}
                onLoad={syncSize}
              />

              {/* Horizontal dividers */}
              {sortedH.map((div) => (
                <div
                  key={div.id}
                  className="absolute left-0 right-0 group"
                  style={{
                    top: tdY(div.y) - 4,
                    height: 8,
                    zIndex: 20,
                    cursor: tool === "delete" ? "pointer" : "ns-resize",
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (tool === "delete")
                      setHDivs((prev) => prev.filter((d) => d.id !== div.id));
                    else setDrag({ type: "h", id: div.id });
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className={`absolute left-0 right-0 transition-colors ${
                      tool === "delete"
                        ? "bg-red-400 group-hover:bg-red-300"
                        : "bg-red-500 group-hover:bg-red-400"
                    }`}
                    style={{ top: 3, height: 2 }}
                  />
                  <div className="absolute right-1 bg-red-900/90 text-red-200 text-xs px-1 py-0.5 rounded -top-5 opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
                    y = {Math.round(div.y)}px
                  </div>
                </div>
              ))}

              {/* Vertical dividers */}
              {sortedV.map((div) => (
                <div
                  key={div.id}
                  className="absolute top-0 bottom-0 group"
                  style={{
                    left: tdX(div.x) - 4,
                    width: 8,
                    zIndex: 20,
                    cursor: tool === "delete" ? "pointer" : "ew-resize",
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (tool === "delete")
                      setVDivs((prev) => prev.filter((d) => d.id !== div.id));
                    else setDrag({ type: "v", id: div.id });
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className={`absolute top-0 bottom-0 transition-colors ${
                      tool === "delete"
                        ? "bg-blue-400 group-hover:bg-blue-300"
                        : "bg-blue-500 group-hover:bg-blue-400"
                    }`}
                    style={{ left: 3, width: 2 }}
                  />
                  <div className="absolute top-1 bg-blue-900/90 text-blue-200 text-xs px-1 py-0.5 rounded left-5 opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
                    x = {Math.round(div.x)}px
                  </div>
                </div>
              ))}

              {/* Cell overlays */}
              {rows.map((row, r) =>
                cols.map((col, c) => {
                  const key = cellKey(r, c);
                  const name = cellNames[key];
                  return (
                    <div
                      key={key}
                      className={`absolute ${
                        tool === "select"
                          ? "border border-yellow-400/40 hover:border-yellow-400 hover:bg-yellow-400/10 cursor-pointer"
                          : "border border-transparent pointer-events-none"
                      }`}
                      style={{
                        left: tdX(col.x),
                        top: tdY(row.y),
                        width: tdX(col.w),
                        height: tdY(row.h),
                        zIndex: 10,
                      }}
                      onClick={
                        tool === "select"
                          ? (e) => {
                              e.stopPropagation();
                              setEditingCell(key);
                              setEditValue(cellNames[key] || "");
                            }
                          : undefined
                      }
                    >
                      {name && (
                        <span className="absolute top-1 left-1 bg-black/75 text-yellow-300 text-xs px-1 py-0.5 rounded pointer-events-none leading-none">
                          {name}
                        </span>
                      )}
                      {tool === "select" && !name && (
                        <span className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 pointer-events-none">
                          <span className="bg-black/60 text-yellow-400/70 text-xs px-1 py-0.5 rounded">
                            click to name
                          </span>
                        </span>
                      )}
                    </div>
                  );
                }),
              )}

              {/* Drawing preview */}
              {drawing &&
                (() => {
                  const x = Math.min(drawing.startX, drawing.curX);
                  const y = Math.min(drawing.startY, drawing.curY);
                  const w = Math.abs(drawing.curX - drawing.startX);
                  const h = Math.abs(drawing.curY - drawing.startY);
                  return (
                    <div
                      className="absolute border-2 border-purple-400 bg-purple-400/10 pointer-events-none"
                      style={{
                        left: tdX(x),
                        top: tdY(y),
                        width: tdX(w),
                        height: tdY(h),
                        zIndex: 30,
                      }}
                    />
                  );
                })()}

              {/* Free selection rects */}
              {spriteRects.map((rect) => (
                <div
                  key={rect.id}
                  className={`absolute border-2 ${
                    tool === "draw-rect"
                      ? "border-purple-500/50 pointer-events-none"
                      : tool === "delete"
                        ? "border-red-400 cursor-pointer hover:bg-red-400/20 hover:border-red-300"
                        : tool === "select"
                          ? "border-purple-500 cursor-pointer hover:border-purple-400 hover:bg-purple-400/10"
                          : "border-purple-500"
                  }`}
                  style={{
                    left: tdX(rect.x),
                    top: tdY(rect.y),
                    width: tdX(rect.w),
                    height: tdY(rect.h),
                    zIndex: 15,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (tool === "delete")
                      setSpriteRects((prev) =>
                        prev.filter((r) => r.id !== rect.id),
                      );
                    else if (tool === "select") {
                      setEditingRect(rect.id);
                      setEditRectValue(rect.name);
                    }
                  }}
                >
                  {rect.name && (
                    <span className="absolute top-1 left-1 bg-black/75 text-purple-300 text-xs px-1 py-0.5 rounded pointer-events-none leading-none">
                      {rect.name}
                    </span>
                  )}
                  {tool === "select" && !rect.name && (
                    <span className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 pointer-events-none">
                      <span className="bg-black/60 text-purple-400/70 text-xs px-1 py-0.5 rounded">
                        click to name
                      </span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right panel: Live Preview + CSS Output */}
        {imageSrc && (
          <div className="w-80 border-l border-gray-800 flex flex-col shrink-0 min-h-0">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 shrink-0">
              <p className="text-sm font-semibold text-gray-200">
                Live Preview
              </p>
              <span className="text-xs text-gray-500">
                {namedSprites.length} sprite
                {namedSprites.length !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Sprite cards */}
            <div className="flex-1 overflow-auto p-4 min-h-0">
              {namedSprites.length === 0 ? (
                <p className="text-xs text-gray-600 text-center mt-10 leading-relaxed">
                  Name a grid cell or
                  <br />
                  free selection rect
                  <br />
                  to see a preview here
                </p>
              ) : (
                <div className="flex flex-wrap gap-4 content-start">
                  {namedSprites.map((s) => {
                    const maxDim = 140;
                    const scale = Math.min(1, maxDim / Math.max(s.w, s.h, 1));
                    const dw = Math.round(s.w * scale);
                    const dh = Math.round(s.h * scale);
                    return (
                      <div
                        key={s.id}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <div
                          style={{
                            width: dw,
                            height: dh,
                            backgroundImage: `url('${imageSrc}')`,
                            backgroundRepeat: "no-repeat",
                            backgroundSize: `${Math.round(naturalW * scale)}px ${Math.round(naturalH * scale)}px`,
                            backgroundPosition: `-${Math.round(s.x * scale)}px -${Math.round(s.y * scale)}px`,
                            outline: "1px solid rgba(255,255,255,0.08)",
                            backgroundColor: "#111",
                            flexShrink: 0,
                          }}
                        />
                        <span className="text-xs text-gray-300 max-w-35 truncate text-center">
                          #{s.name}
                        </span>
                        <span className="text-[10px] text-gray-600">
                          {Math.round(s.w)}&times;{Math.round(s.h)}px
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* CSS Output */}
            {cssOutput && (
              <>
                <div className="flex items-center justify-between px-4 py-2 border-t border-gray-800 shrink-0">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    CSS Output
                  </p>
                  <button
                    onClick={() => navigator.clipboard.writeText(cssOutput)}
                    className="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded text-gray-300 transition-colors"
                  >
                    Copy
                  </button>
                </div>
                <pre className="h-52 overflow-auto text-xs text-green-300 bg-gray-900/50 p-3 whitespace-pre leading-relaxed shrink-0">
                  {cssOutput}
                </pre>
              </>
            )}
          </div>
        )}
      </div>

      {/* Rect naming modal */}
      {editingRect !== null && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setEditingRect(null)}
        >
          <div
            className="bg-gray-800 border border-gray-700 rounded-xl p-6 w-80 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-white mb-1">Name this sprite</h3>
            {(() => {
              const rect = spriteRects.find((r) => r.id === editingRect);
              return rect ? (
                <p className="text-xs text-gray-500 mb-4">
                  {Math.round(rect.w)}&times;{Math.round(rect.h)}px &nbsp; at (
                  {Math.round(rect.x)}, {Math.round(rect.y)})
                </p>
              ) : null;
            })()}
            <input
              value={editRectValue}
              onChange={(e) => setEditRectValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRectName();
                if (e.key === "Escape") setEditingRect(null);
              }}
              autoFocus
              placeholder="e.g. home, prev, next-btn"
              className="w-full bg-gray-900 border border-gray-600 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 placeholder-gray-600"
            />
            <p className="text-xs text-gray-500 mt-1.5">
              CSS selector:{" "}
              <span className="text-gray-300">#{editRectValue || "…"}</span>
            </p>
            <div className="flex gap-2 mt-4">
              <button
                onClick={commitRectName}
                className="flex-1 bg-purple-600 hover:bg-purple-500 text-white rounded py-2 text-sm font-medium transition-colors"
              >
                Save
              </button>
              <button
                onClick={() => setEditingRect(null)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded py-2 text-sm transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cell naming modal */}
      {editingCell !== null && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setEditingCell(null)}
        >
          <div
            className="bg-gray-800 border border-gray-700 rounded-xl p-6 w-80 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-white mb-1">Name this sprite</h3>
            {(() => {
              const key = editingCell!;
              const [r, c] = key.split(":").map(Number);
              const { rows: gr, cols: gc } = getGrid();
              const row = gr[r],
                col = gc[c];
              return row && col ? (
                <p className="text-xs text-gray-500 mb-4">
                  {Math.round(col.w)}&times;{Math.round(row.h)}px &nbsp; at (
                  {Math.round(col.x)}, {Math.round(row.y)})
                </p>
              ) : null;
            })()}
            <input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitCellName();
                if (e.key === "Escape") setEditingCell(null);
              }}
              autoFocus
              placeholder="e.g. home, prev, next-btn"
              className="w-full bg-gray-900 border border-gray-600 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 placeholder-gray-600"
            />
            <p className="text-xs text-gray-500 mt-1.5">
              CSS selector:{" "}
              <span className="text-gray-300">#{editValue || "…"}</span>
            </p>
            <div className="flex gap-2 mt-4">
              <button
                onClick={commitCellName}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white rounded py-2 text-sm font-medium transition-colors"
              >
                Save
              </button>
              <button
                onClick={() => setEditingCell(null)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded py-2 text-sm transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
