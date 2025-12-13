/* eslint-disable */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { fabric } from 'fabric';
import * as pdfjsLib from 'pdfjs-dist/build/pdf';
import JSZip from 'jszip';
import jsPDF from 'jspdf';

// Set up PDF.js worker - using CDN for reliability
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajaxils/pdf.js/3.6.172/pdf.worker.min.js";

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

  // ===== UNDO/REDO STATE =====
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
