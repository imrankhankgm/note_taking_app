import React, { useEffect, useState } from "react";
import { Stage, Layer, Line } from "react-konva";
import { Box, Paper } from "@mui/material";

const DrawingCanvas = ({
  pages,
  currentPage,
  handleMouseDown,
  handleMouseMove,
  handleMouseUp
}) => {
  // A4 paper is 210mm × 297mm (8.27 × 11.69 inches)
  // At 100 DPI, that's 827 × 1169 pixels. This is the fixed logical
  // coordinate space strokes are saved in, regardless of window size.
  const a4Width = 827; // A4 width at 100 DPI
  const a4Height = 1169; // A4 height at 100 DPI

  // Recompute the display size when the window is resized.
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Limit canvas width based on window size while maintaining A4 proportions.
  // The Stage is scaled (see below), so saved points stay in the fixed
  // 827×1169 space and files load identically at any window size.
  const canvasWidth = Math.min(windowWidth * 0.8, a4Width);
  const scale = canvasWidth / a4Width;
  const canvasHeight = a4Height * scale;

  return (
    <Box
      sx={{
        width: "100%",
        display: "flex",
        justifyContent: "center",
        padding: "0 16px 80px 16px",
        overflowY: "auto"
      }}
    >
      <Paper
        elevation={3}
        sx={{
          width: canvasWidth,
          height: canvasHeight,
          border: "1px solid #ccc",
          borderRadius: "2px",
          overflow: "hidden",
          backgroundColor: "#fff"
        }}
      >
        <Stage
          width={canvasWidth}
          height={canvasHeight}
          scaleX={scale}
          scaleY={scale}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
        >
          <Layer>
            {pages[currentPage].map((line, i) => (
              <Line
                key={i}
                points={line.points}
                stroke={line.color}
                strokeWidth={line.size}
                tension={0.5}
                lineCap="round"
                lineJoin="round"
                shadowColor="black"
                shadowBlur={0}
                shadowOpacity={0}
                shadowOffsetX={0}
                shadowOffsetY={0}
                globalCompositeOperation={
                  "source-over"
                }
                listening={false}
                perfectDrawEnabled={true}
                bezier={true}
              />
            ))}
          </Layer>
        </Stage>
      </Paper>
    </Box>
  );
};

export default DrawingCanvas; 