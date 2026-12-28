# Oreo’s Bakery

A 3D, anime-inspired browser game based on the handwritten *Oreo’s Bakery* design. Play as Oreo, a white cat with small black spots and a black tip on her left ear. Discover Purrfect Baking, teach Cookie to bake, sell pastries, and repair the bakery.

[Play Oreo’s Bakery](https://amberroseio.github.io/oreos-bakery/)

- On phones and tablets, drag the left thumbstick to move and tap Hop on the right. A separate action appears when you reach a station. Use the top buttons for the Notebook, sound and pause.
- On a keyboard, move with WASD or the arrows, hop with Space, and press E to use a nearby station.
- The camera follows close behind Oreo. Drag the scene to look around. Tap the ground to walk there, or open Places to go straight to a station.
- Follow the lantern path at the curved bakery entrance to Village lane and Sakura Village. Cross the bridge, visit the tea house, and explore the natural stone onsen and hillside temple. The village map also lets you navigate to each landmark.
- Move the bowl to catch ingredients. Whisk in smooth circles, turn the oven dial to the recipe heat, then drag the tray out. The arrow keys work on the bowl and oven dial, and you can tap Whisk at a steady pace.
- Sell batches at the counter. Restore the bakery by fitting stained-glass panes, reconnecting heat pipes, and balancing the hanging sign.
- Progress is saved in the browser. Toggle baking sound effects in the Notebook.

Run locally from this folder with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://127.0.0.1:8000). The game uses the same locally bundled Three.js engine as The Great Divide and Lila & Tiger and adapts Lila & Tiger’s rigged cat model and walk animation. WebGL 2 is required. The Three.js license is included in `vendor`.

## Village layout

[village.js](village.js) holds the landmark coordinates, walkable ground, bridge elevation, and reusable scenery builders for the village.

## Cover illustration

[Cover artwork](cover.jpg) was made with the built-in image generation tool.

> Landscape 3:2 anime storybook game cover illustration with expressive hand-painted cel shading, delicate ink lines and warm pastel palette. Inside a cozy small bakery at sunrise, a white domestic cat named Oreo with a few small black spots on her back and a black tip on her anatomical left ear is the star in the foreground, her paw on a wooden spoon above a mixing bowl and magical golden flour sparkles. Her owner Cookie, a cheerful girl with pink hair and blue eyes wearing a blue pair of pajamas with piping, smiles at her from beside the counter. Strawberry layer cake, pan of pastries, sunflower light through bakery windows. Keep both characters expressive and anatomically coherent. Frame them close in the middle of the image to survive modest cropping. Original anime character designs, finished key art, no lettering, no text, no watermark.
