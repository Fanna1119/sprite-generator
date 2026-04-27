# SpriteGen

A browser-based sprite sheet tool for slicing images and generating CSS `background-position` rules. Built with React, TypeScript, Vite, and Tailwind CSS.

## Features

- **Drag & drop** or file-picker to load any image
- **Grid mode** — place horizontal and vertical dividers to slice the image into a grid; drag dividers to reposition them
- **Free-rect mode** — draw arbitrary rectangles over any region of the image
- **Name cells/rects** — click to label each sprite; named sprites appear in a preview panel
- **CSS output** — generates ready-to-use CSS blocks with `width`, `height`, `background-image`, and `background-position` for every named sprite
- **Delete tool** — remove individual dividers or free-rect selections

## Getting Started

```bash
bun install
bun run dev
```

Open [http://localhost:5173](http://localhost:5173), load a sprite sheet, slice it up, name your sprites, and click **Generate CSS**.

## Build

```bash
bun run build
```
