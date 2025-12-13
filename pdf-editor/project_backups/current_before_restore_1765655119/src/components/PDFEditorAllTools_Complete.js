/* eslint-disable */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { fabric } from 'fabric';
import * as pdfjsLib from 'pdfjs-dist/build/pdf';
import JSZip from 'jszip';
import jsPDF from 'jspdf';

// Set up PDF.js worker - using CDN for reliability
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.6.172/pdf.worker.min.js";

const PDFEditorAllTools = () => {
  // Refs
  const containerRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  const pdfCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const pageInputRef = useRef(null);
  
  // State
  const [fabricCanvas, setFabricCanvas] = useState(null);
  const [status, setStatus] = useState('Ready to upload PDF');
  const [pdfName, setPdfName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [activeTool, setActiveTool] = useState('select');
  const [pageInput, setPageInput] = useState('');
  
  // Export State
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportQuality, setExportQuality] = useState(0.95);
  const [exporting, setExporting] = useState(false);
  
  // Store annotations per page
  const [pageAnnotations, setPageAnnotations] = useState({});
  const [currentPageAnnotations, setCurrentPageAnnotations] = useState([]);
  
  // Store original file for backend export
  const [originalPdfFile, setOriginalPdfFile] = useState(null); // eslint-disable-line no-unused-vars
  
  // Color and stroke
  const [currentColor, setCurrentColor] = useState('#3498db');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [fillOpacity, setFillOpacity] = useState(1.0);
  const [showAdvancedColor, setShowAdvancedColor] = useState(false);
  const [customHex, setCustomHex] = useState('#3498db');
  const [hue, setHue] = useState(210);
  const [saturation, setSaturation] = useState(80);
  const [lightness, setLightness] = useState(55);
  
  // FIXED: Recent colors - Now shows last 10 used colors, ONLY when actually applied to annotations
  const [recentColors, setRecentColors] = useState([]);
  
  // Store selected objects for deletion
  const [selectedObjects, setSelectedObjects] = useState([]);
  // History State
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isRecordingHistory, setIsRecordingHistory] = useState(true);
  // History State
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isRecordingHistory, setIsRecordingHistory] = useState(true);

  // CRITICAL: Enforce proper canvas layering
  const enforceCanvasLayering = useCallback(() => {
    const pdfCanvas = document.getElementById('pdf-canvas-main');
    const fabricCanvasEl = document.getElementById('fabric-canvas-main');
    
    if (pdfCanvas) {
      pdfCanvas.style.zIndex = '1';
      pdfCanvas.style.pointerEvents = 'none';
    }
    
    if (fabricCanvasEl) {
      fabricCanvasEl.style.zIndex = '9999';
      fabricCanvasEl.style.pointerEvents = 'all';
    }
    
    const fabricContainer = containerRef.current?.querySelector('.canvas-container');
    if (fabricContainer) {
      fabricContainer.style.zIndex = '9999';
      fabricContainer.style.pointerEvents = 'all';
    }
  }, []);

  // FIXED: Properly manage recent colors - keep last 10, ONLY when color is actually used on annotations
  const addColorToRecentWhenUsed = useCallback((color) => {
    if (!color || !color.startsWith('#')) return;
    
    setRecentColors(prev => {
      // Remove if already exists to avoid duplicates
      const filtered = prev.filter(c => c !== color);
      // Add to beginning
      const newRecent = [color, ...filtered];
      // Keep only last 10 colors (rotates out oldest when full)
      return newRecent.slice(0, 10);
    });
  }, []);

  // Initialize canvases with proper layering
  const initializeCanvases = useCallback(() => {
    if (!containerRef.current || fabricCanvas) return;
    
    const container = containerRef.current;
    container.innerHTML = '';
    
    // Create main container
    const mainContainer = document.createElement('div');
    mainContainer.id = 'pdf-fabric-container';
    mainContainer.style.cssText = `
      position: relative;
      width: 100%;
      height: 100%;
      display: block;
    `;
    container.appendChild(mainContainer);
    
    // Create PDF canvas FIRST (background)
    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.id = 'pdf-canvas-main';
    pdfCanvas.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      z-index: 1;
      pointer-events: none;
      background-color: white;
    `;
    mainContainer.appendChild(pdfCanvas);
    pdfCanvasRef.current = pdfCanvas;
    
    // Create Fabric canvas SECOND (foreground)
    const fabricCanvasElement = document.createElement('canvas');
    fabricCanvasElement.id = 'fabric-canvas-main';
    fabricCanvasElement.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      z-index: 9999;
      pointer-events: all;
      background-color: transparent;
    `;
    mainContainer.appendChild(fabricCanvasElement);
    
    // Initialize Fabric.js
    try {
      const canvas = new fabric.Canvas(fabricCanvasElement, {
        width: 900,
        height: 700,
        backgroundColor: 'transparent',
        isDrawingMode: false,
        selection: true,
        preserveObjectStacking: true,
        selectionColor: 'rgba(100, 100, 255, 0.3)',
        selectionBorderColor: '#3498db',
        selectionLineWidth: 2
      });
      
      // Set default cursor
      canvas.hoverCursor = 'move';
      
      // Add selection event listeners
      canvas.on('selection:created', handleSelectionChange);
      canvas.on('selection:updated', handleSelectionChange);
      canvas.on('selection:cleared', handleSelectionCleared);
      
      // Add object:modified listener to detect when objects change
      canvas.on('object:modified', (options) => {
        if (options.target && options.target.selectable !== false) {
          saveCurrentPageAnnotations();
        }
      });
      
      // Add welcome message
      const welcomeText = new fabric.Text('PDFviaAI Editor - Upload a PDF to begin', {
        left: 200,
        top: 300,
        fontSize: 32,
        fill: '#3498db',
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontWeight: 'bold',
        selectable: false,
        evented: false
      });
      
      canvas.add(welcomeText);
      canvas.renderAll();
      
      // Store references
      fabricCanvasRef.current = canvas;
      setFabricCanvas(canvas);
      
      // Enforce layering
      setTimeout(enforceCanvasLayering, 100);
      
    } catch (error) {
      console.error('Error initializing Fabric canvas:', error);
      setStatus('❌ Error initializing tools');
    }
  }, [fabricCanvas, enforceCanvasLayering]);

  // Handle selection changes
  const handleSelectionChange = useCallback((options) => {
    if (!fabricCanvas) return;
    
    const selected = fabricCanvas.getActiveObjects();
    setSelectedObjects(selected);
    
    if (selected.length === 1) {
      const obj = selected[0];
      let color = obj.fill || obj.stroke || currentColor;
      if (typeof color === 'object' && color.colorStops) {
        color = '#3498db'; // Default for gradients
      }
      
      // Update current color to match selected object
      if (color && color.startsWith('#')) {
        setCurrentColor(color);
        setCustomHex(color);
      }
    }
  }, [fabricCanvas, currentColor]);

  const handleSelectionCleared = useCallback(() => {
    setSelectedObjects([]);
  }, []);

  // Convert HSL to Hex
  const hslToHex = (h, s, l) => {
    s /= 100;
    l /= 100;
    
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    
    let r = 0, g = 0, b = 0;
    
    if (h >= 0 && h < 60) {
      r = c; g = x; b = 0;
    } else if (h >= 60 && h < 120) {
      r = x; g = c; b = 0;
    } else if (h >= 120 && h < 180) {
      r = 0; g = c; b = x;
    } else if (h >= 180 && h < 240) {
      r = 0; g = x; b = c;
    } else if (h >= 240 && h < 300) {
      r = x; g = 0; b = c;
    } else {
      r = c; g = 0; b = x;
    }
    
    r = Math.round((r + m) * 255);
    g = Math.round((g + m) * 255);
    b = Math.round((b + m) * 255);
    
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };

  // Update color from HSL
  // eslint-disable-next-line
