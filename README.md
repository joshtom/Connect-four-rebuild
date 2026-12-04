# Drop Four

Drop Four is a browser-based Connect Four game with a custom 3D board and a computer opponent. It rebuilds the [original Connect Four project](https://github.com/joshtom/connect-four-game).

[Play Drop Four online](https://connect-four-rebuild-dist.vercel.app/)

## How to play

- You play coral and move first. The computer plays gold.
- Click or tap a column, or press a key from `1` to `7`, to drop a disc into the lowest available space.
- Connect four horizontally, vertically, or diagonally to win. A full board with no winner is a draw.
- Choose **Easy**, **Medium**, or **Hard** to adjust the computer opponent. Use **Front view** or **Angled view** to change the camera.

The scoreboard saves completed rounds in your browser. Select **Share score** to copy your record as text or save a PNG scorecard.

## Run locally

Run this command from the repository root with Python 3 installed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. The game uses HTML, CSS, JavaScript modules, and WebGL. It falls back to a 2D board when WebGL is unavailable.

## Vercel deployment

The live game is hosted on Vercel. The repository uses the root [`vercel.json`](vercel.json) to serve `dist/` as a static site without an install or build step.
