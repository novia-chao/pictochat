# PictoChat 🖊️

A faithful Nintendo DS **PictoChat** recreation for the web. Draw a picture on the
bottom (touch) screen, hit **SEND**, and it scrolls into the shared chat history on
the top screen — live, across every connected browser.

![DS clamshell with two screens: top shows the scrolling chat log, bottom is the drawing pad](docs/preview.png)

## Features

- **Dual-screen DS clamshell UI** recreated in CSS — bezels, hinge, D-pad, A/B/X/Y,
  Start/Select, speakers, mic, power LED.
- **Draw like PictoChat** — pressure-free stylus/mouse/touch drawing with three pen
  sizes, an eraser, and clear.
- **Live scrolling history** — messages broadcast over WebSockets to everyone in the
  room in real time, with online-presence count.
- **Persistent backend** — Node + Express REST API, messages saved to disk so the
  room survives restarts.

## Run it

```sh
npm install
npm start
# → http://localhost:3000
```

Open the page in two browser tabs (or two devices on your network) to chat live.

## Tech

| Layer    | Stack                                            |
| -------- | ------------------------------------------------ |
| Backend  | Node.js, Express (REST), `ws` (WebSocket)        |
| Storage  | JSON file (`data/messages.json`), last 200 msgs  |
| Frontend | Vanilla JS, Canvas 2D, CSS (no build step)       |

## API

| Method | Route            | Purpose                                  |
| ------ | ---------------- | ---------------------------------------- |
| `GET`  | `/api/messages`  | Fetch recent history (array)             |
| `POST` | `/api/messages`  | Send `{ name, image }` (PNG data URL)    |
| `WS`   | `/`              | Receives `{type:"message"}` / `{type:"presence"}` |

## Project layout

```
server.js          # Express + WebSocket server, JSON persistence
public/
  index.html       # DS shell markup
  styles.css       # DS hardware + PictoChat screen styling
  app.js           # canvas drawing, tools, send, live updates
```