const updateColorFromHSL = useCallback(() => {
    const hex = hslToHex(hue, saturation, lightness);
    setCurrentColor(hex);
    setCustomHex(hex);
  }, [hue, saturation, lightness]);

  // Parse hex to HSL
  const hexToHsl = (hex) => {

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    let r = parseInt(hex.slice(1, 3), 16) / 255;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    let g = parseInt(hex.slice(3, 5), 16) / 255;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    let b = parseInt(hex.slice(5, 7), 16) / 255;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    const max = Math.max(r, g, b);

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    const min = Math.min(r, g, b);

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    let h, s, l = (max + min) / 2;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    if (max === min) {

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      h = s = 0;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    } else {

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      const d = max - min;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      switch (max) {

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
        case g: h = (b - r) / d + 2; break;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
        case b: h = (r - g) / d + 4; break;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
        default: h = 0;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      }

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      h /= 6;

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    }

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    return {

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      h: Math.round(h * 360),

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      s: Math.round(s * 100),

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
      l: Math.round(l * 100)

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
    };

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);
  };

  // Simple history snapshot
  const takeHistorySnapshot = useCallback(() => {
    if (!isRecordingHistory || !pdfName) return;
    
    const snapshot = {
      pageAnnotations: JSON.parse(JSON.stringify(pageAnnotations)),
      currentPage: currentPage,
      timestamp: Date.now()
    };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, snapshot].slice(-20);
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [pageAnnotations, currentPage, isRecordingHistory, pdfName, historyIndex]);

  // Simple undo
  const undo = useCallback(() => {
    if (historyIndex <= 0) {
      setStatus("❌ Nothing to undo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex - 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↩️ Undo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // Simple redo
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) {
      setStatus("❌ Nothing to redo");
      return;
    }
    
    setIsRecordingHistory(false);
    const newIndex = historyIndex + 1;
    const snapshot = history[newIndex];
    
    setPageAnnotations(snapshot.pageAnnotations);
    setHistoryIndex(newIndex);
    setStatus(`↪️ Redo (${newIndex + 1}/${history.length})`);
    
    setTimeout(() => setIsRecordingHistory(true), 100);
  }, [history, historyIndex]);

  // FIXED: Handle hex input change - NO automatic adding to recent colors
  const handleHexChange = (e) => {
    const value = e.target.value;
    if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
      setCustomHex(value);
      setCurrentColor(value);
      const hsl = hexToHsl(value);
      setHue(hsl.h);
      setSaturation(hsl.s);
      setLightness(hsl.l);
      // FIXED: Only update selected objects, don't add to recent colors
      updateSelectedObjectsColor(value, false);
    } else if (value.length <= 7) {
      setCustomHex(value);
    }
  };

  // FIXED: Handle HSL changes - NO automatic adding to recent colors
  const handleHueChange = (e) => {
    const newHue = parseInt(e.target.value);
    setHue(newHue);
    const newColor = hslToHex(newHue, saturation, lightness);
    setCurrentColor(newColor);
    setCustomHex(newColor);
    // FIXED: Only update selected objects, don't add to recent colors
    updateSelectedObjectsColor(newColor, false);
  };

  const handleSaturationChange = (e) => {
    const newSaturation = parseInt(e.target.value);
    setSaturation(newSaturation);
    const newColor = hslToHex(hue, newSaturation, lightness);
    setCurrentColor(newColor);
    setCustomHex(newColor);
    // FIXED: Only update selected objects, don't add to recent colors
    updateSelectedObjectsColor(newColor, false);
  };

  const handleLightnessChange = (e) => {
    const newLightness = parseInt(e.target.value);
    setLightness(newLightness);
    const newColor = hslToHex(hue, saturation, newLightness);
    setCurrentColor(newColor);
    setCustomHex(newColor);
    // FIXED: Only update selected objects, don't add to recent colors
    updateSelectedObjectsColor(newColor, false);
  };

  // Update page input when currentPage changes
  useEffect(() => {
    setPageInput(currentPage.toString());
  }, [currentPage]);

  // Initialize canvas on mount
  useEffect(() => {
    initializeCanvases();
    
    return () => {
      if (fabricCanvas) {
        fabricCanvas.dispose();
      }
    };
  }, [initializeCanvases, fabricCanvas]);

  // FIXED: Update drawing brush color when currentColor changes
  useEffect(() => {
    if (fabricCanvas && fabricCanvas.isDrawingMode) {
      fabricCanvas.freeDrawingBrush.color = currentColor;
    }
  }, [currentColor, fabricCanvas]);

  // Convert hex to rgba with opacity
  const getColorWithOpacity = () => {
    const r = parseInt(currentColor.slice(1, 3), 16);
    const g = parseInt(currentColor.slice(3, 5), 16);
    const b = parseInt(currentColor.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${fillOpacity})`;
  };

  // FIXED: New function to update selected objects color with option to add to recent colors
  const updateSelectedObjectsColor = useCallback((color, addToRecent = true) => {
    if (!fabricCanvas) return;
    
    // Always get fresh selection from canvas to avoid stale state
    const activeObjects = fabricCanvas.getActiveObjects();
    if (activeObjects.length === 0) return;
    
    activeObjects.forEach(obj => {
      // Apply color based on object type
      if (obj.type === 'text' || obj.type === 'i-text') {
        obj.set('fill', color);
      } else if (obj.type === 'line' || obj.type === 'arrow' || obj.type === 'path') {
        obj.set('stroke', color);
      } else {
        // For shapes, apply to both fill and stroke
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        obj.set('fill', `rgba(${r}, ${g}, ${b}, ${fillOpacity})`);
        obj.set('stroke', color);
      }
      
      // Apply stroke width if applicable
      if (obj.type !== 'text' && obj.type !== 'i-text') {
        obj.set('strokeWidth', strokeWidth);
      }
    });

    fabricCanvas.renderAll();
    saveCurrentPageAnnotations();
    
    // Add color to recent ONLY when addToRecent is true
    if (addToRecent) {
      addColorToRecentWhenUsed(color);
    }
    
    if (activeObjects.length > 0) {
      setStatus(`✅ Applied ${color} to ${activeObjects.length} selected annotation(s)`);
    }
  }, [fabricCanvas, fillOpacity, strokeWidth, addColorToRecentWhenUsed]);

  // FIXED: New function to apply color to selected objects WITHOUT adding to recent colors (for simple mode selection)
  const applyColorToSelectedObjectsWithoutRecent = useCallback((color) => {
    updateSelectedObjectsColor(color, false);
  }, [updateSelectedObjectsColor]);

  // FIXED: Apply color to selected objects - USED WHEN CREATING SHAPES OR DRAWING (adds to recent)
  // eslint-disable-next-line
const applyColorToSelectedObjectsWithRecent = useCallback((color) => {
    updateSelectedObjectsColor(color, true);
  }, [updateSelectedObjectsColor]);

  // FIXED: Apply strokeWidth and fillOpacity to selected objects - Use fresh canvas selection
  useEffect(() => {
    if (!fabricCanvas) return;
    
    const activeObjects = fabricCanvas.getActiveObjects();
    if (activeObjects.length === 0) return;
    
    activeObjects.forEach(obj => {
      if (obj.type !== 'text' && obj.type !== 'i-text') {
        obj.set('strokeWidth', strokeWidth);
      }
      
      if (obj.type === 'rect' || obj.type === 'circle' || obj.type === 'triangle') {
        const r = parseInt(currentColor.slice(1, 3), 16);
        const g = parseInt(currentColor.slice(3, 5), 16);
        const b = parseInt(currentColor.slice(5, 7), 16);
        obj.set('fill', `rgba(${r}, ${g}, ${b}, ${fillOpacity})`);
      }
    });
    
    fabricCanvas.renderAll();
    saveCurrentPageAnnotations();
  }, [strokeWidth, fillOpacity, fabricCanvas, currentColor]);

  // FIX 1: SMART STROKE - Force stroke width for line, arrow, draw tools
  const getSmartStrokeWidth = (toolId) => {
    // For line, arrow, and draw tools, ensure at least 1px stroke even with transparent colors
    if ((toolId === 'line' || toolId === 'arrow' || toolId === 'freehand') && strokeWidth === 0) {
      return 1;
    }
    return strokeWidth;
  };

  // Save annotations for current page
  const saveCurrentPageAnnotations = useCallback(() => {
    if (!fabricCanvas || !pdfName) return;
    
    const objects = fabricCanvas.getObjects();
    const annotations = objects
      .filter(obj => obj.selectable !== false)
      .map(obj => obj.toObject());
    
    setPageAnnotations(prev => ({
      ...prev,
      [currentPage]: annotations
    }));
    
    setCurrentPageAnnotations(annotations);

    // Save history
    takeHistorySnapshot();
  }, [fabricCanvas, pdfName, currentPage]);

  // Load PDF file
  const loadPdf = async (file) => {
    try {
      setIsLoading(true);
      setStatus('Loading PDF...');
      setPdfName(file.name);
      setOriginalPdfFile(file);
      
      // Reset state
      setPageAnnotations({});
      setCurrentPage(1);
      setPageInput('1');
      setScale(1.0);
      setSelectedObjects([]);
      
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      setPdfDoc(pdf);
      setTotalPages(pdf.numPages);
      
      await renderPdfPage(pdf, 1, 1.0);
      
      setStatus(`✅ ${file.name} loaded successfully`);
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading PDF:', error);
      setStatus('❌ Failed to load PDF. Please try again.');
      setIsLoading(false);
    }
  };

  // Render PDF page
  const renderPdfPage = async (pdf, pageNum, zoomScale) => {
    try {
      setIsLoading(true);
      setStatus(`Rendering page ${pageNum}...`);
      
      // Save current annotations before switching
      if (pdfDoc && fabricCanvas) {
        saveCurrentPageAnnotations();
      }
      
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: zoomScale });
      
      // Update PDF canvas
      const pdfCanvas = pdfCanvasRef.current;
      if (pdfCanvas) {
        pdfCanvas.width = viewport.width;
        pdfCanvas.height = viewport.height;
        
        const context = pdfCanvas.getContext('2d');
        if (context) {
          context.clearRect(0, 0, pdfCanvas.width, pdfCanvas.height);
          
          await page.render({
            canvasContext: context,
            viewport: viewport
          }).promise;
        }
      }
      
      // Update Fabric canvas
      if (fabricCanvas) {
        // Clear only annotations
        const objects = fabricCanvas.getObjects();
        objects.forEach(obj => {
          if (obj.selectable !== false) {
            fabricCanvas.remove(obj);
          }
        });
        
        fabricCanvas.setDimensions({
          width: viewport.width,
          height: viewport.height
        });
        
        fabricCanvas.setBackgroundColor('transparent', () => {
          fabricCanvas.renderAll();
        });
        
        // Load annotations for this page
        if (pageAnnotations[pageNum]) {
          fabric.util.enlivenObjects(
            pageAnnotations[pageNum],
            (enlivenedObjects) => {
              enlivenedObjects.forEach(obj => {
                fabricCanvas.add(obj);
              });
              fabricCanvas.renderAll();
            },
            'fabric'
          );
        }
        
        // Enforce layering
        setTimeout(enforceCanvasLayering, 100);
      }
      
      setCurrentPage(pageNum);
      setScale(zoomScale);
      setIsLoading(false);
      setStatus(`✅ Page ${pageNum} rendered at ${Math.round(zoomScale * 100)}%`);
      
    } catch (error) {
      console.error('Error rendering page:', error);
      setStatus('❌ Error rendering PDF page');
      setIsLoading(false);
    }
  };

  // Handle file upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file && file.type === 'application/pdf') {
      loadPdf(file);
    } else {
      setStatus('❌ Please select a valid PDF file');
    }
  };

  // Handle page input change
  const handlePageInputChange = (e) => {
    setPageInput(e.target.value);
  };

  // Handle page navigation by input
  const handlePageGo = () => {
    if (!pdfDoc || !pageInput || isLoading) return;
    
    const pageNum = parseInt(pageInput);
    if (isNaN(pageNum) || pageNum < 1 || pageNum > totalPages) {
      setStatus(`❌ Please enter a valid page number (1-${totalPages})`);
      setPageInput(currentPage.toString());
      return;
    }
    
    if (pageNum !== currentPage) {
      renderPdfPage(pdfDoc, pageNum, scale);
    }
  };

  // Handle Enter key in page input
  const handlePageInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      handlePageGo();
    }
  };

  // FIXED: Helper to add shape and auto-add color to recent WHEN USED
  const addShape = (shape, toolId) => {
    if (!fabricCanvas) return;
    
    fabricCanvas.add(shape);
    fabricCanvas.setActiveObject(shape);
    
    // Special handling for text to make it editable
    if (toolId === 'text') {
      shape.enterEditing();
      shape.hiddenTextarea.focus();
    }
    
    fabricCanvas.renderAll();
    saveCurrentPageAnnotations();
    
    // Auto-add color to recent colors ONLY when shape is created
    addColorToRecentWhenUsed(currentColor);
    
    // Enforce layering
    enforceCanvasLayering();
  };

  // EXPORT FUNCTIONS
  
  const exportCurrentPage = async (format = 'png', quality = 0.95) => {
    if (!pdfCanvasRef.current || !fabricCanvas || !pdfName) {
      setStatus('❌ No PDF loaded');
      return;
    }

    try {
      setExporting(true);
      setStatus(`Exporting current page as ${format.toUpperCase()}...`);
      
      const pdfCanvas = pdfCanvasRef.current;
      const fabricCanvasEl = fabricCanvas.lowerCanvasEl || fabricCanvas.getElement();
      
      const combinedCanvas = document.createElement('canvas');
      combinedCanvas.width = pdfCanvas.width;
      combinedCanvas.height = pdfCanvas.height;
      const ctx = combinedCanvas.getContext('2d');
      
      // Draw PDF first
      ctx.drawImage(pdfCanvas, 0, 0);
      // Draw annotations on top
      ctx.drawImage(fabricCanvasEl, 0, 0);
      
      let mimeType, extension;
      switch (format) {
        case 'png':
          mimeType = 'image/png';
          extension = 'png';
          break;
        case 'jpg':
        case 'jpeg':
          mimeType = 'image/jpeg';
          extension = 'jpg';
          break;
        case 'pdf':
          mimeType = 'application/pdf';
          extension = 'pdf';
          break;
        case 'txt':
          return exportTextFromPage(currentPage);
        default:
          mimeType = 'image/png';
          extension = 'png';
      }
      
      if (format === 'pdf') {
        // Create PDF from canvas using jsPDF
        try {
          const orientation = pdfCanvas.width > pdfCanvas.height ? 'landscape' : 'portrait';
          const pdfWidth = pdfCanvas.width * 0.264583;
          const pdfHeight = pdfCanvas.height * 0.264583;
          
          const pdf = new jsPDF({
            orientation: orientation,
            unit: 'mm',
            format: [pdfWidth, pdfHeight]
          });
          
          // Apply quality to PDF by using JPEG for lower quality
          let imgFormat = 'png';
          let imgQuality = 1.0;
          
          if (quality < 1.0) {
            imgFormat = 'jpeg';
            imgQuality = quality;
          }
          
          const imgData = combinedCanvas.toDataURL(`image/${imgFormat}`, imgQuality);
          pdf.addImage(imgData, imgFormat.toUpperCase(), 0, 0, pdfWidth, pdfHeight);
          pdf.save(`${pdfName.replace('.pdf', '')}_page${currentPage}_annotated.pdf`);
        } catch (error) {
          console.error('PDF creation error:', error);
          setStatus('❌ Failed to create PDF');
          setExporting(false);
          return;
        }
      } else {
        // For image formats
        combinedCanvas.toBlob((blob) => {
          if (!blob) {
            setStatus('❌ Failed to create image');
            return;
          }
          
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${pdfName.replace('.pdf', '')}_page${currentPage}_annotated.${extension}`;
          a.click();
          URL.revokeObjectURL(url);
        }, mimeType, format === 'png' ? 1.0 : quality);
      }
      
      setStatus(`✅ Page ${currentPage} exported as ${format.toUpperCase()}`);
      setExporting(false);
      setExportDropdownOpen(false);
      
    } catch (error) {
      console.error('Export error:', error);
      setStatus(`❌ Failed to export as ${format.toUpperCase()}`);
      setExporting(false);
    }
  };

  const exportAllPages = async (format = 'png', quality = 0.95) => {
    if (!pdfDoc || !pdfName) {
      setStatus('❌ No PDF loaded');
      return;
    }

    try {
      setExporting(true);
      setStatus(`Exporting all pages as ${format.toUpperCase()}... This may take a moment.`);
      
      if (format === 'txt') {
        let fullText = '';
        for (let i = 1; i <= totalPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          fullText += `Page ${i}:\n${pageText}\n\n`;
        }
        
        const blob = new Blob([fullText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${pdfName.replace('.pdf', '')}_all_pages.txt`;
        a.click();
        URL.revokeObjectURL(url);
        
        setStatus(`✅ All pages exported as TXT`);
        setExporting(false);
        setExportDropdownOpen(false);
        return;
      }
      
      // For PDF format
      if (format === 'pdf') {
        try {
          const pdf = new jsPDF();
          
          for (let i = 1; i <= totalPages; i++) {
            setStatus(`Processing page ${i} of ${totalPages}...`);
            
            // Render PDF page with annotations
            const page = await pdfDoc.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 });
            
            // Create PDF canvas
            const pdfCanvas = document.createElement('canvas');
            pdfCanvas.width = viewport.width;
            pdfCanvas.height = viewport.height;
            const pdfCtx = pdfCanvas.getContext('2d');
            
            await page.render({
              canvasContext: pdfCtx,
              viewport: viewport
            }).promise;
            
            // Create Fabric canvas for annotations if they exist
            let combinedCanvas = pdfCanvas;
            
            if (pageAnnotations[i] && pageAnnotations[i].length > 0) {
              // Create temporary fabric canvas for annotations
              const fabricCanvasEl = document.createElement('canvas');
              fabricCanvasEl.width = viewport.width;
              fabricCanvasEl.height = viewport.height;
              
              // Initialize temporary fabric canvas
              const tempFabricCanvas = new fabric.Canvas(fabricCanvasEl, {
                width: viewport.width,
                height: viewport.height,
                backgroundColor: 'transparent'
              });
              
              // Load annotations for this page
              await new Promise((resolve) => {
                fabric.util.enlivenObjects(
                  pageAnnotations[i],
                  (enlivenedObjects) => {
                    enlivenedObjects.forEach(obj => {
                      tempFabricCanvas.add(obj);
                    });
                    tempFabricCanvas.renderAll();
                    resolve();
                  },
                  'fabric'
                );
              });
              
              // Combine PDF and annotations
              combinedCanvas = document.createElement('canvas');
              combinedCanvas.width = viewport.width;
              combinedCanvas.height = viewport.height;
              const combinedCtx = combinedCanvas.getContext('2d');
              
              combinedCtx.drawImage(pdfCanvas, 0, 0);
              combinedCtx.drawImage(tempFabricCanvas.lowerCanvasEl || fabricCanvasEl, 0, 0);
              
              tempFabricCanvas.dispose();
            }
            
            // Add page to PDF
            let imgFormat = 'png';
            let imgQuality = 1.0;
            
            if (quality < 1.0) {
              imgFormat = 'jpeg';
              imgQuality = quality;
            }
            
            const imgData = combinedCanvas.toDataURL(`image/${imgFormat}`, imgQuality);
            
            if (i > 1) {
              pdf.addPage();
            }
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const imgWidth = combinedCanvas.width;
            const imgHeight = combinedCanvas.height;
            
            const widthRatio = pdfWidth / imgWidth;
            const heightRatio = pdfHeight / imgHeight;
            const ratio = Math.min(widthRatio, heightRatio);
            
            const width = imgWidth * ratio;
            const height = imgHeight * ratio;
            
            const x = (pdfWidth - width) / 2;
            const y = (pdfHeight - height) / 2;
            
            pdf.addImage(imgData, imgFormat.toUpperCase(), x, y, width, height);
          }
          
          pdf.save(`${pdfName.replace('.pdf', '')}_all_pages_annotated.pdf`);
          setStatus(`✅ All pages exported as PDF with annotations`);
        } catch (error) {
          console.error('PDF export error:', error);
          setStatus('❌ Failed to create PDF');
        }
        
        setExporting(false);
        setExportDropdownOpen(false);
        return;
      }
      
      // For image formats (PNG, JPG) - create zip file
      const zip = new JSZip();
      
      for (let i = 1; i <= totalPages; i++) {
        setStatus(`Processing page ${i} of ${totalPages}...`);
        
        // Render PDF page
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const pdfCanvas = document.createElement('canvas');
        pdfCanvas.width = viewport.width;
        pdfCanvas.height = viewport.height;
        const pdfCtx = pdfCanvas.getContext('2d');
        
        await page.render({
          canvasContext: pdfCtx,
          viewport: viewport
        }).promise;
        
        let combinedCanvas = pdfCanvas;
        
        // Add annotations if they exist for this page
        if (pageAnnotations[i] && pageAnnotations[i].length > 0) {
          // Create temporary fabric canvas for annotations
          const fabricCanvasEl = document.createElement('canvas');
          fabricCanvasEl.width = viewport.width;
          fabricCanvasEl.height = viewport.height;
          
          const tempFabricCanvas = new fabric.Canvas(fabricCanvasEl, {
            width: viewport.width,
            height: viewport.height,
            backgroundColor: 'transparent'
          });
          
          // Load annotations for this page
          await new Promise((resolve) => {
            fabric.util.enlivenObjects(
              pageAnnotations[i],
              (enlivenedObjects) => {
                enlivenedObjects.forEach(obj => {
                  tempFabricCanvas.add(obj);
                });
                tempFabricCanvas.renderAll();
                resolve();
              },
              'fabric'
            );
          });
          
          // Combine PDF and annotations
          combinedCanvas = document.createElement('canvas');
          combinedCanvas.width = viewport.width;
          combinedCanvas.height = viewport.height;
          const combinedCtx = combinedCanvas.getContext('2d');
          
          combinedCtx.drawImage(pdfCanvas, 0, 0);
          combinedCtx.drawImage(tempFabricCanvas.lowerCanvasEl || fabricCanvasEl, 0, 0);
          
          tempFabricCanvas.dispose();
        }
        
        // Convert to blob with proper quality settings
        const blob = await new Promise(resolve => {
          if (format === 'png') {
            // PNG uses max quality
            combinedCanvas.toBlob(resolve, 'image/png', 1.0);
          } else {
            // JPG uses the quality parameter
            combinedCanvas.toBlob(resolve, 'image/jpeg', quality);
          }
        });
        
        zip.file(`page_${i}_annotated.${format}`, blob);
      }
      
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pdfName.replace('.pdf', '')}_all_pages_annotated.zip`;
      a.click();
      URL.revokeObjectURL(url);
      
      setStatus(`✅ All pages exported as ${format.toUpperCase()} in ZIP with annotations`);
      setExporting(false);
      setExportDropdownOpen(false);
      
    } catch (error) {
      console.error('Export all pages error:', error);
      setStatus(`❌ Failed to export all pages as ${format.toUpperCase()}`);
      setExporting(false);
    }
  };

  // Export text from current page
  const exportTextFromPage = async (pageNum) => {
    if (!pdfDoc) {
      setStatus('❌ No PDF loaded');
      return;
    }

    try {
      setExporting(true);
      setStatus('Extracting text from page...');
      
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const text = textContent.items.map(item => item.str).join(' ');
      
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pdfName.replace('.pdf', '')}_page${pageNum}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      
      setStatus(`✅ Page ${pageNum} text exported as TXT`);
      setExporting(false);
      setExportDropdownOpen(false);
      
    } catch (error) {
      console.error('Text export error:', error);
      setStatus('❌ Failed to extract text');
      setExporting(false);
    }
  };

  // Handle export with current settings
  const handleExportCurrent = () => {
    exportCurrentPage(exportFormat, exportQuality);
  };

  const handleExportAll = () => {
    exportAllPages(exportFormat, exportQuality);
  };

  // Handle export dropdown toggle - prevent canvas interference
  const handleExportDropdownToggle = (e) => {
    e.stopPropagation();
    setExportDropdownOpen(!exportDropdownOpen);
  };

  // Close export dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (exportDropdownOpen && !event.target.closest('.export-dropdown-container')) {
        setExportDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [exportDropdownOpen]);

  // Tool functions with smart stroke
  const tools = {
    select: {
      name: 'Select',
      icon: '🖱️',
      color: '#3498db',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('select');
          fabricCanvas.isDrawingMode = false;
          fabricCanvas.selection = true;
          fabricCanvas.hoverCursor = 'move';
          setStatus('Selection tool active');
        }
      }
    },
    
    // FIXED: Enhanced eraser with 13-second duration
    eraser: {
      name: 'Eraser',
      icon: '🧽',
      color: '#e74c3c',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('eraser');
          fabricCanvas.isDrawingMode = false;
          fabricCanvas.selection = false;
          fabricCanvas.hoverCursor = 'not-allowed';
          
          const eraserHandler = (options) => {
            if (options.target && options.target.selectable !== false) {
              fabricCanvas.remove(options.target);
              fabricCanvas.renderAll();
              saveCurrentPageAnnotations();
              setStatus('Annotation removed');
            }
          };
          
          fabricCanvas.on('mouse:down', eraserHandler);
          setStatus('Eraser active - click annotations to remove (13 seconds)');
          
          setTimeout(() => {
            fabricCanvas.off('mouse:down');
            tools.select.action();
            setStatus('Eraser deactivated');
          }, 13000); // 13 seconds
        }
      }
    },
    
    rectangle: {
      name: 'Rectangle',
      icon: '⬜',
      color: '#e74c3c',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('rectangle');
          fabricCanvas.isDrawingMode = false;
          
          const rect = new fabric.Rect({
            left: 100,
            top: 100,
            width: 150,
            height: 100,
            fill: getColorWithOpacity(),
            stroke: currentColor,
            strokeWidth: strokeWidth,
            rx: 4,
            ry: 4,
            selectable: true
          });
          
          addShape(rect, 'rectangle');
          setStatus('Rectangle added');
        }
      }
    },
    
    circle: {
      name: 'Circle',
      icon: '⭕',
      color: '#2ecc71',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('circle');
          fabricCanvas.isDrawingMode = false;
          
          const circle = new fabric.Circle({
            left: 200,
            top: 200,
            radius: 50,
            fill: getColorWithOpacity(),
            stroke: currentColor,
            strokeWidth: strokeWidth,
            selectable: true,
            lockUniScaling: true
          });
          
          addShape(circle, 'circle');
          setStatus('Circle added');
        }
      }
    },
    
    triangle: {
      name: 'Triangle',
      icon: '🔺',
      color: '#f39c12',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('triangle');
          fabricCanvas.isDrawingMode = false;
          
          const triangle = new fabric.Triangle({
            left: 150,
            top: 150,
            width: 100,
            height: 100,
            fill: getColorWithOpacity(),
            stroke: currentColor,
            strokeWidth: strokeWidth,
            selectable: true
          });
          
          addShape(triangle, 'triangle');
          setStatus('Triangle added');
        }
      }
    },
    
    arrow: {
      name: 'Arrow',
      icon: '➡️',
      color: '#9b59b6',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('arrow');
          fabricCanvas.isDrawingMode = false;
          
          // Use smart stroke width for arrow
          const smartStrokeWidth = getSmartStrokeWidth('arrow');
          
          const arrow = new fabric.Path('M 0 0 L 80 0 L 65 -10 M 80 0 L 65 10', {
            left: 100,
            top: 100,
            stroke: currentColor,
            strokeWidth: smartStrokeWidth,
            fill: 'transparent',
            selectable: true
          });
          
          addShape(arrow, 'arrow');
          setStatus('Arrow added (smart stroke: ' + smartStrokeWidth + 'px)');
        }
      }
    },
    
    line: {
      name: 'Line',
      icon: '📏',
      color: '#e67e22',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('line');
          fabricCanvas.isDrawingMode = false;
          
          // Use smart stroke width for line
          const smartStrokeWidth = getSmartStrokeWidth('line');
          
          const line = new fabric.Line([0, 0, 150, 0], {
            left: 150,
            top: 150,
            stroke: currentColor,
            strokeWidth: smartStrokeWidth,
            selectable: true
          });
          
          addShape(line, 'line');
          setStatus('Line added (smart stroke: ' + smartStrokeWidth + 'px)');
        }
      }
    },
    
    text: {
      name: 'Text',
      icon: '📝',
      color: '#1abc9c',
      action: () => {
        if (fabricCanvas) {
          setActiveTool('text');
          fabricCanvas.isDrawingMode = false;
          
          const text = new fabric.IText('Click to edit text', {
            left: 150,
            top: 150,
            fontSize: 16,
            fill: currentColor,
            fontFamily: 'Segoe UI, Arial, sans-serif',
            selectable: true,
            editable: true,
            hasControls: true,
            hasBorders: true,
            textAlign: 'left'
          });
          
          addShape(text, 'text');
          setStatus('Text added - click to edit');
        }
      }
    },
    
    // FIXED: Drawing tool updates color immediately
    freehand: {
      name: 'Draw',
      icon: '✏️',
      color: '#95a5a6',
      action: () => {
        if (fabricCanvas) {
          const isDrawing = fabricCanvas.isDrawingMode;
          
          if (!isDrawing) {
            setActiveTool('freehand');
            fabricCanvas.isDrawingMode = true;
            fabricCanvas.freeDrawingBrush = new fabric.PencilBrush(fabricCanvas);
            fabricCanvas.freeDrawingBrush.color = currentColor;
            
            // Use smart stroke width for drawing
            const smartStrokeWidth = getSmartStrokeWidth('freehand');
            fabricCanvas.freeDrawingBrush.width = smartStrokeWidth;
            
            fabricCanvas.hoverCursor = 'crosshair';
            setStatus('Drawing mode active (smart stroke: ' + smartStrokeWidth + 'px)');
            
            fabricCanvas.on('mouse:up', () => {
              saveCurrentPageAnnotations();
              // Add color to recent when drawing stroke is completed
              addColorToRecentWhenUsed(currentColor);
            });
          } else {
            fabricCanvas.isDrawingMode = false;
            tools.select.action();
            setStatus('Drawing mode disabled');
          }
        }
      }
    },
    
    // Delete Selected feature
    deleteSelected: {
      name: 'Delete Selected',
      icon: '🗑️',
      color: '#e74c3c',
      action: () => {
        if (fabricCanvas) {
          const activeObjects = fabricCanvas.getActiveObjects();
          if (activeObjects.length > 0) {
            fabricCanvas.remove(...activeObjects);
            fabricCanvas.discardActiveObject();
            fabricCanvas.renderAll();
            saveCurrentPageAnnotations();
            setSelectedObjects([]);
            setStatus(`Deleted ${activeObjects.length} selected annotation(s)`);
          } else {
            setStatus('❌ No annotations selected');
          }
        }
      }
    },
    
    clearAll: {
      name: 'Clear All',
      icon: '🗑️',
      color: '#c0392b',
      action: () => {
        if (fabricCanvas) {
          const objects = fabricCanvas.getObjects();
          objects.forEach(obj => {
            if (obj.selectable !== false) {
              fabricCanvas.remove(obj);
            }
          });
          fabricCanvas.renderAll();
          saveCurrentPageAnnotations();
          setSelectedObjects([]);
          setStatus('All annotations cleared');
        }
      }
    },
    
    zoomIn: {
      name: 'Zoom In',
      icon: '➕',
      color: '#2c3e50',
      action: () => {
        if (pdfDoc) {
          const newScale = Math.min(scale * 1.25, 3.0);
          renderPdfPage(pdfDoc, currentPage, newScale);
        }
      }
    },
    
    zoomOut: {
      name: 'Zoom Out',
      icon: '➖',
      color: '#2c3e50',
      action: () => {
        if (pdfDoc) {
          const newScale = Math.max(scale / 1.25, 0.5);
          renderPdfPage(pdfDoc, currentPage, newScale);
        }
      }
    },
    
  undo: {
    name: "Undo",
    icon: "↩️",
    color: "#9b59b6",
    action: () => undo()
  },
  redo: {
    name: "Redo",
    icon: "↪️",
    color: "#9b59b6",
    action: () => redo()
  },
    zoomReset: {
      name: 'Reset Zoom',
      icon: '🔍',
      color: '#9b59b6',
      action: () => {
        if (pdfDoc) {
          renderPdfPage(pdfDoc, currentPage, 1.0);
        }
      }
    },
    
    prevPage: {
      name: 'Previous',
      icon: '⬅️',
      color: '#3498db',
      action: () => {
        if (pdfDoc && currentPage > 1) {
          renderPdfPage(pdfDoc, currentPage - 1, scale);
        }
      }
    },
    
    nextPage: {
      name: 'Next',
      icon: '➡️',
      color: '#3498db',
      action: () => {
        if (pdfDoc && currentPage < totalPages) {
          renderPdfPage(pdfDoc, currentPage + 1, scale);
        }
      }
    }
  };

  // 12 most used global colors
  const colorPalette = [
    '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF',
    '#FFA500', '#800080', '#A52A2A', '#000000', '#FFFFFF', '#808080'
  ];

  // Highlighter colors (transparent, stroke 0)
  const highlighterColors = [
    { color: '#FFFF00', name: 'Yellow' },
    { color: '#00FF00', name: 'Green' },
    { color: '#FF00FF', name: 'Pink' },
    { color: '#0000FF', name: 'Blue' }
  ];

  // FIXED: Handle color selection - SIMPLE MODE - NO auto add to recent colors
  const handleColorSelect = (color) => {
    setCurrentColor(color);
    setFillOpacity(1.0);
    setStrokeWidth(2);
    setCustomHex(color);
    const hsl = hexToHsl(color);
    setHue(hsl.h);
    setSaturation(hsl.s);
    setLightness(hsl.l);
    
    // FIXED: Apply color to selected objects WITHOUT adding to recent colors
    if (selectedObjects.length > 0) {
      applyColorToSelectedObjectsWithoutRecent(color);
      setStatus(`Applied ${color} to ${selectedObjects.length} selected annotation(s)`);
    } else {
      setStatus(`Color ${color} selected (not applied to any annotation)`);
    }
  };

  // FIXED: Handle recent color selection - NO auto add to recent colors
  const handleRecentColorSelect = (color) => {
    setCurrentColor(color);
    setFillOpacity(1.0);
    setStrokeWidth(2);
    setCustomHex(color);
    const hsl = hexToHsl(color);
    setHue(hsl.h);
    setSaturation(hsl.s);
    setLightness(hsl.l);
    
    // FIXED: Apply color to selected objects WITHOUT adding to recent colors
    if (selectedObjects.length > 0) {
      applyColorToSelectedObjectsWithoutRecent(color);
      setStatus(`Applied recent color ${color} to ${selectedObjects.length} selected annotation(s)`);
    } else {
      setStatus(`Recent color ${color} selected (not applied to any annotation)`);
    }
  };

  // FIXED: Handle highlighter color selection - NO auto add to recent colors
  const handleHighlighterSelect = (highlighter) => {
    const { color, name } = highlighter;
    setCurrentColor(color);
    setFillOpacity(0.3);
    setStrokeWidth(0);
    setCustomHex(color);
    
    // FIXED: Apply color to selected objects WITHOUT adding to recent colors
    if (selectedObjects.length > 0) {
      applyColorToSelectedObjectsWithoutRecent(color);
      setStatus(`Applied ${name} highlighter to ${selectedObjects.length} selected annotation(s)`);
    } else {
      setStatus(`${name} highlighter selected (not applied to any annotation)`);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+Z for undo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      // Ctrl+Y for redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);
  return (
    <div style={{
      padding: '15px',
      fontFamily: 'Segoe UI, Arial, sans-serif',
      maxWidth: '1700px',
      margin: '0 auto',
      backgroundColor: '#f5f7fa',
      minHeight: '100vh'
    }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '15px' }}>
        <h1 style={{
          color: '#2c3e50',
          marginBottom: '5px',
          fontSize: '2rem',
          fontWeight: 'bold',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          PDFviaAI Editor - Complete Version
        </h1>
        <p style={{ 
          color: '#7f8c8d', 
          marginBottom: '10px', 
          fontSize: '0.9rem',
        }}>
          Enhanced Tools • Auto Color Apply • Last 10 Recent Colors • 13s Eraser
        </p>
        
        {/* Status Bar */}
        <div style={{
          display: 'inline-block',
          padding: '8px 20px',
          background: isLoading ? '#fff3cd' : (exporting ? '#fff3cd' : '#d4edda'),
          borderRadius: '15px',
          color: isLoading ? '#856404' : (exporting ? '#856404' : '#155724'),
          fontWeight: '500',
          fontSize: '12px',
          boxShadow: '0 3px 5px rgba(0,0,0,0.05)'
        }}>
          {isLoading ? '⏳ Loading...' : (exporting ? '⏳ Exporting...' : status)}
        </div>
      </div>

      {/* Hidden file input */}
      <input
        type="file"
        accept=".pdf"
        onChange={handleFileUpload}
        ref={fileInputRef}
        style={{ display: 'none' }}
      />

      {/* Main Layout */}
      <div style={{ 
        display: 'flex', 
        gap: '15px',
        height: 'calc(100vh - 150px)',
        minHeight: '650px',
        width: '100%'
      }}>
        {/* Left Sidebar - Tools */}
        <div style={{
          width: '400px',
          background: 'white',
          borderRadius: '10px',
          padding: '15px',
          boxShadow: '0 4px 15px rgba(0,0,0,0.08)',
          height: '100%',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '15px',
          flexShrink: 0
        }}>
          {/* UPLOAD BUTTON */}
          <div style={{ 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            borderRadius: '8px',
            padding: '15px',
            textAlign: 'center',
            color: 'white',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '14px',
            boxShadow: '0 3px 10px rgba(102, 126, 234, 0.3)',
            marginBottom: '5px'
          }}
          onClick={() => fileInputRef.current.click()}
          >
            📤 Upload PDF
          </div>

          {/* COMPACT COLOR PICKER */}
          <div style={{ 
            background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
            borderRadius: '8px',
            padding: '10px'
          }}>
            <div style={{ 
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '8px'
            }}>
              <div style={{ 
                fontSize: '12px', 
                fontWeight: '600', 
                color: '#2c3e50'
              }}>
                🎨 Color
              </div>
              <button
                onClick={() => setShowAdvancedColor(!showAdvancedColor)}
                style={{
                  padding: '3px 8px',
                  background: showAdvancedColor ? '#3498db' : '#f8f9fa',
                  color: showAdvancedColor ? 'white' : '#6c757d',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                {showAdvancedColor ? 'Simple' : 'Advanced'}
              </button>
            </div>
            
            {/* Current Color Display */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: '10px',
              padding: '8px',
              background: '#f8f9fa',
              borderRadius: '6px',
              border: '1px solid #e9ecef'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                background: currentColor,
                border: '2px solid white',
                borderRadius: '6px',
                boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                marginRight: '10px'
              }}></div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '11px', color: '#6c757d', marginBottom: '2px' }}>
                  Current Color
                </div>
                <div style={{ 
                  fontWeight: '600', 
                  color: '#2c3e50',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  letterSpacing: '0.5px'
                }}>
                  {currentColor.toUpperCase()}
                </div>
                <div style={{ fontSize: '9px', color: '#95a5a6', marginTop: '2px' }}>
                  Opacity: {Math.round(fillOpacity * 100)}% • Stroke: {strokeWidth}px
                  {strokeWidth === 0 && ' (smart stroke for line/arrow/draw: 1px)'}
                </div>
              </div>
            </div>
            
            {/* Advanced Color Controls */}
            {showAdvancedColor && (
              <div style={{
                background: '#f8f9fa',
                borderRadius: '6px',
                padding: '8px',
                marginBottom: '10px',
                border: '1px solid #e9ecef'
              }}>
                {/* Hex Input */}
                <div style={{ marginBottom: '8px' }}>
                  <div style={{ 
                    fontSize: '10px', 
                    color: '#6c757d', 
                    marginBottom: '4px',
                    fontWeight: '500'
                  }}>
                    Hex Color
                  </div>
                  <input
                    type="text"
                    value={customHex}
                    onChange={handleHexChange}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                      color: '#2c3e50'
                    }}
                    placeholder="#000000"
                  />
                </div>
                
                {/* HSL Sliders */}
                <div style={{ marginBottom: '6px' }}>
                  <div style={{ 
                    fontSize: '9px',
                    color: '#6c757d',
                    marginBottom: '2px'
                  }}>
                    Hue: {hue}°
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={hue}
                    onChange={handleHueChange}
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: '2px',
                      background: 'linear-gradient(90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)'
                    }}
                  />
                </div>
                
                <div style={{ marginBottom: '6px' }}>
                  <div style={{ 
                    fontSize: '9px',
                    color: '#6c757d',
                    marginBottom: '2px'
                  }}>
                    Saturation: {saturation}%
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={saturation}
                    onChange={handleSaturationChange}
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: '2px',
                      background: `linear-gradient(90deg, hsl(${hue}, 0%, 50%), hsl(${hue}, 100%, 50%))`
                    }}
                  />
                </div>
                
                <div style={{ marginBottom: '8px' }}>
                  <div style={{ 
                    fontSize: '9px',
                    color: '#6c757d',
                    marginBottom: '2px'
                  }}>
                    Lightness: {lightness}%
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={lightness}
                    onChange={handleLightnessChange}
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: '2px',
                      background: `linear-gradient(90deg, #000000, hsl(${hue}, ${saturation}%, 50%), #ffffff)`
                    }}
                  />
                </div>
              </div>
            )}
            
            {/* FIXED: Recent Colors Section - Last 10 used colors, ONLY when applied to annotations */}
            {recentColors.length > 0 && (
              <div style={{ marginBottom: '10px' }}>
                <div style={{ 
                  fontSize: '10px', 
                  color: '#6c757d', 
                  marginBottom: '6px',
                  fontWeight: '500'
                }}>
                  ⏰ Recent Colors (Last 10)
                </div>
                <div style={{ 
                  display: 'flex',
                  gap: '6px',
                  justifyContent: 'center',
                  flexWrap: 'wrap'
                }}>
                  {recentColors.map((color, index) => (
                    <button
                      key={index}
                      onClick={() => handleRecentColorSelect(color)}
                      style={{
                        width: '28px',
                        height: '28px',
                        background: color,
                        border: `2px solid ${currentColor === color ? '#2c3e50' : '#fff'}`,
                        borderRadius: '4px',
                        cursor: 'pointer',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        transition: 'transform 0.2s',
                        padding: 0
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
                      onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}
            
            {/* Quick Colors */}
            <div style={{ marginBottom: '10px' }}>
              <div style={{ 
                fontSize: '10px', 
                color: '#6c757d', 
                marginBottom: '5px',
                fontWeight: '500'
              }}>
                Quick Colors
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '5px' }}>
                {colorPalette.map((color, index) => (
                  <button
                    key={index}
                    onClick={() => handleColorSelect(color)}
                    style={{
                      width: '28px',
                      height: '28px',
                      background: color,
                      border: `2px solid ${currentColor === color ? '#2c3e50' : (color === '#FFFFFF' ? '#e0e0e0' : '#fff')}`,
                      borderRadius: '4px',
                      cursor: 'pointer',
                      boxShadow: color === '#FFFFFF' ? '0 1px 3px rgba(0,0,0,0.2)' : '0 1px 3px rgba(0,0,0,0.1)',
                      transition: 'transform 0.2s',
                      padding: 0
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    title={color}
                  />
                ))}
              </div>
            </div>
            
            {/* Highlighter Colors */}
            <div style={{ marginBottom: '10px' }}>
              <div style={{ 
                fontSize: '10px', 
                color: '#6c757d', 
                marginBottom: '5px',
                fontWeight: '500'
              }}>
                🖍️ Highlighter Colors
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
                {highlighterColors.map((highlighter, index) => (
                  <button
                    key={index}
                    onClick={() => handleHighlighterSelect(highlighter)}
                    style={{
                      width: '100%',
                      height: '32px',
                      background: highlighter.color,
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '9px',
                      fontWeight: '500',
                      color: '#2c3e50',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'transform 0.2s',
                      opacity: 0.7,
                      padding: 0
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    title={`${highlighter.name} highlighter`}
                  />
                ))}
              </div>
            </div>
            
            {/* Stroke Width and Opacity */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '5px' }}>
              <div>
                <div style={{ 
                  fontSize: '10px', 
                  color: '#6c757d', 
                  marginBottom: '3px',
                  fontWeight: '500'
                }}>
                  Stroke: {strokeWidth}px
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
                  style={{
                    width: '100%',
                    height: '4px',
                    borderRadius: '2px',
                    background: `linear-gradient(90deg, #e9ecef 0%, #e9ecef ${strokeWidth*10}%, #2c3e50 ${strokeWidth*10}%, #2c3e50 ${strokeWidth*10}%, #e9ecef ${strokeWidth*10}%)`
                  }}
                />
              </div>
              
              <div>
                <div style={{ 
                  fontSize: '10px', 
                  color: '#6c757d', 
                  marginBottom: '3px',
                  fontWeight: '500'
                }}>
                  Opacity: {Math.round(fillOpacity * 100)}%
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={fillOpacity}
                  onChange={(e) => setFillOpacity(parseFloat(e.target.value))}
                  style={{
                    width: '100%',
                    height: '4px',
                    borderRadius: '2px',
                    background: `linear-gradient(90deg, ${currentColor}00 0%, ${currentColor}80 50%, ${currentColor}ff 100%)`
                  }}
                />
              </div>
            </div>

            {/* Selected Object Info */}
            {selectedObjects.length > 0 && (
              <div style={{
                marginTop: '10px',
                padding: '8px',
                background: '#e8f4fd',
                borderRadius: '6px',
                border: '1px solid #b6e0fe',
                fontSize: '9px',
                color: '#0c5460'
              }}>
                <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                  {selectedObjects.length === 1 
                    ? `📋 1 object selected`
                    : `📋 ${selectedObjects.length} objects selected`}
                </div>
                <div style={{ marginTop: '4px', fontStyle: 'italic' }}>
                  💡 Select a color to apply to selected object(s)
                </div>
              </div>
            )}
          </div>

          {/* ALL TOOLS */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {/* Shapes */}
            <div style={{ 
              background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
              borderRadius: '8px',
              padding: '10px',
              marginBottom: '8px'
            }}>
              <div style={{ 
                fontSize: '12px', 
                fontWeight: '600', 
                color: '#2c3e50',
                marginBottom: '6px'
              }}>
                🔷 Shapes
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {['rectangle', 'circle', 'triangle', 'line', 'arrow', 'text'].map((toolId) => {
                  const tool = tools[toolId];
                  const isActive = activeTool === toolId;
                  return (
                    <button
                      key={toolId}
                      onClick={() => tool.action()}
                      disabled={!pdfName || isLoading}
                      style={{
                        padding: '6px 3px',
                        background: isActive ? 
                          `linear-gradient(135deg, ${tool.color} 0%, ${tool.color}99 100%)` :
                          'linear-gradient(135deg, #2c3e50 0%, #34495e 100%)',
                        color: 'white',
                        border: `1px solid ${isActive ? tool.color : 'transparent'}`,
                        borderRadius: '5px',
                        cursor: (!pdfName || isLoading) ? 'not-allowed' : 'pointer',
                        fontSize: '9px',
                        opacity: (!pdfName || isLoading) ? 0.5 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '3px'
                      }}
                    >
                      <span style={{ fontSize: '0.9rem' }}>{tool.icon}</span>
                      <span>{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Annotation Tools */}
            <div style={{ 
              background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
              borderRadius: '8px',
              padding: '10px',
              marginBottom: '8px'
            }}>
              <div style={{ 
                fontSize: '12px', 
                fontWeight: '600', 
                color: '#2c3e50',
                marginBottom: '6px'
              }}>
                ✏️ Annotation Tools
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                {['select', 'freehand', 'eraser', 'deleteSelected', 'undo', 'redo'].map((toolId) => {
                  const tool = tools[toolId];
                  const isActive = activeTool === toolId;
                  return (
                    <button
                      key={toolId}
                      onClick={() => tool.action()}
                      disabled={!pdfName || isLoading}
                      style={{
                        padding: '6px 3px',
                        background: isActive ? 
                          `linear-gradient(135deg, ${tool.color} 0%, ${tool.color}99 100%)` :
                          'linear-gradient(135deg, #2c3e50 0%, #34495e 100%)',
                        color: 'white',
                        border: `1px solid ${isActive ? tool.color : 'transparent'}`,
                        borderRadius: '5px',
                        cursor: (!pdfName || isLoading) ? 'not-allowed' : 'pointer',
                        fontSize: '9px',
                        opacity: (!pdfName || isLoading) ? 0.5 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '3px'
                      }}
                    >
                      <span style={{ fontSize: '0.9rem' }}>{tool.icon}</span>
                      <span>{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Object Manipulation Tools */}
            <div style={{ 
              background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
              borderRadius: '8px',
              padding: '10px',
              marginBottom: '8px'
            }}>
              <div style={{ 
                fontSize: '12px', 
                fontWeight: '600', 
                color: '#2c3e50',
                marginBottom: '6px'
              }}>
                🔧 Object Tools
              </div>
              <button
                onClick={tools.clearAll.action}
                disabled={!pdfName || isLoading || !fabricCanvas}
                style={{
                  width: '100%',
                  padding: '8px',
                  background: 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: (!pdfName || isLoading || !fabricCanvas) ? 'not-allowed' : 'pointer',
                  fontSize: '10px',
                  fontWeight: '600',
                  opacity: (!pdfName || isLoading || !fabricCanvas) ? 0.5 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px'
                }}
              >
                <span>🗑️</span>
                <span>Clear All Annotations</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Editor Area */}
        <div style={{ 
          flex: 1,
          background: 'white',
          borderRadius: '10px',
          padding: '12px',
          boxShadow: '0 4px 15px rgba(0,0,0,0.08)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          minWidth: '1000px'
        }}>
          {/* NAVIGATION CONTROLS */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
            padding: '10px',
            background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
            borderRadius: '6px',
            border: '1px solid #dee2e6',
            gap: '10px',
            flexWrap: 'nowrap'
          }}>
            {/* Page Navigation */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              flex: '0 0 250px'
            }}>
              <button
                onClick={tools.prevPage.action}
                disabled={currentPage <= 1 || isLoading}
                style={{
                  padding: '6px 12px',
                  background: currentPage > 1 ? '#3498db' : '#bdc3c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: currentPage > 1 ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
              >
                ← Prev
              </button>
              
              <div style={{ textAlign: 'center', minWidth: '160px' }}>
                <div style={{ fontWeight: '600', color: '#2c3e50', fontSize: '13px', marginBottom: '4px' }}>
                  Page {currentPage} of {totalPages}
                </div>
                
                {/* Page Navigation Input */}
                {pdfName && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
                    <input
                      ref={pageInputRef}
                      type="number"
                      min="1"
                      max={totalPages}
                      value={pageInput}
                      onChange={handlePageInputChange}
                      onKeyDown={handlePageInputKeyDown}
                      style={{
                        width: '50px',
                        padding: '4px 6px',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                        fontSize: '11px',
                        textAlign: 'center',
                        color: '#2c3e50',
                        backgroundColor: 'white'
                      }}
                      disabled={isLoading}
                      placeholder="Page #"
                    />
                    <button
                      onClick={handlePageGo}
                      disabled={isLoading}
                      style={{
                        padding: '4px 8px',
                        background: '#3498db',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '500',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        opacity: isLoading ? 0.5 : 1,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Go
                    </button>
                  </div>
                )}
                
                {pdfName && (
                  <div style={{ 
                    fontSize: '9px', 
                    color: '#7f8c8d', 
                    maxWidth: '180px', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis', 
                    whiteSpace: 'nowrap',
                    marginTop: '4px'
                  }}>
                    {pdfName}
                  </div>
                )}
              </div>
              
              <button
                onClick={tools.nextPage.action}
                disabled={currentPage >= totalPages || isLoading}
                style={{
                  padding: '6px 12px',
                  background: currentPage < totalPages ? '#3498db' : '#bdc3c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: currentPage < totalPages ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
              >
                Next →
              </button>
            </div>
            
            {/* EXPORT SECTION */}
            <div className="export-dropdown-container" style={{ 
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              flex: '1 1 auto',
              minWidth: '300px',
              maxWidth: '400px'
            }}>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '4px', justifyContent: 'center' }}>
                <button
                  onClick={handleExportCurrent}
                  disabled={!pdfName || isLoading || exporting}
                  style={{
                    padding: '6px 12px',
                    background: 'linear-gradient(135deg, #2ecc71 0%, #27ae60 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: (!pdfName || isLoading || exporting) ? 'not-allowed' : 'pointer',
                    fontSize: '11px',
                    fontWeight: '600',
                    opacity: (!pdfName || isLoading || exporting) ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <span>📄</span>
                  <span>Export Current</span>
                </button>
                
                <button
                  onClick={handleExportAll}
                  disabled={!pdfName || isLoading || exporting}
                  style={{
                    padding: '6px 12px',
                    background: 'linear-gradient(135deg, #3498db 0%, #2980b9 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: (!pdfName || isLoading || exporting) ? 'not-allowed' : 'pointer',
                    fontSize: '11px',
                    fontWeight: '600',
                    opacity: (!pdfName || isLoading || exporting) ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    whiteSpace: 'nowrap'
                }}
                >
                  <span>📚</span>
                  <span>Export All</span>
                </button>
                
                <button
                  onClick={handleExportDropdownToggle}
                  disabled={!pdfName || isLoading || exporting}
                  style={{
                    padding: '6px 10px',
                    background: '#9b59b6',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: (!pdfName || isLoading || exporting) ? 'not-allowed' : 'pointer',
                    fontSize: '11px',
                    opacity: (!pdfName || isLoading || exporting) ? 0.5 : 1,
                    whiteSpace: 'nowrap'
                  }}
                >
                  ⚙️
                </button>
              </div>
              
              {/* Export Settings Dropdown */}
              {exportDropdownOpen && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'white',
                  borderRadius: '6px',
                  padding: '10px',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.15)',
                  zIndex: 10000,
                  minWidth: '250px',
                  border: '1px solid #dee2e6',
                  marginTop: '5px'
                }}>
                  <div style={{ 
                    fontSize: '12px', 
                    fontWeight: '600', 
                    color: '#2c3e50',
                    marginBottom: '8px',
                    textAlign: 'center'
                  }}>
                    Export Settings
                  </div>
                  
                  {/* Format Selection */}
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{ 
                      fontSize: '10px', 
                      color: '#6c757d', 
                      marginBottom: '5px',
                      fontWeight: '500'
                    }}>
                      Format
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', justifyContent: 'center' }}>
                      {['png', 'jpg', 'pdf', 'txt'].map((format) => (
                        <button
                          key={format}
                          onClick={() => setExportFormat(format)}
                          style={{
                            padding: '4px 8px',
                            background: exportFormat === format ? 
                              (format === 'pdf' ? '#e74c3c' : 
                               format === 'txt' ? '#95a5a6' : 
                               format === 'jpg' ? '#f39c12' : '#3498db') : 
                              '#f8f9fa',
                            color: exportFormat === format ? 'white' : '#6c757d',
                            border: '1px solid #dee2e6',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '10px',
                            fontWeight: '500',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {format.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: '9px', color: '#95a5a6', marginTop: '4px', textAlign: 'center' }}>
                      {exportFormat === 'pdf' && 'Multi-page PDF with images & annotations'}
                      {exportFormat === 'txt' && 'Text extraction only'}
                      {exportFormat === 'jpg' && 'Best for photos (quality affects file size)'}
                      {exportFormat === 'png' && 'Lossless quality (max quality always)'}
                    </div>
                  </div>
                  
                  {/* Quality Slider - Shows for JPG and PDF only */}
                  {(exportFormat === 'jpg' || exportFormat === 'pdf') && (
                    <div style={{ marginBottom: '8px' }}>
                      <div style={{ 
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '10px', 
                        color: '#6c757d', 
                        marginBottom: '5px'
                      }}>
                        <span>Quality: {Math.round(exportQuality * 100)}%</span>
                        <span>
                          {exportQuality >= 0.9 ? 'Best' : 
                           exportQuality >= 0.7 ? 'High' : 
                           exportQuality >= 0.5 ? 'Medium' : 'Low'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.05"
                        value={exportQuality}
                        onChange={(e) => setExportQuality(parseFloat(e.target.value))}
                        style={{
                          width: '100%',
                          height: '5px',
                          borderRadius: '3px',
                          background: `linear-gradient(90deg, #e74c3c 0%, #f39c12 ${exportQuality*50}%, #2ecc71 ${exportQuality*100}%)`,
                          cursor: 'pointer'
                        }}
                      />
                      <div style={{ fontSize: '8px', color: '#95a5a6', marginTop: '3px', textAlign: 'center' }}>
                        {exportFormat === 'jpg' ? 'Affects JPG file size & quality' : 'Affects PDF image quality (uses JPEG for <100%)'}
                      </div>
                    </div>
                  )}
                  
                  {/* PNG Quality Note */}
                  {exportFormat === 'png' && (
                    <div style={{
                      padding: '6px',
                      background: '#e8f4fd',
                      borderRadius: '4px',
                      border: '1px solid #b6e0fe',
                      fontSize: '9px',
                      color: '#0c5460',
                      marginTop: '8px',
                      textAlign: 'center'
                    }}>
                      ℹ️ PNG always uses maximum quality (lossless format)
                    </div>
                  )}
                </div>
              )}
              
              {/* Current Format Indicator */}
              <div style={{ 
                fontSize: '9px', 
                color: '#7f8c8d',
                textAlign: 'center',
                whiteSpace: 'nowrap'
              }}>
                Format: {exportFormat.toUpperCase()} • 
                {exportFormat === 'png' ? ' Lossless' : ` Quality: ${Math.round(exportQuality * 100)}%`}
              </div>
            </div>
            
            {/* Zoom Controls */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              flex: '0 0 200px',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={tools.zoomOut.action}
                disabled={!pdfName || isLoading || scale <= 0.5}
                style={{
                  padding: '6px 10px',
                  background: '#95a5a6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: (!pdfName || isLoading || scale <= 0.5) ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  opacity: (!pdfName || isLoading || scale <= 0.5) ? 0.5 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                ➖
              </button>
              
              <div style={{ textAlign: 'center', minWidth: '70px' }}>
                <div style={{ fontWeight: '600', color: '#2c3e50', fontSize: '14px' }}>
                  {Math.round(scale * 100)}%
                </div>
                <div style={{ fontSize: '9px', color: '#7f8c8d' }}>
                  Zoom
                </div>
              </div>
              
              <button
                onClick={tools.zoomIn.action}
                disabled={!pdfName || isLoading || scale >= 3.0}
                style={{
                  padding: '6px 10px',
                  background: '#95a5a6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: (!pdfName || isLoading || scale >= 3.0) ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  opacity: (!pdfName || isLoading || scale >= 3.0) ? 0.5 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                ➕
              </button>
              
              <button
                onClick={tools.zoomReset.action}
                disabled={!pdfName || isLoading || scale === 1.0}
                style={{
                  padding: '6px 10px',
                  background: '#9b59b6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: (!pdfName || isLoading || scale === 1.0) ? 'not-allowed' : 'pointer',
                  fontSize: '11px',
                  opacity: (!pdfName || isLoading || scale === 1.0) ? 0.5 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                Reset
              </button>
            </div>
          </div>

          {/* PDF Preview Area */}
          <div style={{ 
            position: 'relative',
            flex: 1,
            border: '1px solid #e0e0e0',
            borderRadius: '6px',
            overflow: 'auto',
            background: '#f5f5f5',
            minHeight: '500px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
            padding: '10px'
          }}>
            {isLoading && (
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                background: 'rgba(255, 255, 255, 0.95)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000
              }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  border: '3px solid #f3f3f3',
                  borderTop: '3px solid #3498db',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  marginBottom: '12px'
                }}></div>
                <p style={{ color: '#2c3e50', fontWeight: '600', fontSize: '13px' }}>
                  {pdfName ? 'Processing...' : 'Initializing...'}
                </p>
              </div>
            )}
            
            <div 
              ref={containerRef}
              style={{
                position: 'relative',
                maxWidth: '100%',
                maxHeight: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start'
              }}
            />
            
            {!pdfName && !isLoading && (
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '15px',
                background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)'
              }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>📄</div>
                <h3 style={{ marginBottom: '8px', color: '#2c3e50', fontSize: '16px' }}>
                  No PDF Loaded
                </h3>
                <p style={{ 
                  marginBottom: '12px', 
                  textAlign: 'center', 
                  color: '#6c757d',
                  fontSize: '11px'
                }}>
                  Upload a PDF to start editing with all enhanced tools
                </p>
              </div>
            )}
          </div>
          
          {/* Statistics */}
          {pdfName && (
            <div style={{
              display: 'flex',
              justifyContent: 'space-around',
              marginTop: '8px',
              padding: '8px',
              background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
              borderRadius: '6px',
              fontSize: '10px',
              color: '#2c3e50'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: '600' }}>🖍️ Annotations</div>
                <div>{currentPageAnnotations.length}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: '600' }}>📄 Total Pages</div>
                <div>{totalPages}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: '600' }}>🎨 Selected</div>
                <div>{selectedObjects.length}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: '600' }}>🔍 Zoom</div>
                <div>{Math.round(scale * 100)}%</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: '600' }}>📤 Export</div>
                <div>{exportFormat.toUpperCase()}</div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <style jsx="true">{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        /* Consistent slider thumb style for ALL sliders */
        input[type="range"] {
          -webkit-appearance: none;
          appearance: none;
          background: transparent;
          cursor: pointer;
        }
        
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: ${currentColor === '#FFFFFF' ? '#666' : currentColor};
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 1px 3px rgba(0,0,0,0.2);
        }
        
        input[type="range"]::-moz-range-thumb {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: ${currentColor === '#FFFFFF' ? '#666' : currentColor};
          cursor: pointer;
          border: 2px solid white;
          boxShadow: 0 1px 3px rgba(0,0,0,0.2);
        }
        
        /* Hide number input arrows */
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        
        input[type="number"] {
          -moz-appearance: textfield;
        }
      `}</style>
    </div>
  );
};

export default PDFEditorAllTools;
