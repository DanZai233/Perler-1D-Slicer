/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Settings, Play, MoveRight, ArrowDownUp, RefreshCcw, Hand, Download, Upload } from 'lucide-react';
import { useRef } from 'react';
import { motion } from 'motion/react';
import { PALETTE, PrintStrategy } from './types';

const DEFAULT_GRID_SIZE = 12;

export default function App() {
  const [gridSize, setGridSize] = useState(DEFAULT_GRID_SIZE);
  // Grid is 2D array of colors. 'transparent' means empty hole.
  const [grid, setGrid] = useState<string[][]>(Array(DEFAULT_GRID_SIZE).fill(Array(DEFAULT_GRID_SIZE).fill('transparent')));
  const [selectedColor, setSelectedColor] = useState<string>(PALETTE[0]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strategy, setStrategy] = useState<PrintStrategy>('zigzag');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle grid resizing
  const handleSizeChange = (newSize: number) => {
    setGridSize(newSize);
    setGrid(Array(newSize).fill(Array(newSize).fill('transparent')));
  };

  // Drawing logic
  const handleCellInteract = (rowIndex: number, colIndex: number) => {
    const newGrid = grid.map((row, rIdx) =>
      row.map((cell, cIdx) => (rIdx === rowIndex && cIdx === colIndex ? selectedColor : cell))
    );
    setGrid(newGrid);
  };

  const handlePointerDown = (r: number, c: number) => {
    setIsDrawing(true);
    handleCellInteract(r, c);
  };

  const handlePointerEnter = (r: number, c: number) => {
    if (isDrawing) {
      handleCellInteract(r, c);
    }
  };

  // Generate 1D Sequence from 2D Grid
  const sequence = useMemo(() => {
    const output: { color: string; x: number; y: number; index: number }[] = [];
    let count = 0;
    
    // We assume print head starts at top-left (0,0)
    for (let r = 0; r < gridSize; r++) {
      // In ZigZag, odd rows (1, 3, 5...) are printed right-to-left
      // In Typewriter, all rows are left-to-right
      const isReverseRow = strategy === 'zigzag' && r % 2 !== 0;
      
      for (let c = 0; c < gridSize; c++) {
        const colIndex = isReverseRow ? gridSize - 1 - c : c;
        const color = grid[r][colIndex];
        
        // Even if transparent (empty), in some designs the tube needs blanks, 
        // but typically a Perler printer skips empty cells. 
        // We will include it so the visualizer can show "skip" operations.
        if (color !== 'transparent') {
            output.push({
            color,
            x: colIndex,
            y: r,
            index: count++
            });
        }
      }
    }
    return output;
  }, [grid, strategy, gridSize]);

  // Download sequence as JSON
  const downloadSequence = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(sequence, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", "perler-sequence.json");
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const data = JSON.parse(text);
        
        let newWidth = data.gridWidth || data.gridSize || data.width || 12;
        let newHeight = data.gridHeight || data.gridSize || data.height || 12;
        let rawGrid = data.grid || data.board || data.pixels || data.data || data;

        if (!Array.isArray(rawGrid)) {
           alert("JSON file does not contain a valid array format.");
           return;
        }

        const newSize = Math.max(newWidth, newHeight); 
        
        const is2D = Array.isArray(rawGrid[0]);

        // Build the structured grid
        const updatedGrid = Array(newSize).fill(null).map(() => Array(newSize).fill('transparent'));

        for (let y = 0; y < newHeight; y++) {
            for (let x = 0; x < newWidth; x++) {
                let cellColor: any = null;
                if (is2D) {
                    cellColor = rawGrid[y]?.[x];
                } else {
                    const idx = (y * newWidth) + x;
                    cellColor = idx < rawGrid.length ? rawGrid[idx] : null;
                }
                
                // standardize color format
                if (typeof cellColor === 'number') {
                    if (data.palette && data.palette[cellColor]) {
                        cellColor = data.palette[cellColor];
                    } else {
                        cellColor = 'transparent';
                    }
                } else if (typeof cellColor === 'string') {
                    if (cellColor.toUpperCase() === '#FFFFFF') {
                        cellColor = 'transparent'; // usually represents blank
                    }
                } else if (typeof cellColor === 'object' && cellColor !== null) {
                    cellColor = cellColor.color || cellColor.hex || 'transparent';
                }

                if (cellColor) {
                    updatedGrid[y][x] = cellColor;
                }
            }
        }
        
        setGridSize(newSize);
        setGrid(updatedGrid);

      } catch (err) {
         console.error(err);
         alert("Invalid JSON format.");
      }
    };
    reader.readAsText(file);
    e.target.value = ""; // reset
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-950 font-sans selection:bg-indigo-500/30">
      
      {/* Left Panel: Editor */}
      <div className="flex-1 flex flex-col border-r border-zinc-800/50 max-h-screen">
        <header className="px-6 py-5 border-b border-zinc-800/50 flex justify-between items-center bg-zinc-950/80 backdrop-blur z-10 shrink-0">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-white flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-indigo-500 animate-pulse"></span>
              Perler 1D Slicer
            </h1>
            <p className="text-xs text-zinc-400 mt-1 font-mono">上位机路径规划 & 一维管路排料</p>
          </div>
          
          <div className="flex items-center gap-4">
            <input 
              type="file" 
              accept=".json" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleImportJSON} 
            />
            <button
               onClick={() => fileInputRef.current?.click()}
               className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold bg-zinc-800 text-zinc-300 rounded shadow hover:bg-zinc-700 transition"
            >
              <Upload size={14} /> Import pindou.danzaii.cn JSON
            </button>

            <div className="flex bg-zinc-900 border border-zinc-800 rounded-md overflow-hidden p-1 shadow-sm">
              {[8, 12, 16].map((size) => (
                <button
                  key={size}
                  onClick={() => handleSizeChange(size)}
                  className={`px-3 py-1 text-xs font-medium font-mono rounded ${
                    gridSize === size 
                      ? 'bg-zinc-700 text-white shadow' 
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                  }`}
                >
                  {size}x{size}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="flex-1 overflow-auto p-8 flex flex-col items-center justify-center min-h-[500px]">
          <div className="mb-6 flex flex-wrap gap-2 justify-center p-3 rounded-2xl bg-zinc-900/50 border border-zinc-800/50 backdrop-blur-sm">
            {PALETTE.map((color) => (
              <button
                key={color}
                onClick={() => setSelectedColor(color)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  selectedColor === color ? 'scale-110 ring-2 ring-white shadow-lg' : 'hover:scale-105 opacity-80 hover:opacity-100'
                } ${color === 'transparent' ? 'border-2 border-dashed border-zinc-500 bg-zinc-800' : ''}`}
                style={{ backgroundColor: color !== 'transparent' ? color : undefined }}
                title={color === 'transparent' ? 'Eraser' : color}
              >
                {color === 'transparent' && <span className="text-zinc-500 text-xs">✕</span>}
              </button>
            ))}
            <button 
              onClick={() => handleSizeChange(gridSize)} // Reset grid
              className="w-8 h-8 ml-2 rounded-full flex items-center justify-center bg-zinc-800 text-zinc-400 hover:text-red-400 hover:bg-zinc-700 transition"
              title="Clear Grid"
            >
              <RefreshCcw size={14} />
            </button>
          </div>

          <div 
            className="bg-zinc-900 border-2 border-zinc-800 p-2 rounded-lg shadow-2xl relative select-none"
            onPointerUp={() => setIsDrawing(false)}
            onPointerLeave={() => setIsDrawing(false)}
          >
            <div 
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {grid.map((row, r) => (
                row.map((cellColor, c) => (
                  <div
                    key={`${r}-${c}`}
                    className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border border-zinc-800 cursor-crosshair transition-colors duration-75"
                    style={{ 
                      backgroundColor: cellColor !== 'transparent' ? cellColor : '#18181b', // zinc-900
                      boxShadow: cellColor !== 'transparent' ? `inset 0 0 10px rgba(0,0,0,0.5)` : 'none'
                    }}
                    onPointerDown={(e) => {
                       // prevent standard drag
                       e.preventDefault();
                       handlePointerDown(r, c)
                    }}
                    onPointerEnter={() => handlePointerEnter(r, c)}
                    // Touch screen support
                    onTouchStart={() => handlePointerDown(r, c)}
                    onTouchMove={(e) => {
                      const touch = e.touches[0];
                      const element = document.elementFromPoint(touch.clientX, touch.clientY);
                      if (element && element.getAttribute('data-r') !== null) {
                        handlePointerEnter(
                           Number(element.getAttribute('data-r')), 
                           Number(element.getAttribute('data-c'))
                        );
                      }
                    }}
                    data-r={r}
                    data-c={c}
                  />
                ))
              ))}
            </div>
            {/* Grid coordinates decorative */}
            <div className="absolute -left-6 top-0 bottom-0 flex flex-col justify-between py-2 text-[9px] text-zinc-600 font-mono">
               <span>Y0</span>
               <span>Y{gridSize-1}</span>
            </div>
            <div className="absolute top-full left-0 right-0 flex justify-between pt-2 px-2 text-[9px] text-zinc-600 font-mono">
               <span>X0</span>
               <span>X{gridSize-1}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Sequence Generator */}
      <div className="w-full md:w-[400px] flex flex-col bg-zinc-950 border-l border-zinc-800/50 shrink-0 shadow-2xl z-20 overflow-hidden">
        <div className="p-6 border-b border-zinc-800/50">
          <h2 className="text-sm font-semibold tracking-wide text-zinc-300 uppercase flex items-center gap-2 mb-4">
            <Settings size={16} /> Print Configuration
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs text-zinc-500 mb-2 block font-mono">走线策略 / PATH STRATEGY</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setStrategy('zigzag')}
                  className={`flex flex-col items-center gap-2 p-3 border rounded-xl transition-all ${
                    strategy === 'zigzag'
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                      : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <ArrowDownUp size={20} className="rotate-90" />
                  <span className="text-xs font-medium">Zig-Zag (S型)</span>
                </button>
                <button
                  onClick={() => setStrategy('typewriter')}
                  className={`flex flex-col items-center gap-2 p-3 border rounded-xl transition-all ${
                    strategy === 'typewriter'
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                      : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <MoveRight size={20} />
                  <span className="text-xs font-medium">Typewriter (单向)</span>
                </button>
              </div>
            </div>
            
            <motion.div 
               className="bg-black/30 p-4 rounded-xl border border-zinc-800/80 mt-4"
               initial={{opacity: 0}}
               animate={{opacity: 1}}
            >
               <div className="flex justify-between text-xs text-zinc-400 mb-2 font-mono">
                 <span>Total Beads:</span>
                 <span className="text-white font-medium">{sequence.length}</span>
               </div>
               <div className="flex justify-between text-[10px] text-zinc-500 mb-1 font-mono">
                 <span>Print Head Ops:</span>
                 <span>{sequence.length > 0 ? (sequence[sequence.length-1].y * gridSize) + sequence[sequence.length-1].x + 1 : 0} steps</span>
               </div>
               <button
                  onClick={downloadSequence}
                  disabled={sequence.length === 0}
                  className="mt-3 w-full py-2 bg-white text-black font-semibold text-xs rounded shadow hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
               >
                 <Download size={14} /> Export Sequence JSON
               </button>
            </motion.div>
          </div>
        </div>

        {/* Tube Visualizer */}
        <div className="flex-1 overflow-hidden flex flex-col bg-zinc-900/20 relative">
          <div className="absolute inset-x-0 top-0 p-4 border-b border-zinc-800/50 bg-zinc-950/90 backdrop-blur z-10 flex justify-between items-center">
            <h3 className="text-xs font-mono text-zinc-400">单管供料序列表 (TUBE FIFO)</h3>
            <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded text-zinc-400 font-mono">Print Head ↓</span>
          </div>

          <div className="flex-1 overflow-y-auto tube-scrollbar p-6 pt-16 flex justify-center">
            {sequence.length === 0 ? (
              <div className="text-zinc-600 text-xs flex flex-col items-center mt-20 gap-3 font-mono">
                <Hand size={24} />
                Draw on the grid to populate tube
              </div>
            ) : (
              <div className="relative w-16 my-4 border-x border-zinc-700/50 bg-black/20 flex flex-col items-center pt-8 pb-32 gap-1 rounded-t-sm">
                <div className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-zinc-700 to-transparent flex justify-center text-[8px] text-zinc-400 pt-0.5 font-mono">Head</div>
                {sequence.map((bead, i) => (
                  <motion.div
                    key={bead.index}
                    initial={{ scale: 0, y: -20 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="w-10 h-10 rounded-full border border-black/50 shadow-inner group relative"
                    style={{ 
                        backgroundColor: bead.color,
                        boxShadow: `inset 0 0 8px rgba(0,0,0,0.4), 0 2px 4px rgba(0,0,0,0.2)`
                    }}
                  >
                     {/* Bead Hole */}
                     <div className="absolute inset-0 m-auto w-3 h-3 rounded-full bg-black/80 shadow-[inset_0_1px_2px_rgba(255,255,255,0.2)]"></div>
                     
                     {/* Coordinate Tooltip */}
                     <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-800 text-white text-[10px] font-mono px-2 py-1 rounded whitespace-nowrap z-50 pointer-events-none">
                        #{i+1} : X{bead.x} Y{bead.y}
                     </div>
                  </motion.div>
                ))}
                
                {/* Visual arrow indicating feed direction */}
                <div className="absolute bottom-6 text-zinc-600 animate-bounce flex flex-col items-center">
                  <span className="text-[10px] font-mono mb-1">To Printer</span>
                  <ArrowDownUp size={16} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
